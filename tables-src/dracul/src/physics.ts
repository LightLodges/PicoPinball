import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { SfxKey, VoiceKey } from './audio';
import { DRACULA_WORD, TABLE_LAYOUT, type RampDef, type TableScene, type TargetDef } from './table';
import type { CaveId, DraculaSubWord, PinballGameState, RampId, TargetWord, TrapId } from './types';

interface DraculaSubWordDef {
  word: DraculaSubWord;
  points: number;
  storyPoints: number;
  multBoost?: boolean;
  doubleScoringSec?: number;
  armKickback?: boolean;
  effectLabel?: string;
}

const DRACULA_SUB_WORDS: readonly DraculaSubWordDef[] = [
  {
    word: 'DRACUL',
    points: 25000,
    storyPoints: 20,
    multBoost: true,
    effectLabel: '+1X MULT',
  },
  {
    word: 'DUAL',
    points: 10000,
    storyPoints: 8,
    doubleScoringSec: 12.0,
    effectLabel: '2X SCORING (12S)',
  },
  {
    word: 'LAUD',
    points: 10000,
    storyPoints: 20,
    effectLabel: '+200 STORY PTS',
  },
  {
    word: 'CLAD',
    points: 10000,
    storyPoints: 10,
  },
  {
    word: 'CARD',
    points: 7500,
    storyPoints: 10,
  },
  {
    word: 'ARC',
    points: 5000,
    storyPoints: 8,
  },
];

const BRIBE_BASE_COST = 10000;
const BRIBE_USE_STEP_COST = 7500;
const BRIBE_BALL_STEP_COST = 5000;
const STORY_POINT_SCALE = 10;
const JACKPOT_BASE = 1000000;
const JACKPOT_STEP = 1000000;
const JACKPOT_CAP = 10000000;
const TOWER_UNLOCK_WINDOW = 25.0;
const TOWER_MULTIBALL_LOCKS_REQUIRED = 2;
const MOLDAVIAN_HITS_REQUIRED = 5;
const MOLDAVIAN_DECAY_SEC = 14.0;
const NIGHT_LIVING_HITS_REQUIRED = 15;
const NIGHT_LIVING_DECAY_SEC = 16.0;
const NUREMBERG_FRENZY_DURATION = 20.0;
const BALL2_PRESS_BUMPERS_REQUIRED = 3;
const BALL2_ESCAPE_COMBO_WINDOW = 7.0;
const WALLACHIAN_CAMPAIGN_DURATION = 25.0;
const BASE_GRAVITY_Z = 8.4;
const MULTIBALL_GRAVITY_Z = 9.8;
export const FORGED_LETTER_SPINS_REQUIRED = 24;
export const BRASOV_BUMPER_HITS_REQUIRED = 18;
export const NUREMBERG_RAMPS_REQUIRED = 5;

export type HapticKind =
  | 'flipper'
  | 'plunger'
  | 'bumper'
  | 'slingshot'
  | 'target'
  | 'ramp'
  | 'nudge'
  | 'tilt'
  | 'jackpot'
  | 'multiball'
  | 'thunder'
  | 'thunder_heavy';

export type StoryBeatTheme = 'act' | 'mode' | 'multiball' | 'wizard' | 'epilogue' | 'hoard';

export interface PinballCallbacks {
  onSfx(key: SfxKey, rateJitter?: number, volumeScale?: number): void;
  onVoice(key: VoiceKey, opts?: { queueOnly?: boolean }): void;
  onVoiceSequence(keys: VoiceKey[], interrupt?: boolean): void;
  onCallout(text: string): void;
  onWordBonus(text: string): void;
  onJackpot(title: string, amountText: string, isSuper?: boolean): void;
  onSpecialBanner?(title: string, subtitle: string, style: 'eerie' | 'festive' | 'multiball' | 'story'): void;
  onStoryBeat?(theme: StoryBeatTheme, title?: string, subtitle?: string): void;
  onRomaniMusic?(durationSec?: number): void;
  onLightning(intensity?: number, style?: 'ambient' | 'ramp' | 'tower' | 'multiball' | 'story'): void;
  onShake?(amount: number, dirX?: number, dirZ?: number): void;
  onHaptic?(kind: HapticKind): void;
  onGameOver(): void;
}

interface BallEntity {
  id: number;
  body: RAPIER.RigidBody;
  mesh: THREE.Mesh;
  inShooter: boolean;
  hasExitedShooter: boolean;
  onRamp: {
    ramp: RampDef;
    u: number;
    speed: number;
    crested: boolean;
    stalled: boolean;
    maxU: number;
  } | null;
  lockedCave: { caveId: CaveId; timer: number } | null;
  lockedPillory: { timer: number } | null;
  lockedWhitby: { timer: number } | null;
  lockedBallista: { timer: number; aimAngle: number; sweepPhase: number; manualCooldown: number } | null;
  ravenCarried: { timer: number; start: THREE.Vector3; drop: THREE.Vector3; wingsPlayed: boolean } | null;
  bumperCooldown: number;
  targetCooldown: number;
  amuletCooldown: number;
  slingCooldown: number;
  rampCooldown: number;
  flipperKickCooldown: number;
  laneCooldown: number;
  upperRolloverCooldown: number;
  hazardCooldown: number;
  wellCooldown: number;
  pilloryCooldown: number;
  snareCooldown: number;
  spinnerCooldown: number;
  rightSpinnerCooldown: number;
  moldavianCooldown: number;
  silverStakeCooldown: number;
  whitbyCooldown: number;
  ballistaCooldown: number;
}

interface TownsfolkHazardState {
  id: number;
  x: number;
  z: number;
  facingYaw: number;
  knockdownTimer: number;
  hitFlash: number;
}

export class PinballPhysics {
  private world!: RAPIER.World;
  private table: TableScene;
  private callbacks: PinballCallbacks;
  public state: PinballGameState;

  private balls: BallEntity[] = [];
  private nextBallId = 1;

  private leftFlipperBody!: RAPIER.RigidBody;
  private rightFlipperBody!: RAPIER.RigidBody;
  private upperFlipperBody!: RAPIER.RigidBody;
  public leftFlipperAngle = TABLE_LAYOUT.leftFlipperRest;
  public rightFlipperAngle = TABLE_LAYOUT.rightFlipperRest;
  public upperFlipperAngle = TABLE_LAYOUT.upperFlipperRest;
  private leftFlipperAngularVel = 0;
  private rightFlipperAngularVel = 0;
  private upperFlipperAngularVel = 0;

  public leftPressed = false;
  public rightPressed = false;
  public plungerHeld = false;
  private prevLeftPressed = false;
  private prevRightPressed = false;

  private targetHitMask: boolean[] = [];
  private hazards: TownsfolkHazardState[] = [];
  private simTime = 0;
  private snareRearmTimer = 0;
  private spinnerAngle = 0;
  private spinnerVel = 0;
  private spinnerAccum = 0;
  private rightSpinnerAngle = 0;
  private rightSpinnerVel = 0;
  private rightSpinnerAccum = 0;
  private multiballChaosTimer = 0;
  private multiballChaosIndex = 0;
  private nearDrainVoiceCooldown = 0;
  private nearDrainToggle = 0;
  private rampVoiceCounter = 0;
  private rampComboHistory: RampId[] = [];
  private rampComboTimer = 0;
  private readonly rampComboWindow = 8.0;
  private moldavianDecayTimer = 0;
  private rightRampDecayTimer = 0;
  private tiltDecayTimer = 0;
  private activeStoryFeature: 'forged_letter' | 'saxon_revenge' | 'pamphlet_myth' | null = null;
  private stormTimer = 14.0;
  private delayedStormQueue: Array<{
    timer: number;
    intensity: number;
    style: 'ambient' | 'ramp' | 'tower' | 'multiball' | 'story';
  }> = [];

  private computeBribeCost(): number {
    const ballTier = Math.max(0, this.state.ballNumber - 1);
    return (
      BRIBE_BASE_COST +
      ballTier * BRIBE_BALL_STEP_COST +
      this.state.bribeCount * BRIBE_USE_STEP_COST
    );
  }

  private syncPlayfieldGravity(): void {
    if (!this.world) return;
    const gz = this.state.multiballActive ? MULTIBALL_GRAVITY_Z : BASE_GRAVITY_Z;
    this.world.gravity = { x: 0.0, y: -19.5, z: gz };
  }

  private scheduleStormFlash(
    delaySec: number,
    intensity: number,
    style: 'ambient' | 'ramp' | 'tower' | 'multiball' | 'story'
  ): void {
    this.delayedStormQueue.push({ timer: delaySec, intensity, style });
  }

  constructor(table: TableScene, state: PinballGameState, callbacks: PinballCallbacks) {
    this.table = table;
    this.state = state;
    this.callbacks = callbacks;
    this.targetHitMask = new Array(TABLE_LAYOUT.targets.length).fill(false);
    this.hazards = TABLE_LAYOUT.townsfolkHazards.map((h) => ({
      id: h.id,
      x: (h.minX + h.maxX) * 0.5,
      z: h.z,
      facingYaw: 0,
      knockdownTimer: 0,
      hitFlash: 0,
    }));
  }

  public async init(): Promise<void> {
    await RAPIER.init();
    // Tilted pinball table gravity: crisp roll toward player (+Z) with solid deck contact
    this.world = new RAPIER.World({ x: 0.0, y: -19.5, z: BASE_GRAVITY_Z });
    this.buildStaticColliders();
    this.buildFlipperBodies();
  }

  private addStaticBox(
    hx: number,
    hy: number,
    hz: number,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    restitution = 0.55
  ): void {
    const rbDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z);
    if (rotY !== 0) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      rbDesc.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    }
    const rb = this.world.createRigidBody(rbDesc);
    const col = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setRestitution(restitution)
      .setFriction(0.06);
    this.world.createCollider(col, rb);
  }

  private addStaticCylinder(
    radius: number,
    halfHeight: number,
    x: number,
    y: number,
    z: number,
    restitution = 0.85
  ): void {
    const rb = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    const col = RAPIER.ColliderDesc.cylinder(halfHeight, radius)
      .setRestitution(restitution)
      .setFriction(0.05);
    this.world.createCollider(col, rb);
  }

  private buildStaticColliders(): void {
    // Playfield floor & invisible glass ceiling
    this.addStaticBox(6.0, 0.25, 10.5, 0.05, -0.25, 0, 0, 0.22);
    this.addStaticBox(6.0, 0.25, 10.5, 0.05, 3.85, 0, 0, 0.2);

    // Outer left, right, back, and front walls
    this.addStaticBox(0.35, 1.5, 10.0, -5.15, 0.8, 0, 0, 0.55);
    this.addStaticBox(0.35, 1.5, 10.0, 5.27, 0.8, 0, 0, 0.55);
    this.addStaticBox(5.6, 1.5, 0.4, 0.05, 0.8, -9.55, 0, 0.6);
    this.addStaticBox(5.6, 1.5, 0.4, 0.05, 0.8, 9.6, 0, 0.4);

    // Shooter lane divider wall (extends up to shooterGateZ = -6.30 cleanly separating playfield from launch lane)
    this.addStaticBox(0.11, 0.65, 7.35, TABLE_LAYOUT.dividerX, 0.4, 1.05, 0, 0.45);

    // Smooth 14-segment curved upper-right shooter lane deflection arch (low restitution/friction for smooth arc)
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
      const rbDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(mx, 0.45, mz);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang);
      rbDesc.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
      const rb = this.world.createRigidBody(rbDesc);
      const col = RAPIER.ColliderDesc.cuboid(0.16, 0.7, len * 0.5)
        .setRestitution(0.28)
        .setFriction(0.02);
      this.world.createCollider(col, rb);
    }

    // Upper-left corner deflection angle (angled to guide full plunges through West Bastion into left bumpers)
    this.addStaticBox(0.2, 0.7, 1.65, -4.25, 0.45, -8.30, -0.62, 0.55);

    // Bottom apron angled drain guides (aligned with Outlanes -> center drain)
    for (const d of TABLE_LAYOUT.laneDividers) {
      this.addStaticBox(d.apronLen * 0.5, 0.55, 0.14, d.apronMidX, 0.35, d.apronMidZ, d.apronRotY, 0.42);
    }

    // Compact triangular slingshots
    for (const s of TABLE_LAYOUT.slingshots) {
      // Active diagonal face
      const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
      const mx = (s.ax + s.bx) * 0.5;
      const mz = (s.az + s.bz) * 0.5;
      const ang = Math.atan2(s.bx - s.ax, s.bz - s.az);
      this.addStaticBox(0.11, 0.55, len * 0.5, mx, 0.35, mz, ang, 0.85);

      // Vertical back wall of triangle
      const vLen = Math.hypot(s.cx - s.ax, s.cz - s.az);
      this.addStaticBox(0.09, 0.5, vLen * 0.5, (s.ax + s.cx) * 0.5, 0.32, (s.az + s.cz) * 0.5, 0, 0.45);

      // Horizontal bottom wall of triangle
      const hLen = Math.hypot(s.bx - s.cx, s.bz - s.cz);
      this.addStaticBox(hLen * 0.5, 0.5, 0.09, (s.bx + s.cx) * 0.5, 0.32, (s.bz + s.cz) * 0.5, 0, 0.45);
    }

    // Distinct Inlane/Outlane divider rails, top/bottom posts, and angled inlane funnels feeding flippers
    for (const d of TABLE_LAYOUT.laneDividers) {
      const dividerHalfLen = (d.zBottom - d.zTop) * 0.5;
      const dividerMidZ = (d.zTop + d.zBottom) * 0.5;
      this.addStaticBox(0.06, 0.5, dividerHalfLen, d.x, 0.32, dividerMidZ, 0, 0.45);
      // Rounded brass posts at top & bottom of lane divider so side balls bounce naturally into inlane or outlane
      this.addStaticCylinder(0.11, 0.5, d.x, 0.35, d.zTop, 0.72);
      this.addStaticCylinder(0.11, 0.5, d.x, 0.35, d.zBottom, 0.55);
      // Lower inlane funnel feeding smoothly onto the flipper pivot
      this.addStaticBox(d.funnelLen * 0.5, 0.5, 0.07, d.funnelMidX, 0.32, d.funnelMidZ, d.funnelRotY, 0.25);
    }

    // 3 Pop Bumpers (positioned clear of all 3 ramp paths!)
    for (const b of TABLE_LAYOUT.bumpers) {
      this.addStaticCylinder(b.radius, 0.6, b.x, 0.4, b.z, 0.96);
    }

    // Town Square Stone Wishing Well bumper post
    this.addStaticCylinder(
      TABLE_LAYOUT.townWell.radius * 0.88,
      0.6,
      TABLE_LAYOUT.townWell.x,
      0.4,
      TABLE_LAYOUT.townWell.z,
      0.88
    );

    // Tower gate side piers (leaving wide central archway at x = -0.4 clear for Tower Ramp!)
    this.addStaticBox(0.5, 1.2, 0.9, -1.68, 0.6, -7.25, 0, 0.6);
    this.addStaticBox(0.5, 1.2, 0.9, 0.88, 0.6, -7.25, 0, 0.6);

    // Moldavian Alliance 3-hit standup target collider
    this.addStaticBox(
      0.32,
      0.55,
      0.12,
      TABLE_LAYOUT.moldavianTarget.x,
      0.35,
      TABLE_LAYOUT.moldavianTarget.z,
      0,
      0.78
    );

    // Silver Stake relic pedestal collider (upper-left court)
    this.addStaticCylinder(
      TABLE_LAYOUT.silverStake.radius * 0.72,
      0.55,
      TABLE_LAYOUT.silverStake.x,
      0.35,
      TABLE_LAYOUT.silverStake.z,
      0.86
    );
  }

  private getBallActTitle(ballNumber: number): string {
    if (ballNumber <= 1) return 'The Exile';
    if (ballNumber === 2) return 'Confinement';
    return 'Act III: The Return';
  }

  private buildFlipperBodies(): void {
    const createFlipper = (
      pivotX: number,
      pivotZ: number,
      len: number,
      dir: 1 | -1
    ): RAPIER.RigidBody => {
      const rb = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
          pivotX,
          TABLE_LAYOUT.flipperY,
          pivotZ
        )
      );
      const halfLen = len * 0.5;
      // Sleek collider matched to ballRadius = 0.20 with tuned rubber grip for clean cradling & live catches
      const col = RAPIER.ColliderDesc.cuboid(halfLen, 0.20, 0.12)
        .setTranslation(dir * halfLen, 0, 0)
        .setRestitution(0.22)
        .setFriction(0.28);
      this.world.createCollider(col, rb);
      return rb;
    };

    // 2 Bottom flippers
    this.leftFlipperBody = createFlipper(
      TABLE_LAYOUT.leftFlipperPivot.x,
      TABLE_LAYOUT.leftFlipperPivot.z,
      TABLE_LAYOUT.flipperLength,
      1
    );
    this.rightFlipperBody = createFlipper(
      TABLE_LAYOUT.rightFlipperPivot.x,
      TABLE_LAYOUT.rightFlipperPivot.z,
      TABLE_LAYOUT.flipperLength,
      -1
    );
    // 1 Upper flipper
    this.upperFlipperBody = createFlipper(
      TABLE_LAYOUT.upperFlipperPivot.x,
      TABLE_LAYOUT.upperFlipperPivot.z,
      TABLE_LAYOUT.upperFlipperLength,
      -1
    );
  }

  private getNextJackpotValue(): number {
    return Math.min(JACKPOT_CAP, JACKPOT_BASE + this.state.jackpotsHit * JACKPOT_STEP);
  }

  public resetGame(): void {
    this.clearAllBalls();
    this.state.score = 0;
    this.state.storyPoints = 0;
    this.state.storyPointsThisBall = 0;
    this.state.ballNumber = 1;
    this.state.ballActTitle = this.getBallActTitle(1);
    this.state.lives = this.state.maxBalls;
    this.state.multiplier = 1;
    this.state.bonusMultiplier = 1;
    this.state.amuletLevel = 1;
    this.state.towerHits = 0;
    this.state.rampsCleared = 0;
    this.state.draculaLetters = [false, false, false, false, false, false, false];
    this.state.draculaCollectedCount = 0;
    this.state.draculaBonusWordsAwarded = [];
    this.state.wordBonusDoubleTimer = 0;
    this.state.lastWordBonus = null;
    this.state.wordsSpelledThisBall = [];
    this.state.towerUnlocked = false;
    this.state.towerUnlockTimer = 0;
    this.state.towerMultiballLocks = 0;
    this.state.houseTargetsHit = 0;
    this.state.totalHouseTargets = TABLE_LAYOUT.targets.length;
    this.state.hazardsKnockedDown = 0;
    this.state.townsfolkHitsThisBall = 0;
    this.state.townsfolkHitsTotal = 0;
    this.state.activeHazards = TABLE_LAYOUT.townsfolkHazards.length;
    this.state.silverStakeSecured = false;
    this.state.silverStakesSecuredTotal = 0;
    // Left outlane kickback starts OFF and must be earned by spelling full DRACULA
    this.state.kickbackArmed = false;
    this.state.trapsTriggered = 0;
    this.state.multiballActive = false;
    this.state.multiballJackpotLit = false;
    this.state.storyHoardTimer = 0;
    this.state.ravenReady = true;
    this.state.ravenUsedThisBall = false;
    this.state.ravenCooldown = 0;
    this.state.bribeActive = false;
    this.state.bribeTimer = 0;
    this.state.bribeCount = 0;
    this.state.bribeUsedThisBall = false;
    this.state.bribeCost = this.computeBribeCost();
    this.state.ballSaveTimer = 0;
    this.state.ballBonusActive = false;
    this.state.ballBonusTimer = 0;
    this.state.ballBonusSummary = null;
    this.state.ball3MultiballSeen = false;
    this.state.epilogueShown = false;
    this.state.epilogueActive = false;
    this.state.modernLegacyActive = false;
    this.state.activeShotPrompt = 'PLUNGE FOR VISEGRÁD TOWER SKILL SHOT (100K)';
    this.state.lastJackpotText = null;
    this.state.jackpotsHit = 0;
    this.state.currentJackpotValue = JACKPOT_BASE;
    this.state.rightRampHits = 0;
    this.state.nightOfTheLivingActive = false;
    this.state.nightOfTheLivingCount = 0;
    this.state.leftRampStreak = 0;
    this.state.romaniMusicActive = false;
    this.state.romaniMusicTimer = 0;
    this.state.lastRampCombo = null;
    this.state.rampCombosHit = 0;
    this.state.plungerCharge = 0;
    this.state.skillShotActive = true;
    this.state.skillShotTimer = 0;
    this.state.skillShotLane = 1; // Visegrád Tower lock
    this.state.skillShotsHit = 0;
    this.state.upperRollovers = [false, false, false];
    this.state.mode1ForgedLetterSpins = 0;
    this.state.mode1ForgedLetterComplete = false;
    this.state.mode2BrasovHits = 0;
    this.state.mode2SaxonRevengeComplete = false;
    this.state.mode3NurembergRamps = 0;
    this.state.mode3PamphletComplete = false;
    this.state.moldavianAllianceHits = 0;
    this.state.whitbyAbbeyLit = false;
    this.state.wizardModeActive = false;
    this.state.wizardModeTimer = 0;
    this.state.nurembergFrenzyActive = false;
    this.state.nurembergFrenzyTimer = 0;
    this.state.nurembergFrenzyHits = 0;
    this.state.nurembergFrenzyTotal = 0;
    this.state.ball2PressBumperHits = 0;
    this.state.ball2EscapeComboTimer = 0;
    this.state.ball2StoryCombosHit = 0;
    this.state.wallachianCampaignActive = false;
    this.state.wallachianCampaignTimer = 0;
    this.state.wallachianCampaignHits = 0;
    this.state.wallachianCampaignTotal = 0;
    this.state.ball3ThirdReignComboTimer = 0;
    this.state.ball3StoryCombosHit = 0;
    this.state.activeTimedFeatureName = null;
    this.state.activeTimedFeatureTimer = 0;
    this.state.modernTransylvaniaBg = false;
    this.state.stormIntensity = 0.14;
    this.state.lightningActive = false;
    this.state.ballistaLoaded = false;
    this.state.ballistaAimAngle = 0;
    this.state.ballistaShotsFired = 0;
    this.state.tiltWarnings = 0;
    this.state.tilted = false;
    this.activeStoryFeature = null;
    this.snareRearmTimer = 0;
    this.spinnerAngle = 0;
    this.spinnerVel = 0;
    this.spinnerAccum = 0;
    this.rightSpinnerAngle = 0;
    this.rightSpinnerVel = 0;
    this.rightSpinnerAccum = 0;
    this.multiballChaosTimer = 0;
    this.multiballChaosIndex = 0;
    this.nearDrainVoiceCooldown = 0;
    this.nearDrainToggle = 0;
    this.rampVoiceCounter = 0;
    this.rampComboHistory = [];
    this.rampComboTimer = 0;
    this.moldavianDecayTimer = 0;
    this.rightRampDecayTimer = 0;
    this.delayedStormQueue = [];
    this.syncPlayfieldGravity();
    this.table.setStoryAct(1);
    this.table.setRomaniMusicVisual(false);
    this.table.setNurembergFrenzyVisual(false);
    this.table.setWallachianCampaignVisual(false);

    this.table.setKickbackArmed(false);
    this.table.setSnareArmed(true);
    this.table.setPilloryActive(false);
    this.table.setBallistaState(false, 0, 1);
    this.table.setSpinnerAngle(0);
    this.table.setRightSpinnerAngle(0);
    this.table.setUpperRolloverState(this.state.upperRollovers, this.state.skillShotLane, true);
    this.table.setMoldavianHits(0);
    this.table.setSilverStakeSecured(false);
    this.table.setWhitbyAbbeyState(false, false);
    this.table.setModernTransylvaniaBg(false);

    for (let i = 0; i < this.hazards.length; i++) {
      const def = TABLE_LAYOUT.townsfolkHazards[i];
      this.hazards[i].x = (def.minX + def.maxX) * 0.5;
      this.hazards[i].z = def.z;
      this.hazards[i].knockdownTimer = 0;
      this.hazards[i].hitFlash = 0;
      this.table.updateTownsfolkVisual(i, this.hazards[i].x, def.z, 0, false, 0, this.simTime);
    }

    this.targetHitMask.fill(false);
    for (let i = 0; i < TABLE_LAYOUT.targets.length; i++) {
      this.table.setTargetLit(i, false);
    }
    for (let i = 0; i < DRACULA_WORD.length; i++) {
      this.table.setDraculaLetterLit(i, false);
    }
    this.table.setTowerUnlockedVisual(false);
    this.table.setAmuletLevel(1);
    this.table.setMultiballVisual(false);

    this.spawnBallInShooter();
  }

  public clearAllBalls(): void {
    for (const b of this.balls) {
      this.world.removeRigidBody(b.body);
      this.table.removeBallMesh(b.mesh);
    }
    this.balls = [];
    this.state.activeBalls = 0;
    this.state.inShooterLane = false;
    this.state.ballistaLoaded = false;
    this.table.setBallistaState(false, 0, 1);
  }

  public spawnBallInShooter(): BallEntity {
    const { x, y, z } = TABLE_LAYOUT.shooterBallSpawn;
    // Arm Skill Shot for every new ball launch (defaults to Visegrád Tower lock)
    this.state.skillShotActive = true;
    this.state.skillShotTimer = 0;
    this.state.skillShotLane = 1;
    this.table.setUpperRolloverState(this.state.upperRollovers, this.state.skillShotLane, true);
    return this.spawnBallAt(x, y, z, 0, 0, true);
  }

  public spawnBallAt(
    x: number,
    y: number,
    z: number,
    vx = 0,
    vz = 0,
    inShooter = false
  ): BallEntity {
    const rbDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setLinvel(vx, 0, vz)
      .setLinearDamping(0.05)
      .setAngularDamping(0.14)
      .setCcdEnabled(true);
    const body = this.world.createRigidBody(rbDesc);
    const col = RAPIER.ColliderDesc.ball(TABLE_LAYOUT.ballRadius)
      .setRestitution(0.48)
      .setFriction(0.06)
      .setDensity(3.5);
    this.world.createCollider(col, body);

    const mesh = this.table.createBallMesh();
    mesh.position.set(x, y, z);

    const ent: BallEntity = {
      id: this.nextBallId++,
      body,
      mesh,
      inShooter,
      hasExitedShooter: !inShooter,
      onRamp: null,
      lockedCave: null,
      lockedPillory: null,
      lockedWhitby: null,
      lockedBallista: null,
      ravenCarried: null,
      bumperCooldown: 0,
      targetCooldown: 0,
      amuletCooldown: 0,
      slingCooldown: 0,
      rampCooldown: 0,
      flipperKickCooldown: 0,
      laneCooldown: 0,
      upperRolloverCooldown: 0,
      hazardCooldown: 0,
      wellCooldown: 0,
      pilloryCooldown: 0,
      snareCooldown: 0,
      spinnerCooldown: 0,
      rightSpinnerCooldown: 0,
      moldavianCooldown: 0,
      silverStakeCooldown: 0,
      whitbyCooldown: 0,
      ballistaCooldown: 0,
    };
    this.balls.push(ent);
    this.syncStateSummary();
    return ent;
  }

  public launchShooterBall(power?: number): void {
    const shooterBall = this.balls.find((b) => b.inShooter);
    if (!shooterBall) return;
    const rawP = power ?? Math.max(0.24, this.state.plungerCharge);
    const p = Math.max(0.20, Math.min(1.0, rawP));
    const curvedP = Math.pow(p, 0.95);
    const speed = 15.2 + curvedP * 11.4 + (Math.random() - 0.5) * 0.25;
    shooterBall.body.setLinvel({ x: -0.06, y: 0, z: -speed }, true);
    shooterBall.inShooter = false;
    shooterBall.hasExitedShooter = false;
    this.state.plungerCharge = 0;
    this.state.ballSaveTimer = 0;
    this.state.skillShotActive = true;
    this.state.skillShotTimer = 6.0;
    this.table.setUpperRolloverState(this.state.upperRollovers, this.state.skillShotLane, true);
    this.callbacks.onSfx('plunger');
    this.callbacks.onHaptic?.('plunger');
    this.callbacks.onShake?.(0.06 + p * 0.06, 0, -0.14);
    const targetDef = TABLE_LAYOUT.upperRollovers[this.state.skillShotLane];
    this.callbacks.onCallout(
      targetDef ? `SKILL SHOT ARMED: ${targetDef.label.toUpperCase()}!` : 'BALL IN PLAY!'
    );
    this.syncStateSummary();
  }

  public nudgeTable(dirX: number): void {
    if (
      this.state.screen !== 'playing' ||
      this.state.tilted ||
      this.state.bribeActive ||
      this.state.ballBonusActive ||
      this.state.epilogueActive
    ) return;
    this.state.tiltWarnings += 1;
    this.tiltDecayTimer = 4.0;
    if (this.state.tiltWarnings >= 3) {
      this.state.tilted = true;
      this.state.ballSaveTimer = 0;
      this.leftPressed = false;
      this.rightPressed = false;
      this.callbacks.onCallout('TILT! FLIPPERS & SCORING LOCKED');
      this.callbacks.onSfx('drain');
      this.callbacks.onHaptic?.('tilt');
      this.callbacks.onShake?.(0.32, dirX * 0.35, -0.25);
      return;
    }
    for (const b of this.balls) {
      if (b.inShooter || b.onRamp || b.lockedCave || b.lockedPillory || b.ravenCarried) continue;
      b.body.applyImpulse({ x: dirX * 1.4, y: 0, z: -1.1 }, true);
    }
    this.callbacks.onSfx('slingshot', 0.12, 0.42);
    this.callbacks.onHaptic?.('nudge');
    this.callbacks.onShake?.(0.24, dirX * 0.32, -0.22);
    this.callbacks.onCallout(this.state.tiltWarnings === 2 ? 'DANGER: TILT WARNING!' : 'TABLE NUDGE');
  }

  public acceptBribe(): void {
    if (!this.state.bribeActive || this.state.bribeUsedThisBall) return;
    if (this.state.storyPoints < this.state.bribeCost) return;
    const paid = this.state.bribeCost;
    this.state.storyPoints -= paid;
    this.state.bribeCount += 1;
    this.state.bribeUsedThisBall = true;
    this.state.bribeCost = this.computeBribeCost();
    this.state.bribeActive = false;
    this.state.bribeTimer = 0;
    this.state.tilted = false;
    this.state.tiltWarnings = 0;
    this.callbacks.onVoice('vlad_bribe');
    this.callbacks.onCallout(
      `GUARD BRIBED (-${paid.toLocaleString()} STORY)! 1/BALL USED`
    );
    this.callbacks.onSfx('amulet');
    this.callbacks.onHaptic?.('plunger');
    this.spawnBallAt(-0.4, 0.25, 5.4, (Math.random() - 0.5) * 3.5, -16.5, false);
    this.state.ballSaveTimer = 0;
    if (this.state.ballNumber >= 3 && this.state.ball3MultiballSeen && !this.state.epilogueShown) {
      this.revealBall3Epilogue(false);
    }
    this.syncStateSummary();
  }

  public declineBribe(): void {
    if (!this.state.bribeActive) return;
    this.state.bribeActive = false;
    this.state.bribeTimer = 0;
    this.beginBallBonus();
  }

  public triggerEpilogueDirect(): void {
    this.revealBall3Epilogue(false);
  }

  private revealBall3Epilogue(_endedBall3 = false): void {
    if (this.state.epilogueShown) return;
    this.state.epilogueShown = true;
    this.state.epilogueActive = true;
    this.state.modernLegacyActive = true;
    this.state.modernTransylvaniaBg = true;
    this.table.setModernTransylvaniaBg(true);
    this.addScore(50000, 30);
    this.callbacks.onStoryBeat?.(
      'epilogue',
      'LEGACY OF THE PAMPHLETS',
      '15th-century smear sheets forged modern Dracula'
    );
    this.callbacks.onLightning(1.25, 'story');
    this.scheduleStormFlash(0.9, 0.95, 'story');
    this.callbacks.onSfx('wizard_library', 0.0, 0.82);
    this.callbacks.onHaptic?.('jackpot');
    this.callbacks.onVoiceSequence(['historian_fiction', 'vlad_echo'], true);
    this.syncStateSummary();
  }

  public dismissEpilogue(): void {
    if (!this.state.epilogueActive) return;
    this.state.epilogueActive = false;
    if (!this.state.ballBonusActive) {
      this.callbacks.onCallout('MODERN LEGACY ACTIVE! 2X SCORING & GOTHIC NIGHTFALL!');
    }
    this.syncStateSummary();
  }

  private beginBallBonus(): void {
    const isFinalBall = this.state.ballNumber >= this.state.maxBalls;
    if (isFinalBall && this.state.ball3MultiballSeen && !this.state.epilogueShown) {
      this.revealBall3Epilogue(true);
    }
    const townsfolkHits = this.state.townsfolkHitsThisBall;
    const townsfolkPoints = townsfolkHits * 1500;
    const storyPointsThisBall = this.state.storyPointsThisBall;
    const storyBonusPoints = storyPointsThisBall * 10;
    const wordsSpelled = [...this.state.wordsSpelledThisBall];
    let wordsPoints = 0;
    for (const w of wordsSpelled) {
      if (w === 'DRACULA') wordsPoints += 10000;
      else if (w === 'DRACUL') wordsPoints += 4000;
      else wordsPoints += 2500;
    }
    const silverStakeSecured = this.state.silverStakeSecured;
    const silverStakePoints = silverStakeSecured ? 10000 : 0;
    const bonusMultiplier = Math.max(1, this.state.bonusMultiplier);
    const baseTotal = townsfolkPoints + storyBonusPoints + wordsPoints + silverStakePoints;
    const grandTotal = baseTotal * bonusMultiplier;

    if (grandTotal > 0) {
      this.state.score += grandTotal;
      if (this.state.score > this.state.highScore) {
        this.state.highScore = this.state.score;
      }
      this.callbacks.onSfx('word_bonus', 0.02, 0.95);
    } else {
      this.callbacks.onSfx('drain', 0.04, 0.85);
    }

    this.state.ballBonusSummary = {
      ballNumber: this.state.ballNumber,
      ballActTitle: this.state.ballActTitle,
      townsfolkHits,
      townsfolkPoints,
      storyPointsThisBall,
      storyBonusPoints,
      wordsSpelled,
      wordsPoints,
      silverStakeSecured,
      silverStakePoints,
      bonusMultiplier,
      baseTotal,
      grandTotal,
      isFinalBall,
    };
    this.state.ballBonusActive = true;
    this.state.ballBonusTimer = 4.2;
    this.syncStateSummary();
  }

  public dismissBallBonus(): void {
    if (!this.state.ballBonusActive) return;
    this.state.ballBonusActive = false;
    this.state.ballBonusTimer = 0;
    this.completeBallAdvance();
  }

  private completeBallAdvance(): void {
    this.state.tilted = false;
    this.state.tiltWarnings = 0;
    this.state.amuletLevel = 1;
    this.state.multiplier = 1;
    this.state.bonusMultiplier = 1;
    this.state.storyPointsThisBall = 0;
    this.state.townsfolkHitsThisBall = 0;
    this.state.wordsSpelledThisBall = [];
    this.state.silverStakeSecured = false;
    this.table.setSilverStakeSecured(false);
    this.state.wordBonusDoubleTimer = 0;
    this.table.setAmuletLevel(1);
    this.state.multiballActive = false;
    this.state.multiballJackpotLit = false;
    this.state.nightOfTheLivingActive = false;
    this.state.leftRampStreak = 0;
    this.state.nurembergFrenzyActive = false;
    this.state.nurembergFrenzyTimer = 0;
    this.state.nurembergFrenzyHits = 0;
    this.state.nurembergFrenzyTotal = 0;
    this.state.ball2PressBumperHits = 0;
    this.state.ball2EscapeComboTimer = 0;
    this.state.wallachianCampaignActive = false;
    this.state.wallachianCampaignTimer = 0;
    this.state.wallachianCampaignHits = 0;
    this.state.wallachianCampaignTotal = 0;
    this.state.ball3ThirdReignComboTimer = 0;
    this.state.activeTimedFeatureName = null;
    this.state.activeTimedFeatureTimer = 0;
    this.rampComboHistory = [];
    this.rampComboTimer = 0;
    this.syncPlayfieldGravity();
    this.table.setMultiballVisual(false);
    this.table.setNurembergFrenzyVisual(false);
    this.table.setWallachianCampaignVisual(false);
    // Left kickback does NOT auto-reset once used; only spelling DRACULA re-arms it
    this.table.setKickbackArmed(this.state.kickbackArmed);
    this.snareRearmTimer = 0;
    this.table.setSnareArmed(true);
    this.table.setPilloryActive(false);

    if (this.state.ballNumber >= this.state.maxBalls) {
      this.state.lives = 0;
      this.state.screen = 'gameover';
      this.callbacks.onSfx('press_slam', 0.0, 1.0);
      this.callbacks.onVoiceSequence(['vlad_gameover', 'narrator_gameover'], true);
      this.callbacks.onGameOver();
    } else {
      this.state.ballNumber += 1;
      this.state.ballActTitle = this.getBallActTitle(this.state.ballNumber);
      this.state.lives = Math.max(1, this.state.maxBalls - this.state.ballNumber + 1);
      // Allow 1 bribe per ball, escalating cost with both ball number and prior bribes used
      this.state.bribeUsedThisBall = false;
      this.state.bribeCost = this.computeBribeCost();
      // Crow companion is 1 rescue per GAME (does NOT reset between balls)
      this.table.setStoryAct(this.state.ballNumber);
      const actLabel = this.state.ballActTitle.toUpperCase();
      const extraHint =
        this.state.ballNumber === 3 && this.state.whitbyAbbeyLit
          ? ': WHITBY ABBEY LIT!'
          : '';
      this.callbacks.onCallout(`BALL ${this.state.ballNumber}: ${actLabel}${extraHint}`);
      if (this.state.ballNumber === 2) {
        this.callbacks.onStoryBeat?.(
          'act',
          'ACT II: CONFINEMENT',
          'Twelve winters behind the stone walls of Visegrad'
        );
        this.callbacks.onLightning(1.12, 'story');
        this.scheduleStormFlash(1.15, 0.78, 'ambient');
        this.callbacks.onVoiceSequence(['vlad_ball2_confinement', 'townsfolk_ball2_confinement'], true);
      } else if (this.state.ballNumber === 3) {
        this.callbacks.onStoryBeat?.(
          'act',
          'ACT III: THE RETURN',
          '1476: The Voivode breaks his chains'
        );
        this.callbacks.onLightning(1.32, 'story');
        this.scheduleStormFlash(0.95, 1.05, 'tower');
        this.callbacks.onVoiceSequence(['vlad_ball3_escape', 'townsfolk_ball3_panic'], true);
      }
      this.spawnBallInShooter();
    }
    this.syncStateSummary();
  }

  public triggerTowerRampDirect(): void {
    this.triggerRampDirect('tower');
  }

  public triggerRampDirect(rampId: RampId = 'tower'): void {
    const ramp = this.table.ramps.find((r) => r.id === rampId) ?? this.table.ramps[0];
    const ball = this.balls[0] ?? this.spawnBallAt(ramp.entryX, 0.22, ramp.entryZ, 0, -18, false);
    ball.inShooter = false;
    ball.lockedCave = null;
    ball.lockedPillory = null;
    ball.lockedWhitby = null;
    this.enterRamp(ball, ramp, ramp.minClimbSpeed + 5.5, true);
  }

  public testWeakRampShotDirect(rampId: RampId = 'tower', entrySpeed?: number): void {
    const ramp = this.table.ramps.find((r) => r.id === rampId) ?? this.table.ramps[0];
    const weakSpeed = entrySpeed ?? ramp.minClimbSpeed * 0.68;
    const ball = this.balls[0] ?? this.spawnBallAt(ramp.entryX, 0.22, ramp.entryZ, 0, -weakSpeed, false);
    ball.inShooter = false;
    ball.hasExitedShooter = true;
    ball.lockedCave = null;
    ball.lockedPillory = null;
    ball.lockedWhitby = null;
    ball.lockedBallista = null;
    ball.rampCooldown = 0;
    this.enterRamp(ball, ramp, weakSpeed, false);
    this.syncStateSummary();
  }

  public triggerTrapDirect(id: TrapId = 'pillory'): void {
    const ball = this.balls[0] ?? this.spawnBallAt(-0.4, 0.22, 1.0, 0, -4, false);
    ball.inShooter = false;
    ball.onRamp = null;
    ball.lockedCave = null;
    ball.lockedPillory = null;
    ball.lockedWhitby = null;
    if (id === 'well') {
      this.triggerWellHit(ball, 0.8, -0.6);
    } else if (id === 'pillory') {
      this.enterPillory(ball);
    } else if (id === 'snare') {
      this.snareRearmTimer = 0;
      this.triggerSnareHit(ball);
    } else if (id === 'kickback') {
      this.state.kickbackArmed = true;
      this.triggerKickbackSave(ball);
    } else if (id === 'spinner') {
      this.triggerSpinnerHit(ball, 14.0);
    } else if (id === 'spinner_right') {
      this.triggerRightSpinnerHit(ball, 14.0);
    }
    this.syncStateSummary();
  }

  public triggerSkillShotDirect(): void {
    const laneIdx = this.state.skillShotLane;
    const lane = TABLE_LAYOUT.upperRollovers[laneIdx] ?? TABLE_LAYOUT.upperRollovers[1];
    const ball = this.balls[0] ?? this.spawnBallAt(lane.x, 0.22, lane.z, -2.0, 2.5, false);
    ball.inShooter = false;
    ball.onRamp = null;
    ball.lockedCave = null;
    ball.lockedPillory = null;
    ball.lockedWhitby = null;
    ball.body.setTranslation({ x: lane.x, y: 0.22, z: lane.z }, true);
    this.state.skillShotActive = true;
    this.state.skillShotTimer = 5.0;
    this.handleUpperRolloverHit(ball, lane.id);
    this.syncStateSummary();
  }

  public triggerNearDrainDirect(): void {
    this.triggerNearDrainVoice();
    this.callbacks.onCallout('OUTLANE DANGER!');
  }

  public triggerRavenSaveDirect(): void {
    if (!this.state.ravenReady || this.state.ravenUsedThisBall) return;
    const ball = this.balls[0] ?? this.spawnBallAt(-0.4, 0.25, 7.7, 0, 5.0, false);
    ball.inShooter = false;
    ball.onRamp = null;
    ball.lockedCave = null;
    ball.lockedPillory = null;
    ball.lockedWhitby = null;
    this.triggerRavenRescue(ball, new THREE.Vector3(-0.4, 0.25, 7.7));
  }

  public triggerMode1SpinnerDirect(): void {
    const ball = this.balls[0] ?? this.spawnBallAt(TABLE_LAYOUT.spinnerGate.x, 0.22, TABLE_LAYOUT.spinnerGate.z, 0, -14, false);
    ball.inShooter = false;
    ball.onRamp = null;
    this.triggerSpinnerHit(ball, 18.0);
    this.syncStateSummary();
  }

  public triggerMode2BumperDirect(): void {
    const b = TABLE_LAYOUT.bumpers[0];
    const ball = this.balls[0] ?? this.spawnBallAt(b.x, 0.22, b.z + 0.6, 0, -8, false);
    ball.inShooter = false;
    ball.onRamp = null;
    this.handleBrasovBumperHit(ball, b.id, 0, 1);
    this.syncStateSummary();
  }

  public triggerMode3RampDirect(): void {
    this.triggerRampDirect('left');
    this.syncStateSummary();
  }

  public hitMoldavianAllianceDirect(): void {
    this.handleMoldavianAllianceHit();
    this.syncStateSummary();
  }

  public triggerWhitbyAbbeyDirect(): void {
    const wa = TABLE_LAYOUT.whitbyScoop;
    const ball = this.balls[0] ?? this.spawnBallAt(wa.x, 0.22, wa.z, 0, 0, false);
    ball.inShooter = false;
    ball.onRamp = null;
    ball.lockedCave = null;
    ball.lockedPillory = null;
    ball.lockedBallista = null;
    this.state.whitbyAbbeyLit = true;
    this.enterWhitbyAbbeyScoop(ball);
    this.syncStateSummary();
  }

  public setBallNumberDirect(ballNumber: 1 | 2 | 3): void {
    const clamped = Math.max(1, Math.min(3, ballNumber));
    this.state.ballNumber = clamped;
    this.state.ballActTitle = this.getBallActTitle(clamped);
    this.state.lives = Math.max(1, this.state.maxBalls - clamped + 1);
    this.state.nurembergFrenzyActive = false;
    this.state.nurembergFrenzyTimer = 0;
    this.state.nurembergFrenzyHits = 0;
    this.state.nurembergFrenzyTotal = 0;
    this.state.ball2PressBumperHits = 0;
    this.state.ball2EscapeComboTimer = 0;
    this.state.wallachianCampaignActive = false;
    this.state.wallachianCampaignTimer = 0;
    this.state.wallachianCampaignHits = 0;
    this.state.wallachianCampaignTotal = 0;
    this.state.ball3ThirdReignComboTimer = 0;
    this.rampComboHistory = [];
    this.rampComboTimer = 0;
    this.table.setStoryAct(clamped);
    this.table.setNurembergFrenzyVisual(false);
    this.table.setWallachianCampaignVisual(false);
    this.syncStateSummary();
  }

  public triggerNurembergFrenzyDirect(): void {
    if (this.state.ballNumber !== 2) {
      this.setBallNumberDirect(2);
    }
    this.startNurembergPressFrenzy();
    this.syncStateSummary();
  }

  public triggerWallachianCampaignDirect(): void {
    if (this.state.ballNumber !== 3) {
      this.setBallNumberDirect(3);
    }
    this.startWallachianCampaign();
    this.syncStateSummary();
  }

  private startNurembergPressFrenzy(): void {
    if (this.state.ballNumber !== 2 || this.state.nurembergFrenzyActive) return;
    this.state.nurembergFrenzyActive = true;
    this.state.nurembergFrenzyTimer = NUREMBERG_FRENZY_DURATION;
    this.state.nurembergFrenzyHits = 0;
    this.state.nurembergFrenzyTotal = 10000;
    this.state.ball2PressBumperHits = 0;
    this.addScore(10000, 12);
    this.table.setNurembergFrenzyVisual(true);
    this.callbacks.onStoryBeat?.(
      'mode',
      'NUREMBERG PRESS FRENZY',
      '20s Hurry-Up: Ramps and Bumpers Boosted'
    );
    this.callbacks.onLightning(1.18, 'story');
    this.scheduleStormFlash(0.85, 0.88, 'ramp');
    this.callbacks.onSfx('press_slam', 0.02, 1.0);
    this.callbacks.onHaptic?.('multiball');
    this.callbacks.onShake?.(0.18);
    this.callbacks.onVoice('nuremberg_frenzy');
    this.callbacks.onCallout(
      'NUREMBERG PRESS FRENZY! 20S HURRY-UP: ALL RAMPS & BUMPERS BOOSTED!'
    );
  }

  private startWallachianCampaign(): void {
    if (this.state.ballNumber !== 3 || this.state.wallachianCampaignActive) return;
    this.state.wallachianCampaignActive = true;
    this.state.wallachianCampaignTimer = WALLACHIAN_CAMPAIGN_DURATION;
    this.state.wallachianCampaignHits = 0;
    this.state.wallachianCampaignTotal = 15000;
    this.addScore(15000, 15);
    this.table.setWallachianCampaignVisual(true);
    this.callbacks.onStoryBeat?.(
      'multiball',
      '1476 WALLACHIAN CAMPAIGN',
      '25s Battle: Lit Ramps and Tower Escalate'
    );
    this.callbacks.onLightning(1.32, 'multiball');
    this.scheduleStormFlash(0.85, 1.05, 'tower');
    this.callbacks.onSfx('war_drums_chains', 0.0, 1.0);
    this.callbacks.onHaptic?.('multiball');
    this.callbacks.onShake?.(0.20);
    this.callbacks.onVoice('wallachian_campaign');
    this.callbacks.onCallout(
      '1476 WALLACHIAN CAMPAIGN! 25S: SHOOT LIT RAMPS & TOWER FOR ESCALATING JACKPOTS!'
    );
  }

  public triggerBallistaDirect(): void {
    const gb = TABLE_LAYOUT.guardBallista;
    const ball = this.balls[0] ?? this.spawnBallAt(gb.x, 0.22, gb.z, 0, 0, false);
    ball.inShooter = false;
    ball.hasExitedShooter = true;
    ball.onRamp = null;
    ball.lockedCave = null;
    ball.lockedPillory = null;
    ball.lockedWhitby = null;
    ball.ballistaCooldown = 0;
    this.enterBallista(ball);
    this.syncStateSummary();
  }

  private enterBallista(ball: BallEntity): void {
    const gb = TABLE_LAYOUT.guardBallista;
    ball.lockedBallista = {
      timer: 8.5,
      aimAngle: 0,
      sweepPhase: 0,
      manualCooldown: 0,
    };
    ball.ballistaCooldown = 2.4;
    ball.body.setTranslation({ x: gb.x, y: 0.28, z: gb.z }, true);
    ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.state.ballistaLoaded = true;
    this.state.ballistaAimAngle = 0;
    this.table.setBallistaState(true, 0, 1);
    this.callbacks.onSfx('target', 0.04, 1.0);
    this.addScore(1000, 15);
    this.callbacks.onCallout('GUARD BALLISTA LOADED! AIM [←/→] • FIRE [SPACE]!');
  }

  public fireBallista(overrideAngle?: number): boolean {
    const ball = this.balls.find((b) => b.lockedBallista !== null);
    if (!ball || !ball.lockedBallista) return false;
    const gb = TABLE_LAYOUT.guardBallista;
    const rawAngle = overrideAngle ?? ball.lockedBallista.aimAngle;
    const angle = Math.max(gb.minAngle, Math.min(gb.maxAngle, rawAngle));

    // Matches Three.js Y-rotation of local -X muzzle vector: (-cos(a), sin(a))
    const dirX = -Math.cos(angle);
    const dirZ = Math.sin(angle);
    const launchSpeed = 23.5;

    ball.lockedBallista = null;
    ball.ballistaCooldown = 2.5;
    ball.body.setTranslation(
      { x: gb.mountX + dirX * 0.78, y: 0.22, z: gb.z + dirZ * 0.78 },
      true
    );
    ball.body.setLinvel({ x: dirX * launchSpeed, y: 0, z: dirZ * launchSpeed }, true);

    this.state.ballistaLoaded = false;
    this.state.ballistaAimAngle = Number(angle.toFixed(3));
    this.state.ballistaShotsFired += 1;
    this.table.setBallistaState(false, angle, 0);
    this.table.triggerBallistaFire();
    this.callbacks.onSfx('plunger', 0.04, 1.0);
    this.callbacks.onSfx('slingshot', 0.05, 0.85);
    this.callbacks.onHaptic?.('plunger');
    this.callbacks.onShake?.(0.14);
    this.addScore(1500, 8);
    this.callbacks.onCallout('BALLISTA FIRED! CROSS-BOARD SHOT! +1,500');
    this.syncStateSummary();
    return true;
  }

  public triggerGameOverDirect(): void {
    this.state.ballNumber = this.state.maxBalls;
    this.clearAllBalls();
    this.completeBallAdvance();
  }

  public triggerWitnessVoiceDirect(): void {
    this.callbacks.onVoice('townsfolk_witness');
  }

  public triggerDrainDirect(): void {
    this.clearAllBalls();
    this.state.ballSaveTimer = 0;
    this.beginBallBonus();
  }

  public hitSilverStakeDirect(): void {
    this.handleSilverStakeHit();
    this.syncStateSummary();
  }

  private handleSilverStakeHit(): void {
    this.table.flashSilverStake();
    this.callbacks.onSfx('amulet', 0.03, 1.0);
    this.callbacks.onHaptic?.('bumper');
    if (!this.state.silverStakeSecured) {
      this.state.silverStakeSecured = true;
      this.state.silverStakesSecuredTotal += 1;
      this.state.bonusMultiplier = Math.min(8, this.state.bonusMultiplier + 1);
      this.table.setSilverStakeSecured(true);
      this.addScore(10000, 20);
      this.callbacks.onSfx('skillshot', 0.04, 0.92);
      this.callbacks.onShake?.(0.14);
      this.callbacks.onVoiceSequence(['townsfolk_silver_stake', 'vlad_silver_stake']);
      this.callbacks.onCallout(
        `SILVER STAKE SECURED FOR TOWNSFOLK! +10,000 • ${this.state.bonusMultiplier}X BALL BONUS!`
      );
    } else {
      this.addScore(5000, 8);
      this.callbacks.onCallout('SILVER STAKE DEFENSE BONUS! +5,000!');
    }
  }

  private triggerJackpot(title: string, points: number, storyBonus: number, isSuper = false): void {
    if (this.state.tilted) return;
    // Progressive Jackpots award 1M to 10M directly (strictly capped at 10,000,000 per jackpot)
    const awarded = Math.min(JACKPOT_CAP, Math.max(JACKPOT_BASE, Math.round(points)));
    this.state.score += awarded;
    if (this.state.score > this.state.highScore) {
      this.state.highScore = this.state.score;
    }
    this.addScore(0, storyBonus);
    this.state.jackpotsHit += 1;
    this.state.currentJackpotValue = this.getNextJackpotValue();
    const amountText = `+${awarded.toLocaleString()}`;
    this.state.lastJackpotText = `${title} ${amountText}`;
    this.callbacks.onSfx('skillshot', 0.02, 1.0);
    this.callbacks.onSfx('word_bonus', 0.02, 0.95);
    this.callbacks.onHaptic?.('jackpot');
    this.callbacks.onShake?.(isSuper ? 0.24 : 0.16);
    this.callbacks.onLightning(isSuper ? 1.25 : 0.95, isSuper ? 'multiball' : 'ramp');
    this.callbacks.onVoice(isSuper ? 'narrator_super_jackpot' : 'narrator_jackpot');
    this.callbacks.onJackpot(title, amountText, isSuper);
    this.callbacks.onCallout(`${title} ${amountText}! NEXT: ${(this.state.currentJackpotValue / 1000000).toFixed(0)}M`);
  }

  public triggerCaveDirect(caveId: CaveId = 'cellar'): void {
    const cave = TABLE_LAYOUT.caves.find((c) => c.id === caveId) ?? TABLE_LAYOUT.caves[0];
    const ball = this.balls[0] ?? this.spawnBallAt(cave.x, 0.22, cave.z, 0, 0, false);
    ball.inShooter = false;
    ball.onRamp = null;
    ball.lockedPillory = null;
    ball.lockedWhitby = null;
    ball.lockedBallista = null;
    this.enterCave(ball, cave.id);
  }

  public triggerBribePromptDirect(): void {
    if (this.state.bribeUsedThisBall) return;
    if (this.state.storyPoints < this.state.bribeCost) {
      this.state.storyPoints = this.state.bribeCost + 500;
    }
    this.clearAllBalls();
    this.state.bribeActive = true;
    this.state.bribeTimer = 4.5;
    this.callbacks.onVoice('guard_drain');
    this.callbacks.onCallout(`BRIBE THE GUARD (${this.state.bribeCost.toLocaleString()} STORY)!`);
    this.syncStateSummary();
  }

  public hitHouseTargetDirect(index = 0): void {
    const tg = TABLE_LAYOUT.targets[index % TABLE_LAYOUT.targets.length];
    if (tg) this.handleHouseTargetHit(tg);
  }

  public collectAllDraculaDirect(): void {
    for (let i = 0; i < DRACULA_WORD.length; i++) {
      this.collectDraculaLetter(i);
    }
    this.syncStateSummary();
  }

  public hitTownsfolkHazardDirect(index = 0): void {
    const h = this.hazards[index % this.hazards.length];
    if (h) this.handleTownsfolkHit(h);
  }

  private handleTownsfolkHit(h: TownsfolkHazardState): void {
    const def = TABLE_LAYOUT.townsfolkHazards[h.id];
    h.knockdownTimer = 7.5;
    h.hitFlash = 1.0;
    this.state.hazardsKnockedDown += 1;
    this.state.townsfolkHitsThisBall += 1;
    this.state.townsfolkHitsTotal += 1;
    this.callbacks.onSfx('bumper');
    this.callbacks.onHaptic?.('bumper');
    this.addScore(600, 6);

    const remaining = this.hazards.filter((hz) => hz.knockdownTimer <= 0).length;
    this.state.activeHazards = remaining;

    if (remaining === 0) {
      this.state.bonusMultiplier = Math.min(8, this.state.bonusMultiplier + 1);
      this.addScore(2000, 15);
      this.callbacks.onSfx('amulet');
      this.callbacks.onVoice('vlad_hazard_clear');
      this.callbacks.onCallout(
        `MOB DISPERSED! +2,000 • ${this.state.bonusMultiplier}X BALL BONUS!`
      );
    } else {
      if (this.state.multiballActive) {
        this.triggerMultiballChaosVoice();
      } else {
        this.callbacks.onVoice('townsfolk_taunt');
      }
      this.callbacks.onCallout(
        `${def.label.toUpperCase()} HIT (${this.state.townsfolkHitsThisBall} THIS BALL)! +600`
      );
    }
  }

  private addScore(basePoints: number, storyBonus = 0): void {
    if (this.state.tilted) return;
    const hoardMult = this.state.storyHoardTimer > 0 ? 2 : 1;
    const wordDoubleMult = this.state.wordBonusDoubleTimer > 0 ? 2 : 1;
    const wizardMult = this.state.wizardModeActive ? 3 : 1;
    const legacyMult = this.state.modernLegacyActive ? 2 : 1;
    const totalMult = this.state.multiplier * hoardMult * wordDoubleMult * wizardMult * legacyMult;
    if (basePoints > 0) {
      this.state.score += Math.round(basePoints * totalMult);
      if (this.state.score > this.state.highScore) {
        this.state.highScore = this.state.score;
      }
    }
    if (storyBonus > 0) {
      const earned = Math.round(storyBonus * STORY_POINT_SCALE * hoardMult);
      this.state.storyPoints += earned;
      this.state.storyPointsThisBall += earned;
    }
  }

  private checkAllModesComplete(): void {
    if (
      this.state.mode1ForgedLetterComplete &&
      this.state.mode2SaxonRevengeComplete &&
      this.state.mode3PamphletComplete &&
      !this.state.whitbyAbbeyLit &&
      !this.state.wizardModeActive
    ) {
      this.state.whitbyAbbeyLit = true;
      this.table.setWhitbyAbbeyState(true, false);
      this.callbacks.onSfx('amulet');
      this.callbacks.onCallout('ALL 3 CHRONICLES COMPLETE! SHOOT CENTER WHITBY ABBEY SCOOP!');
    }
  }

  private handleBrasovBumperHit(ball: BallEntity, bumperId: number, nx: number, nz: number): void {
    const vIn = ball.body.linvel();
    const incomingSpeed = Math.hypot(vIn.x, vIn.z);
    const superJets = this.state.mode2SaxonRevengeComplete || this.state.multiballActive;
    const baseKick = superJets ? 20.2 : 17.8;
    const kickSpeed = Math.min(24.5, baseKick + Math.min(2.4, incomingSpeed * 0.12));
    const jitterAngle = (Math.random() - 0.5) * 0.26;
    const cosJ = Math.cos(jitterAngle);
    const sinJ = Math.sin(jitterAngle);
    const kx = nx * cosJ - nz * sinJ;
    const kz = nx * sinJ + nz * cosJ;

    ball.body.setLinvel({ x: kx * kickSpeed, y: 0, z: kz * kickSpeed }, true);
    ball.bumperCooldown = 0.09;
    this.table.flashBumper(bumperId);
    this.callbacks.onShake?.(0.06);
    this.callbacks.onHaptic?.('bumper');
    this.callbacks.onSfx('brasov_bumper', 0.06, 1.0);

    this.state.mode2BrasovHits += 1;
    if (!this.state.mode2SaxonRevengeComplete) {
      this.activeStoryFeature = 'saxon_revenge';
    }
    const isSuperScore = this.state.mode2SaxonRevengeComplete;
    this.addScore(isSuperScore ? 700 : 350, isSuperScore ? 4 : 2);

    // Ball 2 (Confinement): Pop Bumpers fuel or score Nuremberg Press Frenzy
    let frenzyEvent = false;
    if (this.state.ballNumber === 2) {
      if (this.state.nurembergFrenzyActive) {
        frenzyEvent = true;
        this.state.nurembergFrenzyHits += 1;
        this.state.nurembergFrenzyTotal += 2500;
        this.addScore(2500, 6);
        if (this.state.nurembergFrenzyHits % 2 === 0) {
          this.callbacks.onSfx('press_slam', 0.08, 0.55);
        }
        this.callbacks.onCallout(
          `PRESS FRENZY BUMPER #${this.state.nurembergFrenzyHits}! +2,500 • +60 STORY!`
        );
      } else {
        this.state.ball2PressBumperHits += 1;
        if (this.state.ball2PressBumperHits >= BALL2_PRESS_BUMPERS_REQUIRED) {
          frenzyEvent = true;
          this.startNurembergPressFrenzy();
        }
      }
    }

    if (this.state.mode2BrasovHits === 1) {
      this.callbacks.onStoryBeat?.(
        'mode',
        "SAXON MERCHANTS' REVENGE",
        'Brasov merchants fuel the Nuremberg presses'
      );
      this.callbacks.onLightning(0.92, 'story');
      this.callbacks.onVoiceSequence(['merchant_saxon', 'printer_saxon']);
      if (!frenzyEvent) {
        this.callbacks.onCallout('BRAȘOV MARKET! SAXON MERCHANTS REVENGE!');
      }
    } else if (
      this.state.mode2BrasovHits >= BRASOV_BUMPER_HITS_REQUIRED &&
      !this.state.mode2SaxonRevengeComplete
    ) {
      this.state.mode2SaxonRevengeComplete = true;
      if (this.activeStoryFeature === 'saxon_revenge') {
        this.activeStoryFeature = null;
      }
      this.addScore(15000, 15);
      this.callbacks.onSfx('amulet');
      this.callbacks.onStoryBeat?.('mode');
      this.callbacks.onLightning(1.0, 'story');
      if (!frenzyEvent) {
        this.callbacks.onCallout('EXTRA EDITION! SENSATIONALISM MULTIPLIED! (+15,000)');
      }
      this.checkAllModesComplete();
    } else if (!frenzyEvent && isSuperScore && this.state.mode2BrasovHits % 3 === 0) {
      this.callbacks.onCallout('EXTRA EDITION! SENSATIONALISM MULTIPLIED!');
      this.callbacks.onVoice('townsfolk_witness');
    } else if (!frenzyEvent && (this.state.mode2BrasovHits === 6 || this.state.mode2BrasovHits === 12)) {
      this.callbacks.onVoice('townsfolk_witness');
    }
  }

  private handleMoldavianAllianceHit(): void {
    this.table.flashMoldavianTarget();
    this.callbacks.onSfx('target', 0.04, 1.0);
    this.callbacks.onHaptic?.('target');
    this.addScore(2500, 8);

    // Ball 3 (Act III: The Return): Moldavian Alliance target ignites 1476 Wallachian Campaign
    let campaignStarted = false;
    if (this.state.ballNumber === 3 && !this.state.wallachianCampaignActive) {
      this.startWallachianCampaign();
      campaignStarted = true;
    }

    if (this.state.multiballActive) {
      this.addScore(12000, 10);
      this.callbacks.onSfx('amulet', 0.03, 1.0);
      if (!this.state.multiballJackpotLit) {
        this.state.multiballJackpotLit = true;
        if (!campaignStarted) {
          this.callbacks.onCallout(
            'MOLDAVIAN ALLIANCE! JACKPOT RE-LIT! SHOOT CLOCK TOWER!'
          );
        }
      } else if (!campaignStarted) {
        this.callbacks.onCallout(
          'MOLDAVIAN ALLIANCE BONUS! +12,000 • SHOOT CLOCK TOWER FOR JACKPOT!'
        );
      }
      return;
    }

    this.state.moldavianAllianceHits = Math.min(
      MOLDAVIAN_HITS_REQUIRED,
      this.state.moldavianAllianceHits + 1
    );
    this.moldavianDecayTimer = MOLDAVIAN_DECAY_SEC;
    this.table.setMoldavianHits(this.state.moldavianAllianceHits);

    if (this.state.moldavianAllianceHits >= MOLDAVIAN_HITS_REQUIRED) {
      this.state.moldavianAllianceHits = 0;
      this.moldavianDecayTimer = 0;
      this.table.setMoldavianHits(0);
      this.startTowerMultiball();
    } else if (!campaignStarted) {
      this.callbacks.onCallout(
        `MOLDAVIAN ALLIANCE (${this.state.moldavianAllianceHits}/${MOLDAVIAN_HITS_REQUIRED}): HIT BEFORE DECAY FOR MULTIBALL!`
      );
    }
  }

  private enterWhitbyAbbeyScoop(ball: BallEntity): void {
    ball.lockedWhitby = { timer: 1.5 };
    ball.whitbyCooldown = 3.0;
    ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);

    if (this.state.whitbyAbbeyLit && !this.state.wizardModeActive) {
      this.state.whitbyAbbeyLit = false;
      this.state.wizardModeActive = true;
      this.state.wizardModeTimer = 45.0;
      this.state.modernTransylvaniaBg = true;
      this.table.setWhitbyAbbeyState(false, true);
      this.table.setModernTransylvaniaBg(true);
      this.callbacks.onStoryBeat?.(
        'wizard',
        "BRAM STOKER'S LIBRARY (1890s)",
        'History and Carpathian folklore entwine'
      );
      this.callbacks.onLightning(1.35, 'multiball');
      this.scheduleStormFlash(0.92, 1.05, 'story');
      this.callbacks.onHaptic?.('multiball');
      this.callbacks.onSfx('wizard_library', 0.0, 1.0);
      this.callbacks.onVoiceSequence(
        ['stoker_library', 'historian_fiction', 'vlad_echo', 'vlad_wizard_late'],
        true
      );
      this.addScore(50000, 40);
      this.callbacks.onCallout("BRAM STOKER'S LIBRARY (1890s): 3X SCORING!");
    } else if (this.state.wizardModeActive) {
      this.addScore(25000, 15);
      this.callbacks.onSfx('word_bonus', 0.02, 1.0);
      this.callbacks.onShake?.(0.16);
      this.callbacks.onHaptic?.('bumper');
      this.callbacks.onWordBonus('STOKER ARCHIVE RELIC BONUS! +25,000!');
      this.callbacks.onCallout('WHITBY ABBEY CHRONICLE BONUS! +25,000!');
    } else {
      this.callbacks.onSfx('cave');
      this.addScore(1500, 8);
      const done =
        (this.state.mode1ForgedLetterComplete ? 1 : 0) +
        (this.state.mode2SaxonRevengeComplete ? 1 : 0) +
        (this.state.mode3PamphletComplete ? 1 : 0);
      this.callbacks.onCallout(`WHITBY ABBEY SCOOP: COMPLETE ALL 3 CHRONICLES (${done}/3) TO LIGHT!`);
    }
  }

  private collectDraculaLetter(letterIndex: number): boolean {
    if (letterIndex < 0 || letterIndex >= DRACULA_WORD.length) return false;
    const wasLit = this.state.draculaLetters[letterIndex];
    this.state.draculaLetters[letterIndex] = true;
    this.table.setDraculaLetterLit(letterIndex, true);

    const matchingTarget = TABLE_LAYOUT.targets.find(
      (t) => t.word === 'DRACULA' && t.wordIndex === letterIndex
    );
    if (matchingTarget) {
      this.targetHitMask[matchingTarget.id] = true;
      this.table.setTargetLit(matchingTarget.id, true);
    }

    const count = this.state.draculaLetters.filter(Boolean).length;
    this.state.draculaCollectedCount = count;

    if (!wasLit) {
      this.checkDraculaSubWordBonuses();
    }

    if (!wasLit && count >= DRACULA_WORD.length && !this.state.towerUnlocked) {
      this.state.towerUnlocked = true;
      this.state.towerUnlockTimer = TOWER_UNLOCK_WINDOW;
      this.state.towerMultiballLocks = 0;
      if (!this.state.wordsSpelledThisBall.includes('DRACULA')) {
        this.state.wordsSpelledThisBall.push('DRACULA');
      }
      this.state.bonusMultiplier = Math.min(8, this.state.bonusMultiplier + 1);
      // Spelling full DRACULA arms the Left Outlane Kickback!
      this.state.kickbackArmed = true;
      this.table.setKickbackArmed(true);
      this.table.setTowerUnlockedVisual(true);
      this.callbacks.onLightning(1.15, 'tower');
      this.callbacks.onSfx('amulet');
      this.addScore(3500, 20);
      this.callbacks.onCallout(
        'DRACULA COMPLETE! SHOOT TOWER 2× IN 25S • LEFT KICKBACK ARMED!'
      );
      return true;
    }
    return !wasLit;
  }

  private checkDraculaSubWordBonuses(): void {
    const available: Record<string, number> = { D: 0, R: 0, A: 0, C: 0, U: 0, L: 0 };
    for (let i = 0; i < DRACULA_WORD.length; i++) {
      if (this.state.draculaLetters[i]) {
        const ch = DRACULA_WORD[i];
        available[ch] = (available[ch] ?? 0) + 1;
      }
    }

    const newlyCompleted: DraculaSubWordDef[] = [];
    for (const def of DRACULA_SUB_WORDS) {
      if (this.state.draculaBonusWordsAwarded.includes(def.word)) continue;

      const needed: Record<string, number> = {};
      for (const ch of def.word) {
        needed[ch] = (needed[ch] ?? 0) + 1;
      }

      let canSpell = true;
      for (const ch of Object.keys(needed)) {
        if ((available[ch] ?? 0) < needed[ch]) {
          canSpell = false;
          break;
        }
      }

      if (canSpell) {
        this.state.draculaBonusWordsAwarded.push(def.word);
        if (!this.state.wordsSpelledThisBall.includes(def.word)) {
          this.state.wordsSpelledThisBall.push(def.word);
        }
        newlyCompleted.push(def);
      }
    }

    if (newlyCompleted.length === 0) return;

    let totalBasePts = 0;
    const effectTags: string[] = [];

    for (const def of newlyCompleted) {
      totalBasePts += def.points;
      if (def.multBoost) {
        this.state.multiplier = Math.min(6, this.state.multiplier + 1);
        this.state.bonusMultiplier = Math.min(8, this.state.bonusMultiplier + 1);
      }
      if (def.doubleScoringSec) {
        this.state.wordBonusDoubleTimer = Math.max(
          this.state.wordBonusDoubleTimer,
          def.doubleScoringSec
        );
      }
      if (def.armKickback) {
        this.state.kickbackArmed = true;
        this.table.setKickbackArmed(true);
      }
      this.addScore(def.points, def.storyPoints);
      if (def.effectLabel) {
        effectTags.push(def.effectLabel);
      }
    }

    this.callbacks.onSfx('word_bonus', 0.03, 1.0);
    this.callbacks.onHaptic?.('bumper');

    const wordsJoined = newlyCompleted.map((d) => d.word).join(' + ');
    const ptsText = `+${totalBasePts.toLocaleString()}`;
    const effectSuffix =
      effectTags.length > 0 ? ` • ${effectTags.slice(0, 2).join(' • ')}` : '';
    const toastText = `WORD BONUS: ${wordsJoined}! ${ptsText}${effectSuffix}`;
    this.state.lastWordBonus = toastText;
    this.callbacks.onWordBonus(toastText);
  }

  private awardNextUncollectedDraculaLetter(): void {
    const nextIdx = this.state.draculaLetters.findIndex((lit) => !lit);
    if (nextIdx >= 0) {
      this.collectDraculaLetter(nextIdx);
    }
  }

  private resetDraculaCycle(): void {
    this.state.draculaLetters = [false, false, false, false, false, false, false];
    this.state.draculaCollectedCount = 0;
    this.state.draculaBonusWordsAwarded = [];
    this.state.towerUnlocked = false;
    this.state.towerUnlockTimer = 0;
    this.state.towerMultiballLocks = 0;
    this.table.setTowerUnlockedVisual(false);
    for (let i = 0; i < DRACULA_WORD.length; i++) {
      this.table.setDraculaLetterLit(i, false);
    }
    for (const tg of TABLE_LAYOUT.targets) {
      if (tg.word === 'DRACULA') {
        this.targetHitMask[tg.id] = false;
        this.table.setTargetLit(tg.id, false);
      }
    }
  }

  private handleHouseTargetHit(tg: TargetDef): void {
    this.state.houseTargetsHit += 1;
    this.targetHitMask[tg.id] = true;
    this.table.setTargetLit(tg.id, true);
    this.callbacks.onSfx('target');
    this.callbacks.onHaptic?.('target');

    if (tg.word === 'DRACULA') {
      const newlyCollected = this.collectDraculaLetter(tg.wordIndex);
      this.addScore(newlyCollected ? 850 : 350, newlyCollected ? 5 : 2);
      if (newlyCollected && !this.state.towerUnlocked) {
        this.callbacks.onCallout(
          `DRACULA ${tg.letter} LIT! (${this.state.draculaCollectedCount}/7)`
        );
      }
      return;
    }

    // Bonus house feature words: ESCAPE, STORY, TOWER, VLAD
    this.addScore(550, tg.word === 'STORY' ? 6 : 4);

    const wordTargets = TABLE_LAYOUT.targets.filter((t) => t.word === tg.word);
    const wordComplete = wordTargets.every((t) => this.targetHitMask[t.id]);
    if (wordComplete) {
      this.completeBonusWord(tg.word, wordTargets);
    } else {
      const litCount = wordTargets.filter((t) => this.targetHitMask[t.id]).length;
      this.callbacks.onCallout(`${tg.word} ${tg.letter} (${litCount}/${wordTargets.length})`);
      if (this.state.houseTargetsHit % 4 === 0) {
        this.callbacks.onVoice('townsfolk_witness');
      }
    }
  }

  private completeBonusWord(word: TargetWord, wordTargets: TargetDef[]): void {
    for (const t of wordTargets) {
      this.targetHitMask[t.id] = false;
      this.table.setTargetLit(t.id, false);
    }
    if (!this.state.wordsSpelledThisBall.includes(word)) {
      this.state.wordsSpelledThisBall.push(word);
    }

    if (word === 'STORY') {
      this.state.storyHoardTimer = Math.max(this.state.storyHoardTimer, 14.0);
      this.addScore(2500, 25);
      this.callbacks.onSfx('cave');
      this.callbacks.onCallout('STORY COMPLETE! HOARD 2X ACTIVE!');
    } else if (word === 'ESCAPE') {
      this.addScore(3000, 15);
      this.awardNextUncollectedDraculaLetter();
      this.callbacks.onSfx('amulet');
      if (!this.state.towerUnlocked) {
        this.callbacks.onCallout('ESCAPE COMPLETE! +1 DRACULA LETTER!');
      }
    } else if (word === 'TOWER') {
      this.state.amuletLevel = Math.min(5, this.state.amuletLevel + 1);
      this.state.multiplier = this.state.amuletLevel;
      this.table.setAmuletLevel(this.state.amuletLevel);
      this.addScore(3000, 12);
      this.awardNextUncollectedDraculaLetter();
      this.callbacks.onSfx('amulet');
      if (!this.state.towerUnlocked) {
        this.callbacks.onCallout(`TOWER COMPLETE! AMULET ${this.state.amuletLevel}x +1 DRACULA!`);
      }
    } else if (word === 'VLAD') {
      this.addScore(2500, 15);
      this.awardNextUncollectedDraculaLetter();
      this.callbacks.onSfx('amulet');
      if (!this.state.towerUnlocked) {
        this.callbacks.onCallout('VLAD COMPLETE! +2,500 & +1 DRACULA!');
      }
    }
  }

  private triggerMultiballChaosVoice(): void {
    const key: VoiceKey =
      this.multiballChaosIndex % 2 === 0
        ? 'guard_multiball_chaos'
        : 'townsfolk_multiball_chaos';
    this.multiballChaosIndex += 1;
    this.callbacks.onVoice(key);
  }

  private triggerNearDrainVoice(): void {
    if (this.nearDrainVoiceCooldown > 0) return;
    this.nearDrainVoiceCooldown = 5.5;
    const key: VoiceKey =
      this.nearDrainToggle % 2 === 0 ? 'vlad_near_drain' : 'townsfolk_near_drain';
    this.nearDrainToggle += 1;
    this.callbacks.onVoice(key);
  }

  private triggerRavenRescue(ball: BallEntity, grab: THREE.Vector3): void {
    // Crow can save at most once per GAME
    this.state.ravenReady = false;
    this.state.ravenUsedThisBall = true;
    this.state.ravenCooldown = 0;
    const drop = new THREE.Vector3(-0.4, 0.85, -0.6);
    ball.ravenCarried = { timer: 0, start: grab, drop, wingsPlayed: false };
    this.table.triggerRavenSwoop(grab, drop);
    this.callbacks.onSfx('raven_caw', 0.05, 1.0);
    this.callbacks.onVoice('vlad_raven_save');
    this.callbacks.onCallout('CROW COMPANION SAVES THE BALL! (1/GAME USED)');
  }

  private enterRamp(
    ball: BallEntity,
    ramp: RampDef,
    entrySpeed: number,
    immediateAward = false
  ): void {
    const rawSpeed = Math.max(Math.abs(ramp.minEntryVz), entrySpeed);
    // Solid flipper shots get a gentle funnel momentum assist; weak or glancing rolls stall and roll back
    const startSpeed =
      rawSpeed >= ramp.minClimbSpeed * 0.92 ? rawSpeed * 1.06 : rawSpeed;
    ball.onRamp = {
      ramp,
      u: 0.01,
      speed: startSpeed,
      crested: immediateAward,
      stalled: false,
      maxU: 0.01,
    };
    ball.rampCooldown = 0.5;
    ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.callbacks.onSfx('ramp', 0.08, immediateAward ? 0.95 : 0.55);
    this.callbacks.onHaptic?.('ramp');

    if (immediateAward) {
      this.completeRamp(ball, ramp);
    }
  }

  private completeRamp(ball: BallEntity, ramp: RampDef): void {
    ball.rampCooldown = 1.6;
    this.callbacks.onSfx('ramp', 0.02, 1.0);
    this.callbacks.onHaptic?.('ramp');

    this.state.rampsCleared += 1;
    this.rampVoiceCounter += 1;
    // Silver Amulet boosts ramp shot score multiplier!
    this.state.amuletLevel = Math.min(5, this.state.amuletLevel + 1);
    this.state.multiplier = Math.max(this.state.multiplier, this.state.amuletLevel);
    this.table.setAmuletLevel(this.state.amuletLevel);
    this.addScore(1500, 10);

    // Record ramp sequence for Story-Linked Ramp Combos (generous 8.0s window)
    if (this.rampComboTimer <= 0) {
      this.rampComboHistory = [];
    }
    this.rampComboHistory.push(ramp.id);
    if (this.rampComboHistory.length > 3) {
      this.rampComboHistory.shift();
    }
    this.rampComboTimer = this.rampComboWindow;

    // Active Ball 2 Timed Feature: Nuremberg Press Frenzy boosted ramp scoring
    let timedFeatureHit = false;
    if (this.state.nurembergFrenzyActive) {
      timedFeatureHit = true;
      this.state.nurembergFrenzyHits += 1;
      this.state.nurembergFrenzyTotal += 6000;
      this.addScore(6000, 15);
      this.callbacks.onSfx('press_slam', 0.04, 0.65);
      this.callbacks.onWordBonus(
        `PRESS FRENZY RAMP #${this.state.nurembergFrenzyHits}! +6,000 • +150 STORY!`
      );
    } else if (this.state.wallachianCampaignActive) {
      // Active Ball 3 Timed Feature: 1476 Wallachian Campaign escalating ramp & tower jackpots
      timedFeatureHit = true;
      const strikeNum = this.state.wallachianCampaignHits + 1;
      const towerBonus = ramp.id === 'tower' ? 25000 : 0;
      const strikePts = Math.min(150000, 25000 * strikeNum) + towerBonus;
      const strikeStory = Math.min(50, 20 + this.state.wallachianCampaignHits * 10);
      this.state.wallachianCampaignHits = strikeNum;
      this.state.wallachianCampaignTotal += strikePts;
      this.addScore(strikePts, strikeStory);
      this.callbacks.onSfx('war_drums_chains', 0.04, 0.55);
      this.callbacks.onSfx('skillshot', 0.03, 0.85);
      this.callbacks.onLightning(ramp.id === 'tower' ? 1.25 : 1.0, ramp.id === 'tower' ? 'tower' : 'ramp');
      this.callbacks.onWordBonus(
        `1476 CAMPAIGN STRIKE #${strikeNum}! +${strikePts.toLocaleString()} • +${strikeStory * STORY_POINT_SCALE} STORY!`
      );
    }

    // Ball 2 Story Combo: Visegrad Escape Attempt (Left Royal Seal Spinner -> Clock Tower Ramp within 7s)
    let ball2EscapeFired = false;
    if (
      ramp.id === 'tower' &&
      this.state.ballNumber === 2 &&
      this.state.ball2EscapeComboTimer > 0
    ) {
      ball2EscapeFired = true;
      this.state.ball2EscapeComboTimer = 0;
      this.state.ball2StoryCombosHit += 1;
      this.state.rampCombosHit += 1;
      this.state.lastRampCombo = 'VISEGRAD ESCAPE ATTEMPT';
      this.state.multiplier = Math.min(6, this.state.multiplier + 1);
      this.state.bonusMultiplier = Math.min(8, this.state.bonusMultiplier + 1);
      this.addScore(40000, 40);
      this.callbacks.onSfx('skillshot', 0.02, 1.0);
      this.callbacks.onSfx('word_bonus', 0.02, 1.0);
      this.callbacks.onLightning(1.25, 'tower');
      this.callbacks.onShake?.(0.18);
      this.callbacks.onVoice('visegrad_escape');
      this.callbacks.onSpecialBanner?.(
        'VISEGRAD ESCAPE ATTEMPT',
        `STORY COMBO! +40,000 • +400 STORY • ${this.state.multiplier}X MULT`,
        'story'
      );
      this.callbacks.onWordBonus(
        'STORY COMBO: VISEGRAD ESCAPE ATTEMPT! +40,000 • +400 STORY • +1X MULT!'
      );
      this.callbacks.onCallout(
        `VISEGRAD ESCAPE ATTEMPT! +40,000 • ${this.state.multiplier}X MULT!`
      );
    }

    // Evaluate Story-Linked Ramp Combos (returns true if a combo fired)
    const comboTriggered = this.evaluateRampCombos() || ball2EscapeFired;

    if (ramp.id === 'tower') {
      this.state.leftRampStreak = 0;
      this.state.towerHits += 1;
      if (this.state.towerUnlocked && !this.state.multiballActive) {
        this.state.towerMultiballLocks += 1;
        if (this.state.towerMultiballLocks >= TOWER_MULTIBALL_LOCKS_REQUIRED) {
          this.state.towerMultiballLocks = 0;
          this.state.towerUnlockTimer = 0;
          this.startTowerMultiball();
        } else {
          this.state.towerUnlockTimer = Math.max(this.state.towerUnlockTimer, 18.0);
          this.callbacks.onLightning(1.15, 'tower');
          this.callbacks.onSfx('amulet', 0.03, 1.0);
          this.addScore(5000, 12);
          this.callbacks.onCallout(
            `TOWER LOCK ${this.state.towerMultiballLocks}/${TOWER_MULTIBALL_LOCKS_REQUIRED}! HIT CLOCK TOWER AGAIN BEFORE GATE CLOSES!`
          );
        }
      } else if (!this.state.multiballActive) {
        this.callbacks.onLightning(1.15, 'tower');
        this.awardNextUncollectedDraculaLetter();
        if (!comboTriggered) {
          if (this.state.ballNumber >= 3) {
            this.callbacks.onVoice('historian_late_tension');
          } else {
            this.callbacks.onVoice('townsfolk_witness');
          }
        }
        if (!this.state.towerUnlocked && !comboTriggered && !timedFeatureHit) {
          this.callbacks.onCallout(
            `CLOCK TOWER RAMP! SPELL DRACULA (${this.state.draculaCollectedCount}/7) TO UNLOCK MULTIBALL!`
          );
        }
      } else {
        // During Multiball, Clock Tower awards Progressive Jackpot only when Jackpot is LIT!
        if (this.state.multiballJackpotLit) {
          const isSuper = (this.state.jackpotsHit + 1) % 3 === 0;
          const jackpotPts = this.getNextJackpotValue();
          this.state.multiballJackpotLit = false;
          this.triggerJackpot(
            isSuper ? 'CLOCK TOWER SUPER JACKPOT' : 'CLOCK TOWER JACKPOT',
            jackpotPts,
            isSuper ? 25 : 15,
            isSuper
          );
          this.callbacks.onCallout(
            `JACKPOT CASHED! HIT SIDE RAMP OR ALLIANCE TO RE-LIGHT!`
          );
          this.triggerMultiballChaosVoice();
        } else {
          this.addScore(25000, 10);
          this.callbacks.onSfx('amulet', 0.04, 0.9);
          this.callbacks.onCallout(
            'JACKPOT UNLIT! HIT LEFT/RIGHT RAMP OR ALLIANCE TO RE-LIGHT!'
          );
        }
      }
      return;
    }

    if (ramp.id === 'left') {
      this.callbacks.onLightning(0.88, 'ramp');
      this.callbacks.onSfx('amulet');
      this.state.leftRampStreak += 1;

      if (this.state.multiballActive && !this.state.multiballJackpotLit) {
        this.state.multiballJackpotLit = true;
        this.callbacks.onCallout('JACKPOT RE-LIT! SHOOT CLOCK TOWER!');
      }

      // Pamphlet Exaggerations (Nuremberg Press Ramps)
      let mode3Event = false;
      this.state.mode3NurembergRamps += 1;
      if (!this.state.mode3PamphletComplete) {
        this.activeStoryFeature = 'pamphlet_myth';
      }
      if (this.state.mode3NurembergRamps === 1) {
        mode3Event = true;
        this.callbacks.onStoryBeat?.(
          'mode',
          'PAMPHLET EXAGGERATIONS',
          'Woodcuts and rumor sweep across Europe'
        );
        this.callbacks.onVoiceSequence(['pamphleteer_ramp', 'vlad_pamphlet', 'historian_factcheck']);
        if (!comboTriggered && !timedFeatureHit) {
          this.callbacks.onCallout(
            `BRASS LEFT RAMP! HIT ${NUREMBERG_RAMPS_REQUIRED - 1} MORE RAMPS TO DEBUNK THE MYTH!`
          );
        }
      } else if (
        this.state.mode3NurembergRamps >= NUREMBERG_RAMPS_REQUIRED &&
        !this.state.mode3PamphletComplete
      ) {
        mode3Event = true;
        this.state.mode3PamphletComplete = true;
        if (this.activeStoryFeature === 'pamphlet_myth') {
          this.activeStoryFeature = null;
        }
        this.addScore(20000, 15);
        this.callbacks.onStoryBeat?.('mode');
        this.callbacks.onSfx('word_bonus', 0.03, 0.95);
        this.callbacks.onWordBonus('MYTH DEBUNKED! +20,000 • +150 STORY!');
        if (!comboTriggered && !timedFeatureHit) {
          this.callbacks.onCallout('NUREMBERG PRESS DEBUNKED! +20,000 • +150 STORY!');
        }
        this.checkAllModesComplete();
      }

      const len = this.rampComboHistory.length;
      const primedRightLeft =
        len >= 2 &&
        this.rampComboHistory[len - 2] === 'right' &&
        this.rampComboHistory[len - 1] === 'left';
      if (primedRightLeft && this.state.ballNumber === 3) {
        this.state.ball3ThirdReignComboTimer = this.rampComboTimer;
      }

      if (this.state.leftRampStreak >= 3) {
        this.state.leftRampStreak = 0;
        this.state.romaniMusicActive = true;
        this.state.romaniMusicTimer = 16.0;
        this.state.multiplier = Math.min(6, this.state.multiplier + 1);
        this.state.bonusMultiplier = Math.min(8, this.state.bonusMultiplier + 1);
        this.addScore(12000, 18);
        this.table.setRomaniMusicVisual(true);
        this.callbacks.onRomaniMusic?.(16.0);
        this.callbacks.onSfx('word_bonus', 0.02, 1.0);
        this.callbacks.onWordBonus('♪ CARPATHIAN REVELRY! ROMANI MUSIC BONUS +12,000 • +1X MULT!');
        this.callbacks.onSpecialBanner?.(
          'CARPATHIAN REVELRY',
          '3× LEFT RAMP • ROMANI MUSIC BONUS & +1X MULT',
          'festive'
        );
        this.callbacks.onCallout(
          'CARPATHIAN REVELRY! 3× LEFT RAMP: ROMANI MUSIC BONUS +12,000 & +1X MULT!'
        );
      } else if (!comboTriggered && !mode3Event && !this.state.multiballActive) {
        this.addScore(2500, 5);
        if (primedRightLeft) {
          this.callbacks.onCallout(
            this.state.ballNumber === 3
              ? 'RIGHT → LEFT! SHOOT CLOCK TOWER IN 8S FOR THE RETURN COMBO!'
              : 'RIGHT → LEFT! SHOOT CLOCK TOWER FOR THE EXILE ESCAPE COMBO!'
          );
        } else if (this.state.leftRampStreak === 2) {
          this.callbacks.onCallout(
            'BRASS LEFT RAMP (2/3 IN A ROW): 1 MORE FOR ROMANI MUSIC BONUS!'
          );
        } else if (!timedFeatureHit) {
          this.callbacks.onCallout(
            `BRASS LEFT RAMP! +2,500 (${this.state.leftRampStreak}/3 ROMANI STREAK)`
          );
        }
      }
      return;
    }

    // Copper Right Ramp: 15 Hits (with decay) -> NIGHT OF THE LIVING (2-Ball Multiball)!
    this.state.leftRampStreak = 0;
    this.state.rightRampHits += 1;
    this.rightRampDecayTimer = NIGHT_LIVING_DECAY_SEC;
    this.callbacks.onLightning(0.84, 'ramp');
    this.callbacks.onSfx('amulet');

    if (this.state.multiballActive && !this.state.multiballJackpotLit) {
      this.state.multiballJackpotLit = true;
      this.callbacks.onCallout('JACKPOT RE-LIT! SHOOT CLOCK TOWER!');
    }

    let mode3Event = false;
    this.state.mode3NurembergRamps += 1;
    if (!this.state.mode3PamphletComplete) {
      this.activeStoryFeature = 'pamphlet_myth';
    }
    if (this.state.mode3NurembergRamps === 1) {
      mode3Event = true;
      this.callbacks.onStoryBeat?.(
        'mode',
        'PAMPHLET EXAGGERATIONS',
        'Woodcuts and rumor sweep across Europe'
      );
      this.callbacks.onVoiceSequence(['pamphleteer_ramp', 'vlad_pamphlet', 'historian_factcheck']);
    } else if (
      this.state.mode3NurembergRamps >= NUREMBERG_RAMPS_REQUIRED &&
      !this.state.mode3PamphletComplete
    ) {
      mode3Event = true;
      this.state.mode3PamphletComplete = true;
      if (this.activeStoryFeature === 'pamphlet_myth') {
        this.activeStoryFeature = null;
      }
      this.addScore(20000, 15);
      this.callbacks.onStoryBeat?.('mode');
      this.callbacks.onSfx('word_bonus', 0.03, 0.95);
      this.callbacks.onWordBonus('MYTH DEBUNKED! +20,000 • +150 STORY!');
      this.checkAllModesComplete();
    }

    if (this.state.rightRampHits >= NIGHT_LIVING_HITS_REQUIRED) {
      this.state.rightRampHits = 0;
      this.rightRampDecayTimer = 0;
      this.startNightOfTheLivingMultiball();
    } else {
      this.addScore(2500, 5);
      if (!comboTriggered && !timedFeatureHit && !this.state.multiballActive) {
        const hits = this.state.rightRampHits;
        const leftToGo = NIGHT_LIVING_HITS_REQUIRED - hits;
        if (hits === NIGHT_LIVING_HITS_REQUIRED - 1) {
          this.callbacks.onCallout(
            `COPPER RIGHT RAMP (${hits}/${NIGHT_LIVING_HITS_REQUIRED}): ONE MORE FOR NIGHT OF THE LIVING!`
          );
        } else if (hits === NIGHT_LIVING_HITS_REQUIRED - 3) {
          this.callbacks.onCallout(
            `COPPER RIGHT RAMP (${hits}/${NIGHT_LIVING_HITS_REQUIRED}): 3 MORE FOR NIGHT OF THE LIVING!`
          );
        } else if (hits === 9 || hits === 6) {
          this.callbacks.onCallout(
            `SHADOWS GATHER... RIGHT RAMP (${hits}/${NIGHT_LIVING_HITS_REQUIRED}): ${leftToGo} TO NIGHT OF THE LIVING!`
          );
        } else if (mode3Event && this.state.mode3PamphletComplete) {
          this.callbacks.onCallout(
            `MYTH DEBUNKED! +20,000 • RIGHT RAMP (${hits}/${NIGHT_LIVING_HITS_REQUIRED})`
          );
        } else {
          this.callbacks.onCallout(
            `COPPER RIGHT RAMP! +2,500 (${hits}/${NIGHT_LIVING_HITS_REQUIRED} NIGHT OF THE LIVING)`
          );
        }
      }
    }
  }

  private evaluateRampCombos(): boolean {
    const h = this.rampComboHistory;
    const len = h.length;

    // 1. 3-Way Story Combo: Right -> Left -> Tower
    // In Ball 3 (Act III: The Return), this fires the triumphant THE RETURN Story Combo!
    if (len >= 3 && h[len - 3] === 'right' && h[len - 2] === 'left' && h[len - 1] === 'tower') {
      this.rampComboHistory = [];
      this.state.ball3ThirdReignComboTimer = 0;
      this.state.rampCombosHit += 1;
      if (!this.state.towerUnlocked) {
        this.awardNextUncollectedDraculaLetter();
      }
      if (!this.state.mode3PamphletComplete) {
        this.state.mode3NurembergRamps += 1;
        if (this.state.mode3NurembergRamps >= NUREMBERG_RAMPS_REQUIRED) {
          this.state.mode3PamphletComplete = true;
          if (this.activeStoryFeature === 'pamphlet_myth') {
            this.activeStoryFeature = null;
          }
          this.checkAllModesComplete();
        }
      }

      if (this.state.ballNumber === 3) {
        this.state.ball3StoryCombosHit += 1;
        this.state.lastRampCombo = 'THE RETURN';
        this.state.multiplier = Math.min(6, this.state.multiplier + 1);
        this.state.bonusMultiplier = Math.min(8, this.state.bonusMultiplier + 1);
        this.addScore(60000, 50);
        this.callbacks.onSfx('war_drums_chains', 0.02, 0.85);
        this.callbacks.onSfx('skillshot', 0.02, 1.0);
        this.callbacks.onSfx('word_bonus', 0.02, 1.0);
        this.callbacks.onLightning(1.38, 'multiball');
        this.callbacks.onShake?.(0.22);
        this.callbacks.onHaptic?.('jackpot');
        this.callbacks.onVoice('third_reign_combo');
        this.callbacks.onSpecialBanner?.(
          'THE RETURN COMBO',
          `1476 TRIUMPH! +60,000 • +500 STORY • ${this.state.multiplier}X MULT`,
          'story'
        );
        this.callbacks.onWordBonus(
          '3-WAY STORY COMBO: THE RETURN! (R → L → TOWER) +60,000 • +1X MULT!'
        );
        this.callbacks.onCallout(
          `THE RETURN COMBO! +60,000 • ${this.state.multiplier}X MULT!`
        );
        return true;
      }

      this.state.lastRampCombo = 'THE EXILE ESCAPE';
      this.addScore(35000, 35);
      this.callbacks.onSfx('skillshot', 0.02, 0.95);
      this.callbacks.onSfx('word_bonus', 0.02, 1.0);
      this.callbacks.onLightning(1.2, 'tower');
      this.callbacks.onShake?.(0.16);
      this.callbacks.onVoice('vlad_pamphlet');
      this.callbacks.onWordBonus(
        '3-WAY COMBO: THE EXILE ESCAPE! (R → L → TOWER) +35,000 • +350 STORY!'
      );
      this.callbacks.onCallout(
        'THE EXILE ESCAPE COMBO! +35,000 & TOWER PROGRESS!'
      );
      return true;
    }

    // 2. 2-Way Story Combo: Left -> Right (SIGHISOARA COURIER; activates Nuremberg Press Frenzy in Ball 2!)
    if (len >= 2 && h[len - 2] === 'left' && h[len - 1] === 'right') {
      this.state.rampCombosHit += 1;
      this.state.lastRampCombo = 'SIGHISOARA COURIER';
      this.addScore(15000, 22);
      if (!this.state.mode1ForgedLetterComplete) {
        this.state.mode1ForgedLetterSpins += 2;
        if (this.state.mode1ForgedLetterSpins >= FORGED_LETTER_SPINS_REQUIRED) {
          this.state.mode1ForgedLetterComplete = true;
          if (this.activeStoryFeature === 'forged_letter') {
            this.activeStoryFeature = null;
          }
          this.addScore(15000, 15);
          this.checkAllModesComplete();
        }
      }
      this.callbacks.onSfx('word_bonus', 0.03, 0.95);
      this.callbacks.onShake?.(0.10);
      if (this.state.ballNumber === 2 && !this.state.nurembergFrenzyActive) {
        this.callbacks.onWordBonus(
          'COMBO: SIGHISOARA COURIER! +15,000 • NUREMBERG PRESS FRENZY LIT!'
        );
        this.startNurembergPressFrenzy();
      } else {
        this.callbacks.onVoice('merchant_saxon');
        this.callbacks.onWordBonus(
          'COMBO: SIGHISOARA COURIER! (LEFT → RIGHT) +15,000 • +220 STORY!'
        );
        this.callbacks.onCallout(
          'SIGHISOARA COURIER COMBO! THE FORGED LETTER ADVANCES (+15,000)!'
        );
      }
      return true;
    }

    // 3. 2-Way Story Combo: Tower -> Left (PAMPHLET BREAKER; also ignites 1476 Wallachian Campaign in Ball 3!)
    if (len >= 2 && h[len - 2] === 'tower' && h[len - 1] === 'left') {
      this.state.rampCombosHit += 1;
      this.state.lastRampCombo = 'PAMPHLET BREAKER';
      this.addScore(18000, 20);
      if (!this.state.mode3PamphletComplete) {
        this.state.mode3NurembergRamps += 1;
        if (this.state.mode3NurembergRamps >= NUREMBERG_RAMPS_REQUIRED) {
          this.state.mode3PamphletComplete = true;
          if (this.activeStoryFeature === 'pamphlet_myth') {
            this.activeStoryFeature = null;
          }
          this.checkAllModesComplete();
        }
      }
      this.callbacks.onSfx('word_bonus', 0.03, 0.95);
      this.callbacks.onShake?.(0.10);
      if (this.state.ballNumber === 3 && !this.state.wallachianCampaignActive) {
        this.callbacks.onWordBonus(
          'COMBO: PAMPHLET BREAKER! +18,000 • 1476 CAMPAIGN BEGINS!'
        );
        this.startWallachianCampaign();
      } else {
        this.callbacks.onVoice('historian_factcheck');
        this.callbacks.onWordBonus(
          'COMBO: PAMPHLET BREAKER! (TOWER → LEFT) +18,000 • +200 STORY!'
        );
        this.callbacks.onCallout(
          'PAMPHLET BREAKER COMBO! TRUTH SHATTERS THE PRESS (+18,000)!'
        );
      }
      return true;
    }

    // 4. Ball 3 Tower + Ramp sequence (Tower -> Right, Left -> Tower, Right -> Tower) ignites 1476 Wallachian Campaign
    if (
      this.state.ballNumber === 3 &&
      !this.state.wallachianCampaignActive &&
      len >= 2 &&
      ((h[len - 2] === 'tower' && h[len - 1] === 'right') ||
        (h[len - 2] === 'left' && h[len - 1] === 'tower') ||
        (h[len - 2] === 'right' && h[len - 1] === 'tower'))
    ) {
      this.startWallachianCampaign();
      return true;
    }

    return false;
  }

  private startNightOfTheLivingMultiball(): void {
    this.state.multiballActive = true;
    this.state.multiballJackpotLit = true;
    this.state.nightOfTheLivingActive = true;
    this.state.nightOfTheLivingCount += 1;
    if (this.state.ballNumber >= 3) {
      this.state.ball3MultiballSeen = true;
    }
    // No automatic ball-save grace timer during Multiball
    this.state.ballSaveTimer = 0;
    this.syncPlayfieldGravity();
    this.table.setMultiballVisual(true);
    this.table.triggerNightOfTheLivingPulse();
    this.callbacks.onStoryBeat?.('multiball');
    this.callbacks.onLightning(1.45, 'multiball');
    this.scheduleStormFlash(0.85, 1.18, 'multiball');
    this.callbacks.onSfx('war_drums_chains', 0.03, 0.95);
    this.callbacks.onHaptic?.('multiball');
    this.stormTimer = 2.8;
    this.multiballChaosTimer = 18.0;
    this.callbacks.onVoice('villager_return');
    const nextM = (this.getNextJackpotValue() / 1000000).toFixed(0);
    this.callbacks.onSpecialBanner?.(
      '2-BALL MULTIBALL: NIGHT OF THE LIVING',
      `NO BALL SAVE • FAST PLAY • SHOOT GOLD TOWER FOR ${nextM}M JACKPOT!`,
      'eerie'
    );
    this.callbacks.onCallout(
      `2-BALL MULTIBALL STARTED! NO BALL SAVE • SHOOT CLOCK TOWER FOR ${nextM}M JACKPOT!`
    );
    this.addScore(15000, 22);

    const needed = Math.max(0, 2 - this.balls.length);
    for (let i = 0; i < needed; i++) {
      this.spawnBallAt(0.55, 0.25, -4.5, -4.4, 4.2, false);
    }
    this.syncStateSummary();
  }

  private startTowerMultiball(): void {
    this.state.multiballActive = true;
    this.state.multiballJackpotLit = true;
    this.state.towerUnlocked = false;
    this.state.towerUnlockTimer = 0;
    this.state.towerMultiballLocks = 0;
    if (this.state.ballNumber >= 3) {
      this.state.ball3MultiballSeen = true;
    }
    // No automatic ball-save grace timer during Multiball
    this.state.ballSaveTimer = 0;
    this.syncPlayfieldGravity();
    this.table.setTowerUnlockedVisual(false);
    this.table.setMultiballVisual(true);
    this.callbacks.onStoryBeat?.('multiball');
    this.callbacks.onLightning(1.42, 'multiball');
    this.scheduleStormFlash(0.88, 1.22, 'multiball');
    this.stormTimer = 3.2;
    this.callbacks.onSfx('war_drums_chains', 0.0, 1.0);
    this.callbacks.onHaptic?.('multiball');
    this.callbacks.onVoiceSequence(['stephen_multiball', 'vlad_return', 'villager_return'], true);
    this.multiballChaosTimer = 24.0;
    const nextM = (this.getNextJackpotValue() / 1000000).toFixed(0);
    this.callbacks.onSpecialBanner?.(
      '3-BALL MULTIBALL: THE DRACUL RETURN',
      `NO BALL SAVE • FAST PLAY • SHOOT GOLD TOWER FOR ${nextM}M JACKPOT!`,
      'multiball'
    );
    this.callbacks.onCallout(
      `3-BALL MULTIBALL STARTED! NO BALL SAVE • SHOOT CLOCK TOWER FOR ${nextM}M JACKPOT!`
    );
    this.addScore(10000, 25);

    const needed = Math.max(0, 3 - this.balls.length);
    for (let i = 0; i < needed; i++) {
      const side = i === 0 ? -1 : 1;
      this.spawnBallAt(-0.4 + side * 0.95, 0.25, -4.4, side * 5.6, 4.4, false);
    }
    this.syncStateSummary();
  }

  private enterCave(ball: BallEntity, caveId: CaveId): void {
    ball.lockedCave = { caveId, timer: 1.85 };
    ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.state.storyHoardTimer = 18.0;
    this.addScore(2500, 25);
    this.callbacks.onStoryBeat?.('hoard');
    this.callbacks.onLightning(0.84, 'story');
    this.callbacks.onSfx('cave');
    this.callbacks.onHaptic?.('bumper');
    this.callbacks.onVoice('vlad_story');
    this.callbacks.onCallout('STORY HOARD MODE! +500 STORY • 2X PTS');
  }

  private triggerWellHit(ball: BallEntity, nx: number, nz: number): void {
    ball.wellCooldown = 0.22;
    ball.body.setLinvel({ x: nx * 12.2, y: 0, z: nz * 12.2 }, true);
    this.table.flashWell();
    this.callbacks.onSfx('bumper');
    this.callbacks.onHaptic?.('bumper');
    this.state.trapsTriggered += 1;
    this.addScore(450, 5);
    this.callbacks.onVoice('townsfolk_witness');
    this.callbacks.onCallout('TOWN SQUARE WELL! +450 • +50 STORY');
  }

  private enterPillory(ball: BallEntity): void {
    ball.lockedPillory = { timer: 0.85 };
    ball.pilloryCooldown = 2.4;
    ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.table.setPilloryActive(true);
    this.state.trapsTriggered += 1;
    this.addScore(800, 8);
    this.callbacks.onSfx('slingshot');
    this.callbacks.onHaptic?.('slingshot');
    this.callbacks.onCallout('PILLORY TRAP! BREAKING FREE! +800');
  }

  private triggerSnareHit(ball: BallEntity): void {
    ball.snareCooldown = 0.85;
    this.snareRearmTimer = 5.5;
    this.table.setSnareArmed(false);
    this.table.triggerSnareSnap();
    this.state.trapsTriggered += 1;
    ball.body.setLinvel({ x: 7.4, y: 0, z: -11.8 }, true);
    this.callbacks.onSfx('slingshot');
    this.callbacks.onHaptic?.('slingshot');
    this.addScore(650, 6);
    this.callbacks.onCallout('IRON SNARE SPRUNG! +650 • +60 STORY');
  }

  private triggerKickbackSave(ball: BallEntity, side: 'left' | 'right' = 'left'): void {
    this.state.kickbackArmed = false;
    this.table.setKickbackArmed(false);
    this.table.triggerKickbackVisual();
    this.state.trapsTriggered += 1;
    ball.laneCooldown = 0.8;
    const kb = side === 'right' ? TABLE_LAYOUT.kickbackTrapRight : TABLE_LAYOUT.kickbackTrap;
    ball.body.setTranslation({ x: kb.x, y: 0.24, z: kb.z - 0.1 }, true);
    ball.body.setLinvel({ x: side === 'right' ? -0.35 : 0.35, y: 0, z: -19.0 }, true);
    this.callbacks.onSfx('plunger');
    this.callbacks.onHaptic?.('plunger');
    this.addScore(500, 6);
    this.callbacks.onCallout('LEFT KICKBACK USED! SPELL DRACULA TO RE-ARM!');
  }

  private triggerSpinnerHit(ball: BallEntity, speed: number): void {
    ball.spinnerCooldown = 0.32;
    this.spinnerVel = Math.min(36.0, this.spinnerVel + Math.max(10.0, speed * 1.45));
    this.state.trapsTriggered += 1;
    this.callbacks.onSfx('target');
    this.callbacks.onHaptic?.('target');
    this.addScore(400, 2);

    this.state.mode1ForgedLetterSpins += 1;
    if (!this.state.mode1ForgedLetterComplete) {
      this.activeStoryFeature = 'forged_letter';
    }
    if (this.state.mode1ForgedLetterSpins === 1) {
      this.callbacks.onStoryBeat?.(
        'mode',
        'THE FORGED LETTER',
        'King Matthias schemes with wax and ink'
      );
      this.callbacks.onLightning(0.92, 'story');
      this.callbacks.onVoiceSequence(['corvinus_forged', 'pope_forged']);
    }
    if (this.state.ballNumber === 2) {
      this.state.ball2EscapeComboTimer = BALL2_ESCAPE_COMBO_WINDOW;
      this.callbacks.onCallout(
        'ROYAL SEAL SPUN! SHOOT CLOCK TOWER IN 7S FOR VISEGRAD ESCAPE ATTEMPT!'
      );
    } else {
      this.callbacks.onCallout('FAKE NEWS, 1462 STYLE! KEEP SPINNING!');
    }
    if (
      this.state.mode1ForgedLetterSpins >= FORGED_LETTER_SPINS_REQUIRED &&
      !this.state.mode1ForgedLetterComplete
    ) {
      this.state.mode1ForgedLetterComplete = true;
      if (this.activeStoryFeature === 'forged_letter') {
        this.activeStoryFeature = null;
      }
      this.addScore(15000, 15);
      this.callbacks.onStoryBeat?.('mode');
      this.callbacks.onLightning(1.0, 'story');
      this.callbacks.onSfx('amulet');
      this.checkAllModesComplete();
    }
  }

  private triggerRightSpinnerHit(ball: BallEntity, speed: number): void {
    ball.rightSpinnerCooldown = 0.32;
    this.rightSpinnerVel = Math.min(38.0, this.rightSpinnerVel + Math.max(11.0, speed * 1.5));
    this.state.trapsTriggered += 1;
    this.callbacks.onSfx('target', 0.08);
    this.callbacks.onHaptic?.('target');
    this.addScore(225, 2);
  }

  private shiftUpperLanes(dir: -1 | 1, inShooter: boolean): void {
    const n = TABLE_LAYOUT.upperRollovers.length;
    if (inShooter && this.state.skillShotActive) {
      this.state.skillShotLane = (this.state.skillShotLane + dir + n) % n;
      this.table.setUpperRolloverState(this.state.upperRollovers, this.state.skillShotLane, true);
      this.callbacks.onSfx('target', 0.04, 0.55);
      return;
    }
    const prev = this.state.upperRollovers;
    const next = [false, false, false];
    for (let i = 0; i < n; i++) {
      next[(i + dir + n) % n] = prev[i];
    }
    this.state.upperRollovers = next;
    this.table.setUpperRolloverState(
      this.state.upperRollovers,
      this.state.skillShotLane,
      this.state.skillShotActive
    );
  }

  private handleUpperRolloverHit(ball: BallEntity, laneIdx: number): void {
    if (this.state.tilted) return;
    ball.upperRolloverCooldown = 0.55;
    this.table.flashSkillShotLane(laneIdx);

    if (
      this.state.skillShotActive &&
      this.state.skillShotTimer > 0 &&
      laneIdx === this.state.skillShotLane
    ) {
      this.state.skillShotActive = false;
      this.state.skillShotTimer = 0;
      this.state.skillShotsHit += 1;
      this.state.score += 100000;
      if (this.state.score > this.state.highScore) {
        this.state.highScore = this.state.score;
      }
      const skillStory = 25 * STORY_POINT_SCALE;
      this.state.storyPoints += skillStory;
      this.state.storyPointsThisBall += skillStory;
      if (!this.state.towerUnlocked) {
        this.awardNextUncollectedDraculaLetter();
      } else {
        this.state.amuletLevel = Math.min(5, this.state.amuletLevel + 1);
        this.state.multiplier = Math.max(this.state.multiplier, this.state.amuletLevel);
        this.table.setAmuletLevel(this.state.amuletLevel);
      }
      this.callbacks.onSfx('skillshot', 0.02, 1.0);
      this.callbacks.onHaptic?.('bumper');
      this.callbacks.onVoiceSequence(['corvinus_skillshot'], true);
      this.callbacks.onCallout('LOCKED IN THE TOWER! 100,000 POINTS!');
    } else {
      this.callbacks.onSfx('target', 0.05);
      this.addScore(400, 2);
    }

    this.state.upperRollovers[laneIdx] = true;
    if (this.state.upperRollovers.every(Boolean)) {
      this.state.upperRollovers = [false, false, false];
      this.state.multiplier = Math.min(6, this.state.multiplier + 1);
      this.state.bonusMultiplier = Math.min(8, this.state.bonusMultiplier + 1);
      this.addScore(2000, 8);
      this.callbacks.onSfx('amulet');
      this.callbacks.onCallout(
        `VISEGRÁD ARCH COMPLETE! ${this.state.multiplier}X PLAY • ${this.state.bonusMultiplier}X BONUS!`
      );
    }

    this.table.setUpperRolloverState(
      this.state.upperRollovers,
      this.state.skillShotLane,
      this.state.skillShotActive
    );
  }

  public step(dt: number): void {
    if (this.state.screen !== 'playing') return;
    this.simTime += dt;

    // End-of-Ball Bonus or Ball 3 Epilogue modal pauses physics cleanly
    if (this.state.epilogueActive) {
      return;
    }
    if (this.state.ballBonusActive) {
      this.state.ballBonusTimer -= dt;
      if (this.state.ballBonusTimer <= 0) {
        this.dismissBallBonus();
      }
      return;
    }

    // Snare trap re-arm timer
    if (this.snareRearmTimer > 0) {
      this.snareRearmTimer = Math.max(0, this.snareRearmTimer - dt);
      if (this.snareRearmTimer <= 0) {
        this.table.setSnareArmed(true);
      }
    }

    // Left Royal Seal Spinner physics & Forged Letter scoring ticks
    if (this.spinnerVel > 0.25) {
      const dAngle = this.spinnerVel * dt;
      this.spinnerAngle += dAngle;
      this.spinnerAccum += dAngle;
      this.spinnerVel = Math.max(0, this.spinnerVel - dt * 11.5);
      this.table.setSpinnerAngle(this.spinnerAngle);
      if (this.spinnerAccum >= Math.PI) {
        this.spinnerAccum -= Math.PI;
        if (!this.state.tilted) {
          this.addScore(250, 1);
          this.callbacks.onSfx('target');
          this.state.mode1ForgedLetterSpins += 1;
          if (!this.state.mode1ForgedLetterComplete) {
            this.activeStoryFeature = 'forged_letter';
          }
          if (
            this.state.mode1ForgedLetterSpins >= FORGED_LETTER_SPINS_REQUIRED &&
            !this.state.mode1ForgedLetterComplete
          ) {
            this.state.mode1ForgedLetterComplete = true;
            if (this.activeStoryFeature === 'forged_letter') {
              this.activeStoryFeature = null;
            }
            this.addScore(15000, 15);
            this.callbacks.onSfx('amulet');
            this.callbacks.onCallout('THE FORGED LETTER EXPOSED! +15,000!');
            this.checkAllModesComplete();
          }
        }
      }
    }

    // Right Gargoyle Spinner physics & scoring ticks
    if (this.rightSpinnerVel > 0.25) {
      const dAngle = this.rightSpinnerVel * dt;
      this.rightSpinnerAngle += dAngle;
      this.rightSpinnerAccum += dAngle;
      this.rightSpinnerVel = Math.max(0, this.rightSpinnerVel - dt * 11.5);
      this.table.setRightSpinnerAngle(this.rightSpinnerAngle);
      if (this.rightSpinnerAccum >= Math.PI) {
        this.rightSpinnerAccum -= Math.PI;
        if (!this.state.tilted) {
          this.addScore(175, 1);
          this.callbacks.onSfx('target', 0.08);
        }
      }
    }

    // Dynamic lightning storm atmosphere (thunder synced inside onLightning!)
    this.stormTimer -= dt;
    if (this.stormTimer <= 0) {
      if (this.state.multiballActive) {
        this.stormTimer = 3.2 + Math.random() * 2.4;
        this.callbacks.onLightning(1.18, 'multiball');
      } else {
        this.stormTimer = 14 + Math.random() * 9;
        this.callbacks.onLightning(0.76, 'ambient');
        this.callbacks.onVoice('townsfolk_witness');
      }
    }
    if (this.delayedStormQueue.length > 0) {
      for (let i = this.delayedStormQueue.length - 1; i >= 0; i--) {
        this.delayedStormQueue[i].timer -= dt;
        if (this.delayedStormQueue[i].timer <= 0) {
          const ev = this.delayedStormQueue[i];
          this.delayedStormQueue.splice(i, 1);
          this.callbacks.onLightning(ev.intensity, ev.style);
        }
      }
    }

    if (this.nearDrainVoiceCooldown > 0) {
      this.nearDrainVoiceCooldown = Math.max(0, this.nearDrainVoiceCooldown - dt);
    }

    // Active Multiball chaos commentary while guards patrol the citadel
    if (this.state.multiballActive && this.balls.length >= 2) {
      this.multiballChaosTimer -= dt;
      if (this.multiballChaosTimer <= 0) {
        this.multiballChaosTimer = 8.5 + Math.random() * 3.5;
        this.triggerMultiballChaosVoice();
      }
    }

    // Bribe the Guard pause countdown
    if (this.state.bribeActive) {
      this.state.bribeTimer -= dt;
      if (this.state.bribeTimer <= 0) {
        this.declineBribe();
      }
      return;
    }

    // Update patrolling Townsfolk Hazards
    let activeCount = 0;
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      const def = TABLE_LAYOUT.townsfolkHazards[i];
      h.hitFlash = Math.max(0, h.hitFlash - dt * 3.0);
      if (h.knockdownTimer > 0) {
        h.knockdownTimer = Math.max(0, h.knockdownTimer - dt);
      } else {
        activeCount++;
        const prevX = h.x;
        const tPatrol = 0.5 + 0.5 * Math.sin(this.simTime * def.speed + def.phase);
        h.x = def.minX + (def.maxX - def.minX) * tPatrol;
        const dx = h.x - prevX;
        if (Math.abs(dx) > 0.0005) {
          h.facingYaw = dx > 0 ? Math.PI * 0.35 : -Math.PI * 0.35;
        }
      }
      this.table.updateTownsfolkVisual(
        i,
        h.x,
        h.z,
        h.facingYaw,
        h.knockdownTimer > 0,
        h.hitFlash,
        this.simTime
      );
    }
    this.state.activeHazards = activeCount;

    // Pause timed multipliers and feature countdowns while waiting in the shooter lane to launch
    const waitingToLaunch = this.balls.length > 0 && this.balls.every((b) => b.inShooter);
    if (!waitingToLaunch) {
      if (this.state.towerUnlocked && !this.state.multiballActive && this.state.towerUnlockTimer > 0) {
        this.state.towerUnlockTimer = Math.max(0, this.state.towerUnlockTimer - dt);
        if (this.state.towerUnlockTimer <= 0) {
          this.state.towerUnlocked = false;
          this.state.towerMultiballLocks = 0;
          // Close the Tower Gate and unlight the last 2 DRACULA letters (L, A)
          for (const idx of [5, 6]) {
            this.state.draculaLetters[idx] = false;
            this.table.setDraculaLetterLit(idx, false);
            const tg = TABLE_LAYOUT.targets.find((t) => t.word === 'DRACULA' && t.wordIndex === idx);
            if (tg) {
              this.targetHitMask[tg.id] = false;
              this.table.setTargetLit(tg.id, false);
            }
          }
          this.state.draculaCollectedCount = this.state.draculaLetters.filter(Boolean).length;
          this.table.setTowerUnlockedVisual(false);
          this.callbacks.onSfx('drain', 0.08, 0.55);
          this.callbacks.onCallout('TOWER GATE CLOSED! RE-SPELL L & A TO UNLOCK!');
        }
      }
      if (!this.state.multiballActive && this.state.moldavianAllianceHits > 0 && this.moldavianDecayTimer > 0) {
        this.moldavianDecayTimer = Math.max(0, this.moldavianDecayTimer - dt);
        if (this.moldavianDecayTimer <= 0) {
          this.state.moldavianAllianceHits = Math.max(0, this.state.moldavianAllianceHits - 1);
          this.table.setMoldavianHits(this.state.moldavianAllianceHits);
          this.moldavianDecayTimer = this.state.moldavianAllianceHits > 0 ? MOLDAVIAN_DECAY_SEC : 0;
        }
      }
      if (!this.state.multiballActive && this.state.rightRampHits > 0 && this.rightRampDecayTimer > 0) {
        this.rightRampDecayTimer = Math.max(0, this.rightRampDecayTimer - dt);
        if (this.rightRampDecayTimer <= 0) {
          this.state.rightRampHits = Math.max(0, this.state.rightRampHits - 1);
          this.rightRampDecayTimer = this.state.rightRampHits > 0 ? NIGHT_LIVING_DECAY_SEC : 0;
        }
      }
      if (this.rampComboTimer > 0) {
        this.rampComboTimer = Math.max(0, this.rampComboTimer - dt);
        if (this.rampComboTimer <= 0) {
          this.rampComboHistory = [];
          this.state.ball3ThirdReignComboTimer = 0;
        } else if (
          this.state.ballNumber === 3 &&
          this.rampComboHistory.length >= 2 &&
          this.rampComboHistory[this.rampComboHistory.length - 2] === 'right' &&
          this.rampComboHistory[this.rampComboHistory.length - 1] === 'left'
        ) {
          this.state.ball3ThirdReignComboTimer = this.rampComboTimer;
        } else {
          this.state.ball3ThirdReignComboTimer = 0;
        }
      } else if (this.state.ball3ThirdReignComboTimer > 0) {
        this.state.ball3ThirdReignComboTimer = 0;
      }

      if (this.state.ball2EscapeComboTimer > 0) {
        this.state.ball2EscapeComboTimer = Math.max(0, this.state.ball2EscapeComboTimer - dt);
      }

      if (this.state.nurembergFrenzyActive && this.state.nurembergFrenzyTimer > 0) {
        this.state.nurembergFrenzyTimer = Math.max(0, this.state.nurembergFrenzyTimer - dt);
        if (this.state.nurembergFrenzyTimer <= 0) {
          this.state.nurembergFrenzyActive = false;
          this.table.setNurembergFrenzyVisual(false);
          this.callbacks.onSfx('press_slam', 0.04, 0.72);
          this.callbacks.onCallout(
            `NUREMBERG PRESS FRENZY ENDED! ${this.state.nurembergFrenzyHits} HITS • +${this.state.nurembergFrenzyTotal.toLocaleString()}`
          );
        }
      }

      if (this.state.wallachianCampaignActive && this.state.wallachianCampaignTimer > 0) {
        this.state.wallachianCampaignTimer = Math.max(0, this.state.wallachianCampaignTimer - dt);
        if (this.state.wallachianCampaignTimer <= 0) {
          this.state.wallachianCampaignActive = false;
          this.table.setWallachianCampaignVisual(false);
          this.callbacks.onSfx('war_drums_chains', 0.04, 0.65);
          this.callbacks.onCallout(
            `1476 WALLACHIAN CAMPAIGN ENDED! ${this.state.wallachianCampaignHits} STRIKES • +${this.state.wallachianCampaignTotal.toLocaleString()}`
          );
        }
      }

      if (this.state.romaniMusicTimer > 0) {
        this.state.romaniMusicTimer = Math.max(0, this.state.romaniMusicTimer - dt);
        if (this.state.romaniMusicTimer <= 0) {
          this.state.romaniMusicActive = false;
          this.table.setRomaniMusicVisual(false);
        }
      }
      if (this.state.ballSaveTimer > 0) {
        this.state.ballSaveTimer = Math.max(0, this.state.ballSaveTimer - dt);
      }
      if (this.state.skillShotActive && this.state.skillShotTimer > 0) {
        this.state.skillShotTimer = Math.max(0, this.state.skillShotTimer - dt);
        if (this.state.skillShotTimer <= 0) {
          this.state.skillShotActive = false;
          this.table.setUpperRolloverState(this.state.upperRollovers, this.state.skillShotLane, false);
        }
      }
      if (this.state.storyHoardTimer > 0) {
        this.state.storyHoardTimer = Math.max(0, this.state.storyHoardTimer - dt);
      }
      if (this.state.wordBonusDoubleTimer > 0) {
        this.state.wordBonusDoubleTimer = Math.max(0, this.state.wordBonusDoubleTimer - dt);
      }
      if (this.state.wizardModeActive && this.state.wizardModeTimer > 0) {
        this.state.wizardModeTimer = Math.max(0, this.state.wizardModeTimer - dt);
        if (this.state.wizardModeTimer <= 0) {
          this.state.wizardModeActive = false;
          this.table.setWhitbyAbbeyState(false, false);
        }
      }
    }
    if (this.tiltDecayTimer > 0) {
      this.tiltDecayTimer -= dt;
      if (this.tiltDecayTimer <= 0 && !this.state.tilted) {
        this.state.tiltWarnings = Math.max(0, this.state.tiltWarnings - 1);
      }
    }

    const hasShooterBall = this.balls.some((b) => b.inShooter);
    this.state.inShooterLane = hasShooterBall;
    if (hasShooterBall && this.plungerHeld) {
      this.state.plungerCharge = Math.min(1, this.state.plungerCharge + dt * 0.72);
    }

    const leftActive = this.leftPressed && !this.state.tilted;
    const rightActive = this.rightPressed && !this.state.tilted;

    if (leftActive && !this.prevLeftPressed) {
      this.callbacks.onSfx('flipper');
      this.callbacks.onHaptic?.('flipper');
      this.shiftUpperLanes(-1, hasShooterBall);
    }
    if (rightActive && !this.prevRightPressed) {
      this.callbacks.onSfx('flipper');
      this.callbacks.onHaptic?.('flipper');
      this.shiftUpperLanes(1, hasShooterBall);
    }
    this.prevLeftPressed = leftActive;
    this.prevRightPressed = rightActive;

    const substeps = 3;
    const subDt = dt / substeps;
    const flipSpeedUp = 34.0;
    const flipSpeedDown = 19.0;

    for (let s = 0; s < substeps; s++) {
      const prevL = this.leftFlipperAngle;
      const prevR = this.rightFlipperAngle;
      const prevU = this.upperFlipperAngle;

      const targetL = leftActive ? TABLE_LAYOUT.leftFlipperActive : TABLE_LAYOUT.leftFlipperRest;
      const targetR = rightActive ? TABLE_LAYOUT.rightFlipperActive : TABLE_LAYOUT.rightFlipperRest;
      const targetU = rightActive ? TABLE_LAYOUT.upperFlipperActive : TABLE_LAYOUT.upperFlipperRest;

      this.leftFlipperAngle = moveToward(
        this.leftFlipperAngle,
        targetL,
        (leftActive ? flipSpeedUp : flipSpeedDown) * subDt
      );
      this.rightFlipperAngle = moveToward(
        this.rightFlipperAngle,
        targetR,
        (rightActive ? flipSpeedUp : flipSpeedDown) * subDt
      );
      this.upperFlipperAngle = moveToward(
        this.upperFlipperAngle,
        targetU,
        (rightActive ? flipSpeedUp : flipSpeedDown) * subDt
      );

      this.leftFlipperAngularVel = (this.leftFlipperAngle - prevL) / subDt;
      this.rightFlipperAngularVel = (this.rightFlipperAngle - prevR) / subDt;
      this.upperFlipperAngularVel = (this.upperFlipperAngle - prevU) / subDt;

      const qL = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        -this.leftFlipperAngle
      );
      const qR = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        -this.rightFlipperAngle
      );
      const qU = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        -this.upperFlipperAngle
      );

      this.leftFlipperBody.setNextKinematicRotation({ x: qL.x, y: qL.y, z: qL.z, w: qL.w });
      this.rightFlipperBody.setNextKinematicRotation({ x: qR.x, y: qR.y, z: qR.z, w: qR.w });
      this.upperFlipperBody.setNextKinematicRotation({ x: qU.x, y: qU.y, z: qU.z, w: qU.w });

      this.world.timestep = subDt;
      this.world.step();

      for (const ball of this.balls) {
        if (
          ball.inShooter ||
          ball.onRamp ||
          ball.lockedCave ||
          ball.lockedPillory ||
          ball.lockedWhitby ||
          ball.lockedBallista ||
          ball.ravenCarried
        ) continue;
        ball.flipperKickCooldown = Math.max(0, ball.flipperKickCooldown - subDt);
        const t = ball.body.translation();
        const v = ball.body.linvel();

        if (!ball.hasExitedShooter) {
          if (t.x > TABLE_LAYOUT.dividerX - 0.1 && t.z < TABLE_LAYOUT.shooterGateZ + 0.35 && t.z > TABLE_LAYOUT.shooterGateZ - 0.55 && v.z < -0.5) {
            this.table.triggerShooterGateOpen();
          }
          if (t.x < TABLE_LAYOUT.dividerX - 0.14 || (t.z < TABLE_LAYOUT.shooterGateZ - 0.95 && v.x < -0.35)) {
            ball.hasExitedShooter = true;
          } else if (t.x > TABLE_LAYOUT.dividerX && t.z > 6.6 && v.z > 0.1) {
            ball.inShooter = true;
            ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
            continue;
          }
        } else {
          if (t.z < TABLE_LAYOUT.shooterGateZ + 0.15 && t.z > -8.95 && t.x > TABLE_LAYOUT.dividerX - 0.22) {
            ball.body.setTranslation({ x: TABLE_LAYOUT.dividerX - 0.24, y: t.y, z: t.z }, true);
            if (v.x > -1.5) {
              ball.body.setLinvel({ x: -Math.max(4.2, Math.abs(v.x) * 0.72), y: 0, z: v.z * 0.85 }, true);
              this.callbacks.onSfx('target', 0.08, 0.35);
            }
          }
          if (t.x > TABLE_LAYOUT.dividerX - 0.15 && t.z > TABLE_LAYOUT.shooterGateZ - 0.28 && t.z < TABLE_LAYOUT.shooterGateZ + 1.2) {
            ball.body.setTranslation({ x: TABLE_LAYOUT.dividerX - 0.28, y: t.y, z: TABLE_LAYOUT.shooterGateZ - 0.32 }, true);
            ball.body.setLinvel({ x: -Math.max(5.2, Math.abs(v.x)), y: 0, z: -Math.max(3.2, Math.abs(v.z) * 0.65) }, true);
            this.callbacks.onSfx('target', 0.08, 0.35);
          }
        }

        if (ball.flipperKickCooldown <= 0) {
          if (
            this.applyFlipperKick(ball, t, 'left') ||
            this.applyFlipperKick(ball, t, 'right') ||
            this.applyFlipperKick(ball, t, 'upper')
          ) {
            ball.flipperKickCooldown = 0.075;
            this.callbacks.onHaptic?.('flipper');
            continue;
          }
        }
        if (leftActive && Math.abs(this.leftFlipperAngularVel) < 0.5) {
          this.applyCradleDamping(ball, t, 'left', subDt);
        }
        if (rightActive && Math.abs(this.rightFlipperAngularVel) < 0.5) {
          this.applyCradleDamping(ball, t, 'right', subDt);
        }
      }
    }

    const toRemove: BallEntity[] = [];

    for (const ball of this.balls) {
      ball.bumperCooldown = Math.max(0, ball.bumperCooldown - dt);
      ball.targetCooldown = Math.max(0, ball.targetCooldown - dt);
      ball.amuletCooldown = Math.max(0, ball.amuletCooldown - dt);
      ball.slingCooldown = Math.max(0, ball.slingCooldown - dt);
      ball.rampCooldown = Math.max(0, ball.rampCooldown - dt);
      ball.laneCooldown = Math.max(0, ball.laneCooldown - dt);
      ball.upperRolloverCooldown = Math.max(0, ball.upperRolloverCooldown - dt);
      ball.hazardCooldown = Math.max(0, ball.hazardCooldown - dt);
      ball.wellCooldown = Math.max(0, ball.wellCooldown - dt);
      ball.pilloryCooldown = Math.max(0, ball.pilloryCooldown - dt);
      ball.snareCooldown = Math.max(0, ball.snareCooldown - dt);
      ball.spinnerCooldown = Math.max(0, ball.spinnerCooldown - dt);
      ball.rightSpinnerCooldown = Math.max(0, ball.rightSpinnerCooldown - dt);
      ball.moldavianCooldown = Math.max(0, ball.moldavianCooldown - dt);
      ball.silverStakeCooldown = Math.max(0, ball.silverStakeCooldown - dt);
      ball.whitbyCooldown = Math.max(0, ball.whitbyCooldown - dt);
      ball.ballistaCooldown = Math.max(0, ball.ballistaCooldown - dt);

      // 1. Raven carry state with wing-flap & drop SFX
      if (ball.ravenCarried) {
        ball.ravenCarried.timer += dt;
        const u = Math.min(1, ball.ravenCarried.timer / 0.85);
        if (!ball.ravenCarried.wingsPlayed && u >= 0.22) {
          ball.ravenCarried.wingsPlayed = true;
          this.callbacks.onSfx('raven_wings', 0.05, 0.95);
        }
        const pos = new THREE.Vector3().lerpVectors(
          ball.ravenCarried.start,
          ball.ravenCarried.drop,
          u
        );
        pos.y += Math.sin(u * Math.PI) * 1.4;
        ball.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
        ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        ball.mesh.position.copy(pos);
        if (u >= 1) {
          ball.ravenCarried = null;
          this.callbacks.onSfx('raven_drop', 0.04, 0.92);
          ball.body.setLinvel({ x: (Math.random() - 0.5) * 2.5, y: -1.0, z: 2.0 }, true);
        }
        continue;
      }

      // 2. Cave lock state (Story Hoard)
      if (ball.lockedCave) {
        ball.lockedCave.timer -= dt;
        const cave = TABLE_LAYOUT.caves.find((c) => c.id === ball.lockedCave!.caveId)!;
        ball.body.setTranslation({ x: cave.x, y: 0.22, z: cave.z }, true);
        ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        ball.mesh.position.set(cave.x, 0.22, cave.z);
        if (ball.lockedCave.timer <= 0) {
          ball.lockedCave = null;
          ball.body.setTranslation(
            { x: cave.x + (cave.id === 'cellar' ? 0.62 : -0.62), y: 0.22, z: cave.z + 0.20 },
            true
          );
          ball.body.setLinvel({ x: cave.kickVx, y: 0, z: cave.kickVz }, true);
          this.callbacks.onSfx('plunger');
        }
        continue;
      }

      // 2b. Medieval Pillory Trap capture & violent break-free kick
      if (ball.lockedPillory) {
        ball.lockedPillory.timer -= dt;
        const p = TABLE_LAYOUT.pilloryTrap;
        ball.body.setTranslation({ x: p.x, y: 0.22, z: p.z }, true);
        ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        ball.mesh.position.set(p.x, 0.22, p.z);
        if (ball.lockedPillory.timer <= 0) {
          ball.lockedPillory = null;
          this.table.setPilloryActive(false);
          ball.body.setTranslation({ x: p.x - 0.48, y: 0.22, z: p.z - 0.35 }, true);
          ball.body.setLinvel({ x: p.kickVx, y: 0, z: p.kickVz }, true);
          this.callbacks.onSfx('plunger');
        }
        continue;
      }

      // 2c. Center Whitby Abbey Scoop hold & kickout (Wizard Mode)
      if (ball.lockedWhitby) {
        ball.lockedWhitby.timer -= dt;
        const wa = TABLE_LAYOUT.whitbyScoop;
        ball.body.setTranslation({ x: wa.x, y: 0.22, z: wa.z }, true);
        ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        ball.mesh.position.set(wa.x, 0.22, wa.z);
        if (ball.lockedWhitby.timer <= 0) {
          ball.lockedWhitby = null;
          ball.body.setTranslation({ x: wa.x, y: 0.22, z: wa.z - 0.45 }, true);
          ball.body.setLinvel({ x: (Math.random() - 0.5) * 3.8, y: 0, z: -13.5 }, true);
          this.callbacks.onSfx('plunger');
        }
        continue;
      }

      // 2d. Aimable Side Tower Guard Ballista capture & aiming
      if (ball.lockedBallista) {
        const gb = TABLE_LAYOUT.guardBallista;
        const lb = ball.lockedBallista;
        lb.timer -= dt;

        const manualSteer = (leftActive ? 1 : 0) - (rightActive ? 1 : 0);
        if (manualSteer !== 0) {
          lb.aimAngle = Math.max(
            gb.minAngle,
            Math.min(gb.maxAngle, lb.aimAngle + manualSteer * 1.85 * dt)
          );
          lb.manualCooldown = 0.65;
          lb.sweepPhase = Math.asin(Math.max(-1, Math.min(1, lb.aimAngle / gb.maxAngle)));
        } else if (lb.manualCooldown > 0) {
          lb.manualCooldown = Math.max(0, lb.manualCooldown - dt);
        } else {
          lb.sweepPhase += dt * 1.75;
          lb.aimAngle = Math.sin(lb.sweepPhase) * gb.maxAngle;
        }

        const dirX = -Math.cos(lb.aimAngle);
        const dirZ = Math.sin(lb.aimAngle);
        const seatX = gb.mountX + dirX * 0.42;
        const seatZ = gb.z + dirZ * 0.42;
        ball.body.setTranslation({ x: seatX, y: 0.48, z: seatZ }, true);
        ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        ball.mesh.position.set(seatX, 0.48, seatZ);

        this.state.ballistaLoaded = true;
        this.state.ballistaAimAngle = Number(lb.aimAngle.toFixed(3));
        this.table.setBallistaState(true, lb.aimAngle, lb.timer / 8.5);

        if (lb.timer <= 0) {
          this.fireBallista(lb.aimAngle);
        }
        continue;
      }

      // 3. Elevated 3D Ramp spline physics (momentum climb, crest completion, or weak-shot rollback!)
      if (ball.onRamp) {
        const r = ball.onRamp;
        const ramp = r.ramp;
        const clampedU = Math.max(0, Math.min(1, r.u));
        const tangent = ramp.curve.getTangentAt(clampedU);

        if (!r.crested) {
          // Uphill gravity pulls ball back down the incline until it clears apexU
          const slopeFactor = Math.max(0.02, tangent.y) + 0.10;
          const mbClimbMult = this.state.multiballActive && ramp.id === 'tower' ? 1.14 : 1.0;
          r.speed -= ramp.climbGravity * mbClimbMult * slopeFactor * dt;
          r.u += (r.speed / ramp.curveLength) * dt;
          if (r.u > r.maxU) r.maxU = r.u;

          if (r.speed < 0 && !r.stalled) {
            r.stalled = true;
          }

          if (r.u >= ramp.apexU) {
            // Cleared the crest! Commit to downhill habitrail and award ramp completion
            r.crested = true;
            r.speed = Math.max(r.speed, 6.2);
            this.completeRamp(ball, ramp);
          } else if (r.u <= 0 && r.speed < 0) {
            // Lost momentum partway up and rolled back down onto the playfield
            const entryTan = ramp.curve.getTangentAt(0.02);
            const tanLen = Math.hypot(entryTan.x, entryTan.z) || 1;
            const tx = entryTan.x / tanLen;
            const tz = entryTan.z / tanLen;
            const backSpeed = Math.max(4.0, Math.min(10.5, Math.abs(r.speed) * 0.85));
            const climbedNoticeably = r.maxU > 0.08;
            ball.onRamp = null;
            ball.rampCooldown = 0.45;
            ball.body.setTranslation(
              { x: ramp.entryX - tx * 0.18, y: 0.22, z: ramp.entryZ - tz * 0.18 },
              true
            );
            ball.body.setLinvel({ x: -tx * backSpeed, y: 0, z: -tz * backSpeed }, true);
            ball.mesh.visible = true;
            ball.mesh.position.set(ramp.entryX - tx * 0.18, 0.22, ramp.entryZ - tz * 0.18);
            this.callbacks.onSfx('target', 0.14, 0.38);
            if (climbedNoticeably) {
              this.callbacks.onCallout('NOT ENOUGH SPEED! BALL ROLLED BACK!');
            }
            continue;
          }
        } else {
          // Crested! Ride downhill along the elevated wireform into the inlane
          const downhillAccel = Math.max(0, -tangent.y) * 14.0 + 3.8;
          r.speed = Math.min(17.8, Math.max(8.2, r.speed + downhillAccel * dt));
          r.u += (r.speed / ramp.curveLength) * dt;
        }

        const renderU = Math.max(0, Math.min(1, r.u));
        const pos = ramp.curve.getPointAt(renderU);
        const rideY = pos.y + 0.08;
        ball.body.setTranslation({ x: pos.x, y: rideY, z: pos.z }, true);
        ball.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        ball.mesh.visible = true;
        ball.mesh.position.set(pos.x, rideY, pos.z);
        if (r.crested && r.u >= 1) {
          const { exitVx, exitVz } = ramp;
          ball.onRamp = null;
          ball.rampCooldown = 0.65;
          ball.body.setTranslation({ x: pos.x, y: 0.24, z: pos.z }, true);
          ball.body.setLinvel({ x: exitVx, y: 0, z: exitVz }, true);
        }
        continue;
      }

      // Free rolling physics
      const t = ball.body.translation();
      const v = ball.body.linvel();

      if (ball.inShooter) {
        if (t.z < 5.5) {
          ball.inShooter = false;
        } else {
          ball.body.setTranslation(
            {
              x: TABLE_LAYOUT.shooterBallSpawn.x,
              y: TABLE_LAYOUT.shooterBallSpawn.y,
              z: Math.min(TABLE_LAYOUT.shooterBallSpawn.z + this.state.plungerCharge * 0.4, t.z),
            },
            true
          );
        }
      }

      const speed = Math.hypot(v.x, v.z);
      if (speed > 28.5) {
        const s = 28.5 / speed;
        ball.body.setLinvel({ x: v.x * s, y: Math.min(v.y, 1.2), z: v.z * s }, true);
      }

      if (!this.state.tilted) {
      // Brașov Market Pop Bumpers proximity kick
      if (ball.bumperCooldown <= 0) {
        for (const b of TABLE_LAYOUT.bumpers) {
          const dx = t.x - b.x;
          const dz = t.z - b.z;
          const dist = Math.hypot(dx, dz);
          if (dist < b.radius + TABLE_LAYOUT.ballRadius + 0.12) {
            const nx = dist > 0.001 ? dx / dist : 0;
            const nz = dist > 0.001 ? dz / dist : 1;
            this.handleBrasovBumperHit(ball, b.id, nx, nz);
            break;
          }
        }
      }

      // Aimable Side Tower Guard Ballista capture sensor
      if (
        !ball.inShooter &&
        ball.ballistaCooldown <= 0 &&
        !this.state.ballistaLoaded
      ) {
        const gb = TABLE_LAYOUT.guardBallista;
        const dist = Math.hypot(t.x - gb.x, t.z - gb.z);
        if (dist < gb.captureRadius) {
          this.enterBallista(ball);
          continue;
        }
      }

      // Multiball: Moldavian Alliance 3-hit target sensor
      if (!ball.inShooter && ball.moldavianCooldown <= 0) {
        const ma = TABLE_LAYOUT.moldavianTarget;
        const dist = Math.hypot(t.x - ma.x, t.z - ma.z);
        if (dist < ma.radius + TABLE_LAYOUT.ballRadius) {
          ball.moldavianCooldown = 0.45;
          this.handleMoldavianAllianceHit();
        }
      }

      // Townsfolk Defense: Silver Stake Relic Pedestal sensor
      if (!ball.inShooter && ball.silverStakeCooldown <= 0) {
        const ss = TABLE_LAYOUT.silverStake;
        const dist = Math.hypot(t.x - ss.x, t.z - ss.z);
        if (dist < ss.radius + TABLE_LAYOUT.ballRadius) {
          ball.silverStakeCooldown = 0.65;
          this.handleSilverStakeHit();
        }
      }

      // Bram Stoker's Library: Center Whitby Abbey Scoop
      if (
        !ball.inShooter &&
        ball.whitbyCooldown <= 0 &&
        (this.state.whitbyAbbeyLit || this.state.wizardModeActive)
      ) {
        const wa = TABLE_LAYOUT.whitbyScoop;
        const dist = Math.hypot(t.x - wa.x, t.z - wa.z);
        if (dist < wa.radius) {
          this.enterWhitbyAbbeyScoop(ball);
          continue;
        }
      }

      // Town Square Stone Wishing Well bumper kick
      if (!ball.inShooter && ball.wellCooldown <= 0) {
        const w = TABLE_LAYOUT.townWell;
        const dx = t.x - w.x;
        const dz = t.z - w.z;
        const dist = Math.hypot(dx, dz);
        if (dist < w.radius + TABLE_LAYOUT.ballRadius + 0.06) {
          const nx = dist > 0.001 ? dx / dist : 1;
          const nz = dist > 0.001 ? dz / dist : -0.5;
          this.triggerWellHit(ball, nx, nz);
        }
      }

      // Medieval Pillory / Stocks Trap capture sensor
      if (!ball.inShooter && ball.pilloryCooldown <= 0) {
        const p = TABLE_LAYOUT.pilloryTrap;
        const dist = Math.hypot(t.x - p.x, t.z - p.z);
        if (dist < p.radius) {
          this.enterPillory(ball);
          continue;
        }
      }

      // Iron Jaw Snare Trap sensor
      if (!ball.inShooter && this.snareRearmTimer <= 0 && ball.snareCooldown <= 0) {
        const sn = TABLE_LAYOUT.snareTrap;
        const dist = Math.hypot(t.x - sn.x, t.z - sn.z);
        if (dist < sn.radius) {
          this.triggerSnareHit(ball);
        }
      }

      // Left Outlane Kickback (single-use until re-armed by spelling full DRACULA; right outlane has NO kickback)
      if (!ball.inShooter && this.state.kickbackArmed && v.z > 0.4) {
        const kbL = TABLE_LAYOUT.kickbackTrap;
        if (Math.abs(t.x - kbL.x) < 0.34 && Math.abs(t.z - kbL.z) < 0.42) {
          this.triggerKickbackSave(ball, 'left');
          continue;
        }
      }

      // Wrought-Iron Tavern Sign Spinner Gate (Left)
      if (!ball.inShooter && ball.spinnerCooldown <= 0) {
        const sp = TABLE_LAYOUT.spinnerGate;
        if (Math.abs(t.x - sp.x) < sp.width * 0.55 && Math.abs(t.z - sp.z) < 0.24 && speed > 2.2) {
          this.triggerSpinnerHit(ball, speed);
        }
      }

      // Wrought-Iron Gargoyle Spinner Gate (Right)
      if (!ball.inShooter && ball.rightSpinnerCooldown <= 0) {
        const rsp = TABLE_LAYOUT.rightSpinnerGate;
        if (Math.abs(t.x - rsp.x) < rsp.width * 0.55 && Math.abs(t.z - rsp.z) < 0.24 && speed > 2.2) {
          this.triggerRightSpinnerHit(ball, speed);
        }
      }

      // 3 Upper Arch Skill Shot & Bonus-X Rollover Lanes
      if (!ball.inShooter && ball.upperRolloverCooldown <= 0) {
        for (const ur of TABLE_LAYOUT.upperRollovers) {
          const dist = Math.hypot(t.x - ur.x, t.z - ur.z);
          if (dist < 0.68) {
            this.handleUpperRolloverHit(ball, ur.id);
            break;
          }
        }
      }

      // Slingshots kick with visual flash & haptic (punchier during Multiball for higher drain pressure)
      if (ball.slingCooldown <= 0) {
        const slingKick = this.state.multiballActive ? 13.2 : 11.4;
        for (const s of TABLE_LAYOUT.slingshots) {
          const dist = pointToSegDist(t.x, t.z, s.ax, s.az, s.bx, s.bz);
          if (dist < TABLE_LAYOUT.ballRadius + 0.12) {
            ball.body.setLinvel({ x: s.nx * slingKick, y: 0, z: s.nz * slingKick }, true);
            ball.slingCooldown = 0.22;
            this.table.flashSlingshot(s.side);
            this.callbacks.onSfx('slingshot');
            this.callbacks.onHaptic?.('slingshot');
            this.callbacks.onShake?.(0.04);
            this.addScore(250, 1);
            break;
          }
        }
      }

      // Active Townsfolk Hazards collision
      if (!ball.inShooter && ball.hazardCooldown <= 0) {
        for (const h of this.hazards) {
          if (h.knockdownTimer > 0) continue;
          const def = TABLE_LAYOUT.townsfolkHazards[h.id];
          const dx = t.x - h.x;
          const dz = t.z - h.z;
          const dist = Math.hypot(dx, dz);
          if (dist < def.radius + TABLE_LAYOUT.ballRadius) {
            const nx = dist > 0.001 ? dx / dist : (Math.random() > 0.5 ? 1 : -1);
            const safeSideX = Math.abs(nx) < 0.35 ? (t.x < -0.4 ? -0.7 : 0.7) : nx;
            const deflectVx = safeSideX * 9.5;
            const deflectVz = dz < 0 ? -8.2 : -3.6;
            ball.body.setLinvel({ x: deflectVx, y: 0, z: deflectVz }, true);
            ball.hazardCooldown = 0.28;
            this.handleTownsfolkHit(h);
            break;
          }
        }
      }

      // 4 Bottom Lane Rollover Sensors
      if (!ball.inShooter && ball.laneCooldown <= 0) {
        for (const lane of TABLE_LAYOUT.bottomLanes) {
          if (Math.abs(t.x - lane.x) < 0.34 && Math.abs(t.z - lane.z) < 0.44) {
            ball.laneCooldown = 0.75;
            this.table.flashLaneRollover(lane.id);
            if (lane.isOutlane) {
              this.callbacks.onSfx('target');
              this.addScore(150, 1);
              this.triggerNearDrainVoice();
              this.callbacks.onCallout('OUTLANE DANGER!');
            } else {
              this.callbacks.onSfx('target');
              this.addScore(300, 2);
            }
            break;
          }
        }
      }

      // 27 House Standup Targets
      if (ball.targetCooldown <= 0) {
        for (const tg of TABLE_LAYOUT.targets) {
          const dist = Math.hypot(t.x - tg.x, t.z - tg.z);
          if (dist < 0.52) {
            ball.targetCooldown = 0.22;
            this.handleHouseTargetHit(tg);
            break;
          }
        }
      }

      // Silver Amulet center medallion rollover
      if (ball.amuletCooldown <= 0) {
        const dAmulet = Math.hypot(
          t.x - TABLE_LAYOUT.amuletPos.x,
          t.z - TABLE_LAYOUT.amuletPos.z
        );
        if (dAmulet < TABLE_LAYOUT.amuletPos.radius * 0.72) {
          ball.amuletCooldown = 2.5;
          this.state.amuletLevel = Math.min(5, this.state.amuletLevel + 1);
          this.state.multiplier = this.state.amuletLevel;
          this.table.setAmuletLevel(this.state.amuletLevel);
          this.callbacks.onSfx('amulet');
          this.callbacks.onHaptic?.('target');
          this.addScore(400, 3);
          this.callbacks.onCallout(`SILVER AMULET CHARGED: ${this.state.amuletLevel}x`);
        }
      }

      // Ramp entry sensors (tighter entry & higher speed required on Clock Tower during Multiball)
      if (!ball.inShooter && ball.rampCooldown <= 0) {
        for (const ramp of this.table.ramps) {
          const isMbTower = this.state.multiballActive && ramp.id === 'tower';
          const effectiveRadius = isMbTower ? ramp.entryRadius * 0.80 : ramp.entryRadius;
          const speedFactor = isMbTower ? 1.12 : 1.0;
          const d = Math.hypot(t.x - ramp.entryX, t.z - ramp.entryZ);
          if (d < effectiveRadius && v.z < ramp.minEntryVz * speedFactor) {
            const entryTan = ramp.curve.getTangentAt(0.02);
            const tanLen = Math.hypot(entryTan.x, entryTan.z) || 1;
            const tx = entryTan.x / tanLen;
            const tz = entryTan.z / tanLen;
            const dotSpeed = v.x * tx + v.z * tz;
            const horizSpeed = Math.hypot(v.x, v.z);
            const alignedSpeed =
              dotSpeed > 0
                ? Math.max(dotSpeed, -v.z * 0.95, horizSpeed * 0.86)
                : Math.max(0, -v.z * 0.80);
            if (alignedSpeed >= Math.abs(ramp.minEntryVz) * speedFactor) {
              this.enterRamp(ball, ramp, alignedSpeed);
              break;
            }
          }
        }
      }

      // Cave / Hideaway scoop sensors
      if (!ball.inShooter && !ball.onRamp && ball.rampCooldown <= 0) {
        for (const cave of TABLE_LAYOUT.caves) {
          const d = Math.hypot(t.x - cave.x, t.z - cave.z);
          if (d < cave.radius) {
            this.enterCave(ball, cave.id);
            break;
          }
        }
      }

      // Near-drain tension callout
      if (
        this.balls.length === 1 &&
        !ball.inShooter &&
        !ball.onRamp &&
        !ball.lockedCave &&
        !ball.lockedPillory &&
        this.nearDrainVoiceCooldown <= 0 &&
        t.z > 6.75 &&
        t.z < 7.55 &&
        t.x < TABLE_LAYOUT.dividerX - 0.1 &&
        v.z > 4.2
      ) {
        this.triggerNearDrainVoice();
      }

      // Raven Companion swoop save (1/Game, disabled during Multiball)
      if (
        !ball.inShooter &&
        !ball.onRamp &&
        !ball.lockedCave &&
        !ball.lockedPillory &&
        !this.state.multiballActive &&
        this.state.ravenReady &&
        t.z > 7.55 &&
        t.x < TABLE_LAYOUT.dividerX - 0.1 &&
        v.z > 1.0
      ) {
        this.triggerRavenRescue(ball, new THREE.Vector3(t.x, 0.25, t.z));
        continue;
      }
      }

      // Bottom Center Drain check
      if (!ball.inShooter && t.z > TABLE_LAYOUT.drainZ) {
        toRemove.push(ball);
        continue;
      }

      // Sync visual mesh transform
      ball.mesh.visible = true;
      ball.mesh.position.set(t.x, Math.max(TABLE_LAYOUT.ballRadius, t.y), t.z);
      const q = ball.body.rotation();
      ball.mesh.quaternion.set(q.x, q.y, q.z, q.w);
    }

    // Process drained balls
    for (const drained of toRemove) {
      this.world.removeRigidBody(drained.body);
      this.table.removeBallMesh(drained.mesh);
      this.balls = this.balls.filter((b) => b.id !== drained.id);

      if (this.balls.length > 0) {
        if (this.balls.length === 1 && this.state.multiballActive) {
          this.state.multiballActive = false;
          this.state.multiballJackpotLit = false;
          this.state.nightOfTheLivingActive = false;
          this.syncPlayfieldGravity();
          this.table.setMultiballVisual(false);
          this.resetDraculaCycle();
          // Reveal the Propaganda-to-Myth Epilogue after Multiball finishes in Ball 3!
          if (this.state.ballNumber >= 3 && this.state.ball3MultiballSeen && !this.state.epilogueShown) {
            this.revealBall3Epilogue(false);
          }
        }
        continue;
      }

      if (this.state.multiballActive) {
        this.state.multiballActive = false;
        this.state.multiballJackpotLit = false;
        this.state.nightOfTheLivingActive = false;
        this.syncPlayfieldGravity();
        this.table.setMultiballVisual(false);
        this.resetDraculaCycle();
      }

      if (this.state.tilted) {
        this.callbacks.onSfx('drain', 0.04, 0.85);
        this.completeBallAdvance();
      } else if (this.state.ballSaveTimer > 0) {
        this.callbacks.onCallout('BALL SAVED! FREE RELAUNCH!');
        this.callbacks.onSfx('amulet');
        this.spawnBallAt(-0.4, 0.25, 5.4, (Math.random() - 0.5) * 2.5, -16.2, false);
        this.state.ballSaveTimer = 0;
        if (this.state.ballNumber >= 3 && this.state.ball3MultiballSeen && !this.state.epilogueShown) {
          this.revealBall3Epilogue(false);
        }
      } else if (!this.state.bribeUsedThisBall && this.state.storyPoints >= this.state.bribeCost) {
        this.state.bribeActive = true;
        this.state.bribeTimer = 4.5;
        this.callbacks.onVoice('guard_drain');
        this.callbacks.onCallout(
          `BRIBE GUARD FOR ${this.state.bribeCost.toLocaleString()} STORY PTS?`
        );
      } else {
        this.beginBallBonus();
      }
    }

    this.syncStateSummary();
  }

  private applyCradleDamping(
    ball: BallEntity,
    t: { x: number; y: number; z: number },
    which: 'left' | 'right',
    subDt: number
  ): void {
    const pivot = which === 'left' ? TABLE_LAYOUT.leftFlipperPivot : TABLE_LAYOUT.rightFlipperPivot;
    const len = TABLE_LAYOUT.flipperLength;
    const angle = which === 'left' ? this.leftFlipperAngle : this.rightFlipperAngle;
    const dir = which === 'left' ? 1 : -1;
    const tipX = pivot.x + Math.cos(angle) * len * dir;
    const tipZ = pivot.z + Math.sin(angle) * len * dir;

    const dist = pointToSegDist(t.x, t.z, pivot.x, pivot.z, tipX, tipZ);
    if (dist >= TABLE_LAYOUT.ballRadius + 0.16) return;

    const lever = Math.hypot(t.x - pivot.x, t.z - pivot.z) / len;
    if (lever > 0.72) return;

    const bx = tipX - pivot.x;
    const bz = tipZ - pivot.z;
    const crossY = (t.x - pivot.x) * bz - (t.z - pivot.z) * bx;
    const onUpperSide = which === 'left' ? crossY > -0.05 : crossY < 0.05;
    if (!onUpperSide) return;

    const v = ball.body.linvel();
    const speed = Math.hypot(v.x, v.z);
    if (speed < 6.8) {
      const damp = Math.max(0.75, 1.0 - subDt * 9.5);
      ball.body.setLinvel({ x: v.x * damp, y: 0, z: v.z * damp }, true);
    }
  }

  private applyFlipperKick(
    ball: BallEntity,
    t: { x: number; y: number; z: number },
    which: 'left' | 'right' | 'upper'
  ): boolean {
    const angVel =
      which === 'left'
        ? this.leftFlipperAngularVel
        : which === 'right'
          ? this.rightFlipperAngularVel
          : this.upperFlipperAngularVel;

    const swingingUp = which === 'left' ? angVel < -4.0 : angVel > 4.0;
    if (!swingingUp) return false;

    const pivot =
      which === 'left'
        ? TABLE_LAYOUT.leftFlipperPivot
        : which === 'right'
          ? TABLE_LAYOUT.rightFlipperPivot
          : TABLE_LAYOUT.upperFlipperPivot;
    const len =
      which === 'upper' ? TABLE_LAYOUT.upperFlipperLength : TABLE_LAYOUT.flipperLength;
    const angle =
      which === 'left'
        ? this.leftFlipperAngle
        : which === 'right'
          ? this.rightFlipperAngle
          : this.upperFlipperAngle;
    const dir = which === 'left' ? 1 : -1;

    const tipX = pivot.x + Math.cos(angle) * len * dir;
    const tipZ = pivot.z + Math.sin(angle) * len * dir;

    const dist = pointToSegDist(t.x, t.z, pivot.x, pivot.z, tipX, tipZ);
    if (dist >= TABLE_LAYOUT.ballRadius + 0.24) return false;

    const bx = tipX - pivot.x;
    const bz = tipZ - pivot.z;
    const crossY = (t.x - pivot.x) * bz - (t.z - pivot.z) * bx;
    const onStrikeFace = which === 'left' ? crossY > -0.18 : crossY < 0.18;
    if (!onStrikeFace) return false;

    const lever = Math.max(0.08, Math.min(1.0, Math.hypot(t.x - pivot.x, t.z - pivot.z) / len));
    const vPrev = ball.body.linvel();
    const speedBonus = Math.min(2.6, Math.max(0, vPrev.z) * 0.24);

    if (which === 'upper') {
      const vx = -(10.8 + lever * 9.2);
      const vz = -(7.6 + (1.0 - lever) * 11.4 + speedBonus * 0.6);
      ball.body.setLinvel({ x: vx, y: 0, z: vz }, true);
      return true;
    }

    const aimOffset = 0.48 - lever;
    const vx = dir * aimOffset * 17.5 + vPrev.x * 0.16;
    const vz = -(17.8 + lever * 9.2 + speedBonus);
    ball.body.setLinvel({ x: vx, y: 0, z: vz }, true);
    return true;
  }

  private syncStateSummary(): void {
    this.state.activeBalls = this.balls.length;
    this.state.inShooterLane = this.balls.some((b) => b.inShooter);
    this.state.ballistaLoaded = this.balls.some((b) => b.lockedBallista !== null);
    this.state.stormIntensity = this.table.getStormIntensity();
    this.state.lightningActive = this.table.isLightningActive();
    this.state.currentJackpotValue = this.getNextJackpotValue();

    if (this.state.wallachianCampaignActive && this.state.wallachianCampaignTimer > 0) {
      this.state.activeTimedFeatureName = '1476 WALLACHIAN CAMPAIGN';
      this.state.activeTimedFeatureTimer = Number(this.state.wallachianCampaignTimer.toFixed(1));
    } else if (this.state.nurembergFrenzyActive && this.state.nurembergFrenzyTimer > 0) {
      this.state.activeTimedFeatureName = 'NUREMBERG PRESS FRENZY';
      this.state.activeTimedFeatureTimer = Number(this.state.nurembergFrenzyTimer.toFixed(1));
    } else {
      this.state.activeTimedFeatureName = null;
      this.state.activeTimedFeatureTimer = 0;
    }

    let prompt = 'SPELL DRACULA OR SHOOT GOLD / BRASS / COPPER RAMPS!';
    let priority: 'tower' | 'left' | 'right' | 'whitby' | 'stake' | 'spinner' | 'none' = 'none';

    if (this.state.epilogueActive) {
      prompt = 'HISTORICAL EPILOGUE: PRESS SPACE TO CONTINUE';
    } else if (this.state.ballBonusActive) {
      prompt = 'END-OF-BALL BONUS TALLY: PRESS SPACE TO CONTINUE';
    } else if (this.state.bribeActive) {
      prompt = `GUARD HALT! PRESS [B] TO BRIBE (${this.state.bribeCost.toLocaleString()} STORY PTS)`;
    } else if (this.state.tilted) {
      prompt = 'TABLE TILTED! FLIPPERS & SCORING LOCKED UNTIL BALL DRAINS';
    } else if (this.state.ballistaLoaded) {
      prompt = 'BALLISTA LOADED! AIM [←/→] & FIRE [SPACE] ACROSS THE BOARD!';
    } else if (this.state.inShooterLane) {
      const targetDef = TABLE_LAYOUT.upperRollovers[this.state.skillShotLane];
      prompt = targetDef
        ? `PLUNGE FOR ${targetDef.label.toUpperCase()} SKILL SHOT (100K)!`
        : 'HOLD SPACE TO PLUNGE INTO PLAY!';
    } else if (this.state.ball3ThirdReignComboTimer > 0 && this.state.ballNumber === 3) {
      const secs = Math.max(1, Math.ceil(this.state.ball3ThirdReignComboTimer));
      prompt = `THE RETURN COMBO (${secs}s)! SHOOT CLOCK TOWER FOR +60K & +1X MULT!`;
      priority = 'tower';
    } else if (this.state.ball2EscapeComboTimer > 0 && this.state.ballNumber === 2) {
      const secs = Math.max(1, Math.ceil(this.state.ball2EscapeComboTimer));
      prompt = `VISEGRAD ESCAPE COMBO (${secs}s)! SHOOT CLOCK TOWER FOR +40K & +1X MULT!`;
      priority = 'tower';
    } else if (this.state.wallachianCampaignActive) {
      const secs = Math.max(1, Math.ceil(this.state.wallachianCampaignTimer));
      const nextStrike = Math.min(150000, 25000 * (this.state.wallachianCampaignHits + 1));
      prompt = `1476 CAMPAIGN (${secs}s)! SHOOT LIT RAMPS & TOWER (+${(nextStrike / 1000).toFixed(0)}K+)!`;
      priority = 'tower';
    } else if (this.state.nurembergFrenzyActive) {
      const secs = Math.max(1, Math.ceil(this.state.nurembergFrenzyTimer));
      prompt = `NUREMBERG PRESS FRENZY (${secs}s)! HIT RAMPS (+6K) & BUMPERS (+2.5K)!`;
      priority = 'left';
    } else if (this.state.wizardModeActive) {
      prompt = "BRAM STOKER'S LIBRARY (3X)! SHOOT CENTER WHITBY ABBEY SCOOP FOR 25K BONUS!";
      priority = 'whitby';
    } else if (this.state.whitbyAbbeyLit) {
      prompt = "ALL 3 CHRONICLES DONE! SHOOT WHITBY ABBEY SCOOP FOR BRAM STOKER'S LIBRARY!";
      priority = 'whitby';
    } else if (this.state.multiballActive) {
      const nextM = (this.state.currentJackpotValue / 1000000).toFixed(0);
      if (this.state.multiballJackpotLit) {
        prompt = this.state.nightOfTheLivingActive
          ? `NIGHT OF THE LIVING (${this.state.activeBalls} BALLS)! SHOOT GOLD TOWER FOR ${nextM}M JACKPOT!`
          : `MULTIBALL (${this.state.activeBalls} BALLS)! SHOOT GOLD TOWER FOR ${nextM}M JACKPOT!`;
        priority = 'tower';
      } else {
        prompt = `MULTIBALL (${this.state.activeBalls} BALLS)! HIT SIDE RAMP OR ALLIANCE TO RE-LIGHT JACKPOT!`;
        priority = 'left';
      }
    } else if (this.state.towerUnlocked) {
      const secs = Math.max(0, Math.ceil(this.state.towerUnlockTimer));
      prompt = `TOWER OPEN (${secs}s)! SHOOT GOLD TOWER (${this.state.towerMultiballLocks}/${TOWER_MULTIBALL_LOCKS_REQUIRED}) FOR 3-BALL MULTIBALL!`;
      priority = 'tower';
    } else if (!this.state.silverStakeSecured && this.state.ballNumber >= 2) {
      prompt = 'SHOOT UPPER-LEFT SILVER STAKE PEDESTAL FOR TOWNSFOLK +1X BONUS!';
      priority = 'stake';
    } else {
      const focusFeature =
        this.activeStoryFeature === 'forged_letter' && !this.state.mode1ForgedLetterComplete
          ? 'forged_letter'
          : this.activeStoryFeature === 'saxon_revenge' && !this.state.mode2SaxonRevengeComplete
            ? 'saxon_revenge'
            : this.activeStoryFeature === 'pamphlet_myth' && !this.state.mode3PamphletComplete
              ? 'pamphlet_myth'
              : !this.state.mode1ForgedLetterComplete
                ? 'forged_letter'
                : !this.state.mode2SaxonRevengeComplete
                  ? 'saxon_revenge'
                  : !this.state.mode3PamphletComplete
                    ? 'pamphlet_myth'
                    : null;

      if (focusFeature === 'forged_letter') {
        prompt = `THE FORGED LETTER: SHOOT LEFT ROYAL SEAL SPINNER (${Math.min(FORGED_LETTER_SPINS_REQUIRED, this.state.mode1ForgedLetterSpins)}/${FORGED_LETTER_SPINS_REQUIRED})`;
        priority = 'spinner';
      } else if (focusFeature === 'saxon_revenge') {
        prompt = `SAXON MERCHANTS' REVENGE: HIT UPPER BRAȘOV BUMPERS (${Math.min(BRASOV_BUMPER_HITS_REQUIRED, this.state.mode2BrasovHits)}/${BRASOV_BUMPER_HITS_REQUIRED})`;
        priority = 'tower';
      } else if (focusFeature === 'pamphlet_myth') {
        prompt = `PAMPHLET EXAGGERATIONS: SHOOT BRASS LEFT OR COPPER RIGHT RAMP (${Math.min(NUREMBERG_RAMPS_REQUIRED, this.state.mode3NurembergRamps)}/${NUREMBERG_RAMPS_REQUIRED})`;
        priority = 'left';
      } else if (!this.state.silverStakeSecured) {
        prompt = 'SECURE UPPER-LEFT SILVER STAKE (+1X BONUS) OR SHOOT WHITBY ABBEY!';
        priority = 'stake';
      }
    }

    this.state.activeShotPrompt = prompt;
    this.table.setShotPriority(priority);

    const primary = this.balls[0];
    if (primary) {
      const t = primary.body.translation();
      this.state.player = {
        x: Number(t.x.toFixed(2)),
        y: Number(t.y.toFixed(2)),
        z: Number(t.z.toFixed(2)),
        inShooter: primary.inShooter,
        onRamp: primary.onRamp ? primary.onRamp.ramp.id : null,
      };
    }
  }
}

function moveToward(curr: number, target: number, maxDelta: number): number {
  if (Math.abs(target - curr) <= maxDelta) return target;
  return curr + Math.sign(target - curr) * maxDelta;
}

function pointToSegDist(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const c1 = wx * vx + wz * vz;
  if (c1 <= 0) return Math.hypot(px - ax, pz - az);
  const c2 = vx * vx + vz * vz;
  if (c2 <= c1) return Math.hypot(px - bx, pz - bz);
  const t = c1 / c2;
  return Math.hypot(px - (ax + t * vx), pz - (az + t * vz));
}
