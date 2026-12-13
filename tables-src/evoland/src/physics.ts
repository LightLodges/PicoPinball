import * as THREE from 'three';
import {
  ATTRACTIONS,
  OUTDOOR_RIDE_IDS,
  PARK_RIDES,
  SKILL_SHOT,
  TABLE,
  createBumpers,
  createCoasterRamps,
  createDropTargets,
  createEvoLetters,
  createInitialFlippers,
  createPlayfieldRides,
  createShopTargets,
  createSpinners,
  createTableWalls,
  createTrainTunnels,
  getSkillShotZone,
} from './tableConfig';
import {
  BallState,
  BumperDef,
  BurstStyle,
  CoasterRampDef,
  DropTargetDef,
  EasterEggId,
  EvoLetterDef,
  FlipperDef,
  GameScreen,
  GameStateSnapshot,
  HapticPattern,
  LightingMode,
  NewRideId,
  ParkRideId,
  ParkStatus,
  PlayfieldRideDef,
  ShopTargetDef,
  SkillShotZone,
  SpinnerDef,
  TrainTunnelDef,
  TycoonUpgradeId,
  TycoonUpgradeInfo,
  WallSegment,
} from './types';
import { SfxName } from './audio';
import { VoCueId } from './announcer';

export interface PhysicsCallbacks {
  onSfx: (name: SfxName, volume?: number) => void;
  onVo?: (cueId: VoCueId) => void;
  onRideVo?: (rideId: ParkRideId) => void;
  onCallout: (text: string, subtext?: string, color?: string) => void;
  onBurst: (x: number, y: number, z: number, color: number, count?: number, style?: BurstStyle) => void;
  onFirework: () => void;
  onShake: (amount: number) => void;
  onHaptic?: (pattern: HapticPattern, intensity?: number) => void;
  onFlipperHit?: (
    flipperId: FlipperDef['id'],
    x: number,
    z: number,
    intensity: number,
    activeSwing: boolean
  ) => void;
  onScoreChanged: () => void;
  onEasterEgg?: (id: EasterEggId, title: string, subtext: string, foundCount: number, totalCount: number) => void;
  onGameOver?: () => void;
}

export class PinballPhysics {
  public screen: GameScreen = 'title';
  public score = 0;
  public highScore = 0;
  public lives = 3;
  public multiplier = 1;
  public comboCount = 0;
  public comboTimer = 0;

  public mode: LightingMode = 'afternoon';
  public modeTimer = 0;
  public nextMultiballMode: 'fright_night' | 'graduate_day' = 'graduate_day';

  // Dramatic Multiball Freeze & 3-2-1 Launch Sequence state
  public multiballCountdownActive = false;
  public multiballCountdownTimer = 0;
  public multiballCountdownNumber = 0;
  public multiballCountdownMode: 'fright_night' | 'graduate_day' | 'tycoon_rush' = 'graduate_day';
  public multiballCountdownReason = '';
  private savedBallVelocities = new Map<number, { vx: number; vz: number }>();

  // Coaster Tycoon Mode state (Park Capital, permanent run upgrades, repeatable investments & VIP 4-Ball Rush)
  public tycoonCapital = 0;
  public tycoonTotalEarned = 0;
  public vipMultiballCount = 0;
  public permMultiplierLevel = 0;
  public fireworksFrenzyCount = 0;
  public extraBallsPurchased = 0;
  public parkExpansionLevel = 0;
  public tycoonUpgrades = {
    fastPass: false,
    goldenBumpers: false,
    kickbackShield: false,
    magnetLift: false,
    coasterOverdrive: false,
    weatherDome: false,
  };

  // Dynamic Park Weather & Late-Night Extended Hours state
  public parkStatus: ParkStatus = 'normal';
  public parkStatusTimer = 0;
  private parkCycleTimer = 32.0;
  private stormIndoorHits = 0;
  public lightningFlash = 0;
  private lightningCooldown = 3.5;

  public lockedBalls = 0;
  public readonly locksRequired = 3;
  public trapDoorOpen = false;
  public lockWindowTimer = 0;
  public lockProgress = 0;
  public lockGoal = 2;
  public manorSeals = 0;

  public ballSaveTimer = 0;
  public plungerCharge = 0;
  public plungerHeld = false;
  private plungerHoldTime = 0;

  public leftFlipperInput = false;
  public rightFlipperInput = false;
  private prevLeftFlipper = false;
  private prevRightFlipper = false;
  private flipperPressTime: Record<'left' | 'right', number> = { left: -10, right: -10 };
  private flipperReleaseTime: Record<'left' | 'right', number> = { left: -10, right: -10 };
  private flipperHoldDuration: Record<'left' | 'right', number> = { left: 0, right: 0 };
  private flipperLastHoldDuration: Record<'left' | 'right', number> = { left: 0.25, right: 0.25 };
  private flipperDoubleTapBoost: Record<'left' | 'right', boolean> = { left: false, right: false };
  private flipperCradleShotReady: Record<'left' | 'right', boolean> = { left: false, right: false };
  private ballFlipperLaunchCooldown = new Map<number, number>();
  private lastBallLaunchedByFlipper: Record<'left' | 'right', { ballId: number; time: number } | null> = {
    left: null,
    right: null,
  };

  public balls: BallState[] = [];
  public flippers: FlipperDef[] = createInitialFlippers();
  public walls: WallSegment[] = createTableWalls();
  public bumpers: BumperDef[] = createBumpers();
  public shops: ShopTargetDef[] = createShopTargets();
  public dropTargets: DropTargetDef[] = createDropTargets();
  public dropTargetsCleared = 0;
  private bankResetTimers: Record<string, number> = {};
  public evoLetters: EvoLetterDef[] = createEvoLetters();
  public evoCompletions = 0;
  public evoFlashTimer = 0;
  private evoResetTimer = 0;

  // 8 New Theme Park Rides on the Playfield!
  public playfieldRides: PlayfieldRideDef[] = createPlayfieldRides();
  public safariBoatBoost = 0;

  // Plunge Skill Shot state (color-coded zones)
  public skillShotTimer = 0;
  public skillShotLaneIndex = 1; // 0=E, 1=V, 2=O
  public skillShotsHit = 0;
  private skillShotSweetSpotPending = false;
  private skillShotGoodPending = false;

  // Sky-Plunge Drop Tower state
  public dropTowerActive = false;
  public dropTowerCount = 0;
  public dropTowerCooldown = 0;
  public dropTowerProgress = 0; // 0..1 vertical height fraction for 3D gondola sync
  public dropTowerFlash = 0;

  // Park Passport ("Ride All Rides") state
  public ridesCompleted = new Set<ParkRideId>();
  public parkChampionCount = 0;

  public spinners: SpinnerDef[] = createSpinners();
  public ramps: CoasterRampDef[] = createCoasterRamps();
  public rampCurves = new Map<string, THREE.CatmullRomCurve3>();
  public trainTunnels: TrainTunnelDef[] = createTrainTunnels();
  public tunnelCurves = new Map<string, THREE.CatmullRomCurve3>();
  public tunnelsUsed = 0;

  // Signature attraction states
  public batPhase = 0;
  public batX = ATTRACTIONS.manor.pendulumPivotX;
  public batZ = ATTRACTIONS.manor.pendulumPivotZ;
  public manorVisits = 0;

  public carRideActive = false;
  public carRideT = 0;
  public carRideCount = 0;
  public carRideCooldown = 0;

  public safariBoatT = 0;
  public slingshotFlashL = 0;
  public slingshotFlashR = 0;
  public kickbackLeftArmed = true;
  public kickbackRightArmed = true;
  public kickbackLeftFlash = 0;
  public kickbackRightFlash = 0;
  private kickbackLeftCooldown = 0;
  private kickbackRightCooldown = 0;
  private kickbackLeftRearmTimer = 0;
  private kickbackRightRearmTimer = 0;
  public fireworkCooldown = 0;
  public lastCallout = 'WELCOME TO EVOLAND';

  // Hidden Easter Eggs state (4 discoverable secrets per run)
  public discoveredEasterEggs = new Set<EasterEggId>();
  public readonly totalEasterEggs = 4;
  public mysteryDuckCelebration = 0;
  private secretInputSeq: Array<{ key: 'L' | 'R' | 'N'; time: number }> = [];
  private lastEvoCompleteTime = -999;
  private lastWaterRideTime = -999;
  private tunnelsVisited = new Set<string>();

  private nextBallId = 1;
  private elapsedTime = 0;
  private nudgeCooldown = 0;
  private stuckTracker = new Map<number, { x: number; z: number; time: number }>();
  private funhouseBumpCooldown = 0;
  private cb: PhysicsCallbacks;

  // Precomputed wall segment bounds/vectors for fast AABB rejection inside hot substep loops
  private wallCache: Array<{
    w: WallSegment;
    abx: number;
    abz: number;
    invLenSq: number;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  }> = [];

  // Precomputed per-substep flipper trig values (avoids redundant cos/sin per ball)
  private flipperTrig = new Map<
    FlipperDef['id'],
    { cos: number; sin: number; prevCos: number; prevSin: number }
  >();

  // Cached getTycoonUpgrades result so getSnapshot() does not allocate 12 objects + formatted strings 60x/sec
  private tycoonUpgradesCacheKey = '';
  private tycoonUpgradesCache: TycoonUpgradeInfo[] = [];
  private _curveTmp = new THREE.Vector3();

  constructor(callbacks: PhysicsCallbacks) {
    this.cb = callbacks;
    for (const w of this.walls) {
      const abx = w.x2 - w.x1;
      const abz = w.z2 - w.z1;
      const lenSq = abx * abx + abz * abz;
      if (lenSq < 1e-6) continue;
      this.wallCache.push({
        w,
        abx,
        abz,
        invLenSq: 1 / lenSq,
        minX: Math.min(w.x1, w.x2),
        maxX: Math.max(w.x1, w.x2),
        minZ: Math.min(w.z1, w.z2),
        maxZ: Math.max(w.z1, w.z2),
      });
    }
    for (const f of this.flippers) {
      const c = Math.cos(f.angle);
      const s = Math.sin(f.angle);
      this.flipperTrig.set(f.id, { cos: c, sin: s, prevCos: c, prevSin: s });
    }
    for (const ramp of this.ramps) {
      const pts = ramp.controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      this.rampCurves.set(ramp.id, new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35));
    }
    for (const tun of this.trainTunnels) {
      const pts = tun.controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
      this.tunnelCurves.set(tun.id, new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3));
    }
    this.spawnBallInPlunger();
  }

  // Clean flipper input recording; all flipper motion & swept collisions run deterministically inside the 2160Hz substep loop
  public setFlipperInput(side: 'left' | 'right', pressed: boolean): void {
    const prev = side === 'left' ? this.leftFlipperInput : this.rightFlipperInput;
    if (side === 'left') this.leftFlipperInput = pressed;
    else this.rightFlipperInput = pressed;

    if (pressed && !prev) {
      const gapSinceRelease = this.elapsedTime - this.flipperReleaseTime[side];
      // Quick double-tap (< 0.16s prior tap + < 0.34s gap) arms a high-energy power snap for steep upper ramps/orbits
      this.flipperDoubleTapBoost[side] =
        this.flipperLastHoldDuration[side] < 0.16 && gapSinceRelease < 0.34;
      // Cradle-release aimed shot (held >= 0.24s, briefly released < 0.42s to roll ball onto sweet spot, then snapped)
      this.flipperCradleShotReady[side] =
        !this.flipperDoubleTapBoost[side] &&
        this.flipperLastHoldDuration[side] >= 0.24 &&
        gapSinceRelease < 0.42;
      this.flipperPressTime[side] = this.elapsedTime;
      this.flipperHoldDuration[side] = 0;

      if (this.screen === 'playing') {
        if (side === 'left') {
          this.prevLeftFlipper = true;
          this.cb.onSfx('flipper', 0.65);
          this.cb.onHaptic?.('flipper_press', 0.75);
          this.shiftEvoLetters(-1);
          this.recordSecretInput('L');
        } else {
          this.prevRightFlipper = true;
          this.cb.onSfx('flipper', 0.65);
          this.cb.onHaptic?.('flipper_press', 0.75);
          this.shiftEvoLetters(1);
          this.recordSecretInput('R');
        }
      }
    } else if (!pressed && prev) {
      const holdDur = this.flipperHoldDuration[side];
      // Quick tap (< 105ms hold): soften & tighten the shot toward center for precision control (Funhouse, mid-field drops)
      if (holdDur < 0.105 && !this.flipperDoubleTapBoost[side]) {
        const recent = this.lastBallLaunchedByFlipper[side];
        if (recent && this.elapsedTime - recent.time < 0.085) {
          const ball = this.balls.find((b) => b.id === recent.ballId && b.active && !b.onRampId && b.heldAt === 'none');
          if (ball && ball.vz < -5.0) {
            ball.vx *= 0.72;
            ball.vz *= 0.84;
          }
          this.lastBallLaunchedByFlipper[side] = null;
        }
      }
      this.flipperLastHoldDuration[side] = holdDur;
      this.flipperReleaseTime[side] = this.elapsedTime;
      this.flipperDoubleTapBoost[side] = false;
      this.flipperCradleShotReady[side] = false;
    }
  }

  public startNewGame(): void {
    this.screen = 'playing';
    this.score = 0;
    this.lives = 3;
    this.multiplier = 1;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.mode = 'afternoon';
    this.modeTimer = 0;
    this.nextMultiballMode = 'graduate_day';
    this.multiballCountdownActive = false;
    this.multiballCountdownTimer = 0;
    this.multiballCountdownNumber = 0;
    this.multiballCountdownMode = 'graduate_day';
    this.multiballCountdownReason = '';
    this.savedBallVelocities.clear();
    this.tycoonCapital = 0;
    this.tycoonTotalEarned = 0;
    this.vipMultiballCount = 0;
    this.permMultiplierLevel = 0;
    this.fireworksFrenzyCount = 0;
    this.extraBallsPurchased = 0;
    this.parkExpansionLevel = 0;
    this.tycoonUpgrades = {
      fastPass: false,
      goldenBumpers: false,
      kickbackShield: false,
      magnetLift: false,
      coasterOverdrive: false,
      weatherDome: false,
    };
    this.parkStatus = 'normal';
    this.parkStatusTimer = 0;
    this.parkCycleTimer = 32.0;
    this.stormIndoorHits = 0;
    this.lightningFlash = 0;
    this.lockedBalls = 0;
    this.trapDoorOpen = false;
    this.lockWindowTimer = 0;
    this.lockProgress = 0;
    this.lockGoal = 2;
    this.manorSeals = 0;
    this.manorVisits = 0;
    this.carRideActive = false;
    this.carRideT = 0;
    this.carRideCount = 0;
    this.carRideCooldown = 0;
    this.plungerCharge = 0;
    this.plungerHeld = false;
    this.plungerHoldTime = 0;
    this.skillShotTimer = 0;
    this.skillShotLaneIndex = 1;
    this.skillShotsHit = 0;
    this.skillShotSweetSpotPending = false;
    this.skillShotGoodPending = false;
    this.evoLetters = createEvoLetters();
    this.evoCompletions = 0;
    this.evoFlashTimer = 0;
    this.evoResetTimer = 0;
    this.dropTowerActive = false;
    this.dropTowerCount = 0;
    this.dropTowerCooldown = 0;
    this.dropTowerProgress = 0;
    this.dropTowerFlash = 0;
    this.playfieldRides = createPlayfieldRides();
    this.trainTunnels = createTrainTunnels();
    this.tunnelsUsed = 0;
    this.kickbackLeftArmed = true;
    this.kickbackRightArmed = true;
    this.kickbackLeftFlash = 0;
    this.kickbackRightFlash = 0;
    this.kickbackLeftCooldown = 0;
    this.kickbackRightCooldown = 0;
    this.kickbackLeftRearmTimer = 0;
    this.kickbackRightRearmTimer = 0;
    this.safariBoatBoost = 0;
    this.ridesCompleted.clear();
    this.parkChampionCount = 0;
    this.discoveredEasterEggs.clear();
    this.mysteryDuckCelebration = 0;
    this.secretInputSeq = [];
    this.lastEvoCompleteTime = -999;
    this.lastWaterRideTime = -999;
    this.tunnelsVisited.clear();
    this.stuckTracker.clear();
    this.ballFlipperLaunchCooldown.clear();
    this.flipperHoldDuration.left = 0;
    this.flipperHoldDuration.right = 0;
    this.flipperDoubleTapBoost.left = false;
    this.flipperDoubleTapBoost.right = false;
    this.flipperCradleShotReady.left = false;
    this.flipperCradleShotReady.right = false;
    this.balls = [];
    this.shops = createShopTargets();
    this.dropTargets = createDropTargets();
    this.dropTargetsCleared = 0;
    this.bankResetTimers = {};
    this.ramps.forEach((r) => {
      r.completions = 0;
      r.hitFlash = 0;
      r.stuntFlash = 0;
    });
    this.bumpers.forEach((b) => (b.hitFlash = 0));
    this.flippers.forEach((f) => {
      f.hitFlash = 0;
      f.recoil = 0;
    });
    this.spawnBallInPlunger();
    this.cb.onVo?.('welcome');
    this.announce('WELCOME TO EVOLAND!', 'HOLD SPACE INTO GOLD/GREEN ZONE FOR SKILL SHOT!', '#38e8ff');
    this.cb.onScoreChanged();
  }

  private recordSecretInput(key: 'L' | 'R' | 'N'): void {
    if (this.screen !== 'playing' || this.discoveredEasterEggs.has('golden_ticket')) return;
    const now = this.elapsedTime;
    this.secretInputSeq.push({ key, time: now });
    // Keep only recent inputs within an 8-second window
    this.secretInputSeq = this.secretInputSeq.filter((item) => now - item.time <= 8.0);
    if (this.secretInputSeq.length > 10) {
      this.secretInputSeq.shift();
    }
    const pattern = this.secretInputSeq.map((i) => i.key).join('');
    // Classic Arcade Flipper Code: L, L, R, R, L, R, Nudge
    if (pattern.endsWith('LLRRLRN')) {
      this.secretInputSeq = [];
      this.triggerEasterEgg('golden_ticket');
    }
  }

  public triggerEasterEgg(id: EasterEggId): boolean {
    if (this.discoveredEasterEggs.has(id)) return false;
    this.discoveredEasterEggs.add(id);
    const foundCount = this.discoveredEasterEggs.size;

    let title = '';
    let subtext = '';
    let points = 15000;
    let capital = 75;
    let color = '#fde047';
    let fireworks = 2;

    if (id === 'golden_ticket') {
      title = 'VIP PARK FOUNDER — GOLDEN TICKET!';
      subtext = '+25,000 SECRET BONUS • +$100 CAPITAL • FIREWORKS!';
      points = 25000;
      capital = 100;
      color = '#fde047';
      fireworks = 3;
      this.cb.onVo?.('super_jackpot');
      this.cb.onBurst(0, 1.3, -2.2, 0xfde047, 28, 'jackpot');
    } else if (id === 'mystery_duck') {
      title = 'MYSTERY MASCOT — GOLDEN DUCK!';
      subtext = '+15,000 WATERFRONT SECRET • +$75 CAPITAL!';
      points = 15000;
      capital = 75;
      color = '#fbbf24';
      fireworks = 2;
      this.mysteryDuckCelebration = 6.0;
      const safari = this.playfieldRides.find((r) => r.id === 'safariCruise');
      this.cb.onVo?.('jackpot');
      this.cb.onBurst(safari?.x ?? 3.6, 1.0, safari?.z ?? -4.4, 0xfde047, 26, 'jackpot');
    } else if (id === 'midnight_finale') {
      title = 'MIDNIGHT GRAND FINALE!';
      subtext = '+20,000 NIGHT E-V-O SECRET • +1X MULT • FIREWORKS!';
      points = 20000;
      capital = 100;
      color = '#ff5ec4';
      fireworks = 4;
      this.multiplier = Math.min(12, this.multiplier + 1);
      this.cb.onVo?.('super_jackpot');
      this.cb.onBurst(0, 1.3, -7.2, 0xff5ec4, 28, 'jackpot');
    } else {
      title = 'GHOST CONDUCTOR EXPRESS!';
      subtext = '+15,000 TUNNEL SECRET • +8s BALL SAVE • +$60 CAPITAL!';
      points = 15000;
      capital = 60;
      color = '#5eead4';
      fireworks = 2;
      this.ballSaveTimer = Math.max(this.ballSaveTimer, 8.0);
      this.cb.onVo?.('train_tunnel');
      this.cb.onBurst(0, 1.0, -1.5, 0x5eead4, 24, 'jackpot');
    }

    this.addScore(points);
    this.earnTycoonCapital(capital);
    this.cb.onSfx('easter_egg', 0.92);
    this.cb.onSfx('crowd_cheer', 0.85);
    this.cb.onSfx('firework', 0.85);
    for (let i = 0; i < fireworks; i++) {
      this.cb.onFirework();
    }
    this.cb.onShake(0.42);
    this.cb.onHaptic?.('jackpot', 1.1);
    this.announce(title, subtext, color);
    this.cb.onEasterEgg?.(id, title, subtext, foundCount, this.totalEasterEggs);
    return true;
  }

  public getTycoonUpgrades(): TycoonUpgradeInfo[] {
    const cacheKey = `${this.vipMultiballCount}|${this.permMultiplierLevel}|${this.fireworksFrenzyCount}|${this.extraBallsPurchased}|${this.parkExpansionLevel}|${this.tycoonUpgrades.fastPass ? 1 : 0}${this.tycoonUpgrades.goldenBumpers ? 1 : 0}${this.tycoonUpgrades.kickbackShield ? 1 : 0}${this.tycoonUpgrades.magnetLift ? 1 : 0}${this.tycoonUpgrades.coasterOverdrive ? 1 : 0}${this.tycoonUpgrades.weatherDome ? 1 : 0}`;
    if (cacheKey === this.tycoonUpgradesCacheKey && this.tycoonUpgradesCache.length > 0) {
      return this.tycoonUpgradesCache;
    }

    const vipCost = 1100 + this.vipMultiballCount * 550;
    const permMultCost = 850 + this.permMultiplierLevel * 600;
    const permMultMaxed = this.permMultiplierLevel >= 5;
    const frenzyCost = 900 + this.fireworksFrenzyCount * 450;
    const extraBallCost = 1600 + this.extraBallsPurchased * 1000;
    const extraBallMaxed = this.extraBallsPurchased >= 3;
    const expansionCost = 1200 + this.parkExpansionLevel * 750;

    const list: TycoonUpgradeInfo[] = [
      // === Permanent Park Upgrades ===
      {
        id: 'fastPass',
        name: 'Express Fast-Pass',
        tagline: '+25% Park Capital on all coaster ramps & rides',
        cost: 350,
        purchased: this.tycoonUpgrades.fastPass,
        category: 'permanent',
        accentHex: '#5eead4',
      },
      {
        id: 'goldenBumpers',
        name: 'Golden Bumper Boosters',
        tagline: '2X Pop Bumper & Slingshot score + sleek gold trim',
        cost: 550,
        purchased: this.tycoonUpgrades.goldenBumpers,
        category: 'permanent',
        accentHex: '#fde047',
      },
      {
        id: 'kickbackShield',
        name: 'Auto-Kickback Shield',
        tagline: 'Outlane kickbacks re-arm in 3s & pay +2,500',
        cost: 750,
        purchased: this.tycoonUpgrades.kickbackShield,
        category: 'permanent',
        accentHex: '#34d399',
      },
      {
        id: 'magnetLift',
        name: 'Magnet Coaster Lift',
        tagline: '+8s Ball Save grace & magnetic ramp assist',
        cost: 950,
        purchased: this.tycoonUpgrades.magnetLift,
        category: 'permanent',
        accentHex: '#38e8ff',
      },
      {
        id: 'coasterOverdrive',
        name: 'Super Coaster Rails',
        tagline: '2X score on all 4 Coaster Ramps & Train Tunnels',
        cost: 1350,
        purchased: this.tycoonUpgrades.coasterOverdrive,
        category: 'permanent',
        accentHex: '#fb923c',
      },
      {
        id: 'weatherDome',
        name: 'All-Weather Park Dome',
        tagline: 'Outdoor rides stay OPEN in storms & earn 2X Bonus!',
        cost: 1500,
        purchased: this.tycoonUpgrades.weatherDome,
        category: 'permanent',
        accentHex: '#a78bfa',
      },

      // === Repeatable / Stackable Investments & Live Events ===
      {
        id: 'permMultiplier',
        name: 'Park Multiplier Deed',
        tagline: `Permanently raises base Multiplier floor (+1X, now ${1 + this.permMultiplierLevel}X)`,
        cost: permMultCost,
        purchased: permMultMaxed,
        repeatable: !permMultMaxed,
        category: 'repeatable',
        level: this.permMultiplierLevel,
        maxLevel: 5,
        buttonLabel: permMultMaxed ? 'MAXED (6X BASE)' : `UPGRADE $${permMultCost.toLocaleString()}`,
        accentHex: '#fde047',
      },
      {
        id: 'fireworksFrenzy',
        name: 'Fireworks & Open Late',
        tagline: 'Triggers 35s OPEN LATE (2X Everywhere) + Fireworks + 12s Save!',
        cost: frenzyCost,
        purchased: false,
        repeatable: true,
        category: 'repeatable',
        level: this.fireworksFrenzyCount,
        buttonLabel: `LAUNCH $${frenzyCost.toLocaleString()}`,
        accentHex: '#ff5ec4',
      },
      {
        id: 'extraBall',
        name: 'VIP Extra Ball Pass',
        tagline: 'Grants +1 Extra Ball (+1 Life) & +10s Ball Save immediately!',
        cost: extraBallCost,
        purchased: extraBallMaxed,
        repeatable: !extraBallMaxed,
        category: 'repeatable',
        level: this.extraBallsPurchased,
        maxLevel: 3,
        buttonLabel: extraBallMaxed ? 'MAXED (3/3)' : `BUY BALL $${extraBallCost.toLocaleString()}`,
        accentHex: '#34d399',
      },
      {
        id: 'parkExpansion',
        name: 'Grand Park Expansion',
        tagline: `+25,000 Instant Jackpot & +15% all-table score (now +${this.parkExpansionLevel * 15}%)`,
        cost: expansionCost,
        purchased: false,
        repeatable: true,
        category: 'repeatable',
        level: this.parkExpansionLevel,
        buttonLabel: `INVEST $${expansionCost.toLocaleString()}`,
        accentHex: '#38e8ff',
      },

      // === Secret Multiball Attraction ===
      {
        id: 'vipMultiball',
        name: 'VIP Coaster Rush (4-Ball)',
        tagline: 'Secret 4-Ball Multiball • 4X Score • 3-2-1 Launch!',
        cost: vipCost,
        purchased: false,
        repeatable: true,
        category: 'secret',
        level: this.vipMultiballCount,
        accentHex: '#ff8a75',
      },
    ];
    this.tycoonUpgradesCacheKey = cacheKey;
    this.tycoonUpgradesCache = list;
    return list;
  }

  public earnTycoonCapital(baseAmount: number): number {
    if (baseAmount <= 0) return 0;
    const earned = this.tycoonUpgrades.fastPass ? Math.round(baseAmount * 1.25) : baseAmount;
    this.tycoonCapital += earned;
    this.tycoonTotalEarned += earned;
    return earned;
  }

  public addTycoonCapital(amount: number): void {
    if (amount <= 0) return;
    this.tycoonCapital += Math.round(amount);
    this.tycoonTotalEarned += Math.round(amount);
  }

  public buyTycoonUpgrade(id: TycoonUpgradeId): boolean {
    if (this.screen !== 'playing') return false;
    const list = this.getTycoonUpgrades();
    const item = list.find((u) => u.id === id);
    if (!item || (item.purchased && !item.repeatable)) return false;
    if (this.tycoonCapital < item.cost) return false;

    this.tycoonCapital -= item.cost;
    this.cb.onSfx('tycoon_buy', 0.92);
    this.cb.onSfx('crowd_cheer', 0.72);
    this.cb.onBurst(0, 1.1, -2.5, 0xfde047, 24, 'jackpot');
    this.cb.onShake(0.28);
    this.cb.onHaptic?.('jackpot', 0.95);

    if (id === 'vipMultiball') {
      this.vipMultiballCount++;
      this.triggerMultiball('tycoon_rush', 'VIP COASTER RUSH — 4-BALL TYCOON ATTRACTION!');
      return true;
    }

    if (id === 'permMultiplier') {
      this.permMultiplierLevel = Math.min(5, this.permMultiplierLevel + 1);
      this.multiplier = Math.min(12, Math.max(this.multiplier + 1, 1 + this.permMultiplierLevel));
      this.cb.onFirework();
      this.cb.onVo?.('coaster_tycoon');
      this.announce(
        `BASE MULTIPLIER ${1 + this.permMultiplierLevel}X!`,
        `ACTIVE MULTIPLIER NOW ${this.multiplier}X • PERSISTS ALL RUN!`,
        '#fde047'
      );
      return true;
    }

    if (id === 'fireworksFrenzy') {
      this.fireworksFrenzyCount++;
      this.setParkStatus('open_late', false);
      this.parkStatusTimer = 35.0;
      this.ballSaveTimer = Math.max(this.ballSaveTimer, 12.0);
      this.cb.onSfx('firework', 0.9);
      this.cb.onFirework();
      this.cb.onFirework();
      this.cb.onFirework();
      this.cb.onVo?.('open_late');
      this.announce(
        'FIREWORKS FRENZY — OPEN LATE!',
        '35s OF 2X POINTS EVERYWHERE + 12s BALL SAVE!',
        '#ff5ec4'
      );
      return true;
    }

    if (id === 'extraBall') {
      this.extraBallsPurchased++;
      this.lives++;
      this.ballSaveTimer = Math.max(this.ballSaveTimer, 10.0);
      this.cb.onSfx('firework', 0.75);
      this.cb.onFirework();
      this.cb.onVo?.('extra_ball');
      this.announce(
        'EXTRA BALL AWARDED!',
        `LIVES NOW ${this.lives} • +10s BALL SAVE ACTIVE!`,
        '#34d399'
      );
      return true;
    }

    if (id === 'parkExpansion') {
      this.parkExpansionLevel++;
      this.addScore(25000);
      this.cb.onSfx('firework', 0.85);
      this.cb.onFirework();
      this.cb.onFirework();
      this.cb.onVo?.('jackpot');
      this.announce(
        `PARK EXPANSION LV ${this.parkExpansionLevel}!`,
        `+25,000 MEGA-JACKPOT • +${this.parkExpansionLevel * 15}% ALL-TABLE SCORE!`,
        '#38e8ff'
      );
      return true;
    }

    this.tycoonUpgrades[id] = true;
    if (id === 'kickbackShield') {
      this.kickbackLeftArmed = true;
      this.kickbackRightArmed = true;
      this.kickbackLeftRearmTimer = 0;
      this.kickbackRightRearmTimer = 0;
    } else if (id === 'magnetLift') {
      this.ballSaveTimer = Math.max(this.ballSaveTimer, 10.0);
    }

    this.cb.onVo?.('coaster_tycoon');
    this.announce(`TYCOON UNLOCKED: ${item.name.toUpperCase()}!`, item.tagline.toUpperCase(), item.accentHex);
    return true;
  }

  public getBoardingRideName(): string | null {
    for (const b of this.balls) {
      if (!b.active || b.heldAt === 'none') continue;
      if (b.heldAt === 'droptower') return 'SKY-PLUNGE DROP TOWER';
      if (b.heldAt === 'manor') return 'PHANTOM CREST MANOR';
      if (b.heldAt === 'carRide') return 'GRAND BLVD CAR RIDE';
      if (b.heldAt === 'logFlume') return "NEPTUNE'S LOG FLUME";
      if (b.heldAt === 'safariCruise') return 'SAFARI BOAT CRUISE';
    }
    return null;
  }

  private getLockGoalForStage(locked: number): number {
    if (locked <= 0) return 2;
    if (locked === 1) return 4;
    return 6;
  }

  private getLockWindowForStage(locked: number): number {
    if (locked <= 0) return 18.0;
    if (locked === 1) return 15.0;
    return 12.0;
  }

  private advanceLockQualification(points: number, sourceLabel: string): void {
    if (this.mode !== 'afternoon' || this.trapDoorOpen) return;
    this.lockGoal = this.getLockGoalForStage(this.lockedBalls);
    this.lockProgress = Math.min(this.lockGoal, this.lockProgress + points);
    if (this.lockProgress >= this.lockGoal) {
      this.trapDoorOpen = true;
      this.lockWindowTimer = this.getLockWindowForStage(this.lockedBalls);
      const lockNum = this.lockedBalls + 1;
      this.cb.onSfx('ball_lock', 0.72);
      this.cb.onVo?.('lock_lit');
      this.cb.onBurst(ATTRACTIONS.funhouse.x, 0.7, ATTRACTIONS.funhouse.z, 0xfacc15, 18);
      this.announce(
        lockNum >= this.locksRequired ? 'FINAL LOCK LIT!' : `LOCK ${lockNum} LIT!`,
        `SHOOT MIRAGE FUNHOUSE (${Math.round(this.lockWindowTimer)}s WINDOW)`,
        '#facc15'
      );
    } else if (sourceLabel) {
      const rem = this.lockGoal - this.lockProgress;
      this.lastCallout = `${sourceLabel} • ${rem} MORE TO OPEN LOCK`;
    }
  }

  public getLockObjectiveText(): string {
    if (this.mode === 'fright_night') return 'FRIGHT NIGHT MULTIBALL ACTIVE!';
    if (this.mode === 'graduate_day') return 'GRADUATE DAY MULTIBALL ACTIVE!';
    if (this.mode === 'tycoon_rush') return 'VIP COASTER RUSH 4-BALL ACTIVE!';
    if (this.trapDoorOpen) {
      return `SHOOT FUNHOUSE LOCK (${Math.ceil(this.lockWindowTimer)}s)`;
    }
    const rem = Math.max(0, this.lockGoal - this.lockProgress);
    const lockNum = this.lockedBalls + 1;
    return `LOCK ${lockNum}/${this.locksRequired}: HIT RAMPS/SHOPS (${this.lockProgress}/${this.lockGoal}, ${rem} LEFT)`;
  }

  public isRideClosed(rideId: ParkRideId): boolean {
    if (this.tycoonUpgrades.weatherDome) return false;
    return this.parkStatus === 'storm' && OUTDOOR_RIDE_IDS.has(rideId);
  }

  public getRideStatusMultiplier(rideId: ParkRideId): number {
    if (this.parkStatus === 'open_late') return 2;
    if (this.parkStatus === 'storm' && (this.tycoonUpgrades.weatherDome || !OUTDOOR_RIDE_IDS.has(rideId))) return 2;
    return 1;
  }

  public getCoasterUpgradeTier(): number {
    let count = 0;
    if (this.tycoonUpgrades.fastPass) count++;
    if (this.tycoonUpgrades.goldenBumpers) count++;
    if (this.tycoonUpgrades.kickbackShield) count++;
    if (this.tycoonUpgrades.magnetLift) count++;
    if (this.tycoonUpgrades.coasterOverdrive) count += 2;
    if (this.tycoonUpgrades.weatherDome) count++;
    count += this.permMultiplierLevel;
    count += this.parkExpansionLevel * 2;
    if (count >= 6) return 4;
    if (count >= 4) return 3;
    if (count >= 2) return 2;
    if (count >= 1) return 1;
    return 0;
  }

  public getActiveBallColor(): { main: number; emissive: number; trail: number; hex: string } {
    if (this.mode === 'tycoon_rush') {
      return { main: 0xfef3c7, emissive: 0xd97706, trail: 0xfde047, hex: '#fde047' }; // VIP Gold
    }
    if (this.mode === 'fright_night') {
      return { main: 0xd1fae5, emissive: 0x10b981, trail: 0x6ee7b7, hex: '#34d399' }; // Spectral Mint
    }
    if (this.mode === 'graduate_day') {
      return { main: 0xfef9c3, emissive: 0xd97706, trail: 0xfde047, hex: '#fde047' }; // Sunburst Gold
    }
    if (this.parkStatus === 'open_late') {
      return { main: 0xfce7f3, emissive: 0xec4899, trail: 0xf472b6, hex: '#ff5ec4' }; // Electric Pink
    }
    if (this.parkStatus === 'storm') {
      return { main: 0xe0f2fe, emissive: 0x38bdf8, trail: 0x7dd3fc, hex: '#67e8f9' }; // Crisp Cyan
    }
    if (this.parkStatus === 'sunset') {
      return { main: 0xffedd5, emissive: 0xea580c, trail: 0xfdba74, hex: '#ff8a4c' }; // Warm Coral
    }
    return { main: 0xe2e8f0, emissive: 0x94a3b8, trail: 0xe2e8f0, hex: '#e2e8f0' }; // Crisp Chrome Silver default
  }

  public setParkStatus(status: ParkStatus, announceChange = true): void {
    this.parkStatus = status;
    this.stormIndoorHits = 0;
    if (status === 'sunset') {
      this.parkStatusTimer = 26.0;
      if (announceChange) {
        this.cb.onSfx('shop_chime', 0.65);
        this.announce(
          'GOLDEN SUNSET OVER EVOLAND!',
          'ALL 18 RIDES OPEN • WARM EVENING GLOW!',
          '#fb923c'
        );
      }
    } else if (status === 'storm') {
      this.parkStatusTimer = 22.0;
      this.lightningFlash = 0.85;
      this.lightningCooldown = 2.8;
      if (announceChange) {
        this.cb.onSfx('thunder', 0.72);
        this.cb.onVo?.('thunderstorm');
        this.cb.onShake(0.22);
        this.announce(
          'THUNDERSTORM ROLLING IN!',
          'OUTDOOR RIDES CLOSED • INDOOR RIDES 2X STORM BONUS!',
          '#818cf8'
        );
      }
    } else if (status === 'open_late') {
      this.parkStatusTimer = 26.0;
      if (announceChange) {
        this.cb.onSfx('crowd_cheer', 0.85);
        this.cb.onSfx('firework', 0.6);
        this.cb.onFirework();
        this.cb.onVo?.('open_late');
        this.announce(
          'OPEN LATE — EXTENDED HOURS!',
          'ALL 18 RIDES OPEN • 2X POINTS EVERYWHERE!',
          '#ff5ec4'
        );
      }
    } else {
      this.parkStatusTimer = 0;
      this.parkCycleTimer = 30.0;
      if (announceChange) {
        this.announce('CLEAR SKIES OVER EVOLAND!', 'ALL PARK RIDES OPEN!', '#38e8ff');
      }
    }
  }

  private recordStormIndoorHit(x: number, z: number): void {
    if (this.parkStatus !== 'storm') return;
    this.stormIndoorHits++;
    if (this.stormIndoorHits >= 3) {
      this.addScore(8000);
      this.cb.onBurst(x, 1.0, z, 0xfde047, 26);
      this.cb.onSfx('crowd_cheer', 0.9);
      this.cb.onVo?.('open_late');
      this.setParkStatus('open_late', false);
      this.announce(
        'STORM CLEARED! +8,000',
        'PARK STAYS OPEN LATE • ALL 18 RIDES 2X!',
        '#ff5ec4'
      );
    }
  }

  private awardRainCheck(rideName: string, x: number, z: number): void {
    this.addScore(1500);
    this.cb.onSfx('spinner', 0.55);
    this.cb.onBurst(x, 0.7, z, 0xf59e0b, 12);
    this.announce(`${rideName} CLOSED (STORM)`, 'RAIN CHECK +1,500 • HIT INDOOR RIDES FOR 2X!', '#fbbf24');
  }

  public spawnBallInPlunger(): BallState {
    const ball: BallState = {
      id: this.nextBallId++,
      x: TABLE.plungerX,
      y: TABLE.ballRadius,
      z: TABLE.plungerRestZ,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: TABLE.ballRadius,
      active: true,
      inPlunger: true,
      onRampId: null,
      rampT: 0,
      rampSpeed: 0,
      onTunnelId: null,
      tunnelT: 0,
      tunnelCooldown: 0,
      heldAt: 'none',
      holdTimer: 0,
      holdDuration: 0,
      colorOverride: null,
      colorOverrideTimer: 0,
      trail: [],
    };
    this.balls.push(ball);
    return ball;
  }

  public spawnFreeBall(x: number, z: number, vx: number, vz: number): BallState {
    const ball: BallState = {
      id: this.nextBallId++,
      x,
      y: TABLE.ballRadius,
      z,
      vx,
      vy: 0,
      vz,
      radius: TABLE.ballRadius,
      active: true,
      inPlunger: false,
      onRampId: null,
      rampT: 0,
      rampSpeed: 0,
      onTunnelId: null,
      tunnelT: 0,
      tunnelCooldown: 0,
      heldAt: 'none',
      holdTimer: 0,
      holdDuration: 0,
      colorOverride: null,
      colorOverrideTimer: 0,
      trail: [],
    };
    this.balls.push(ball);
    return ball;
  }

  public beginPlungerHold(): void {
    this.plungerHeld = true;
    this.plungerHoldTime = 0;
  }

  public launchPlunger(powerOverride?: number): boolean {
    let plungerBall = this.balls.find((b) => b.active && b.inPlunger);
    // Fallback: if a ball is sitting in the lower shooter lane, re-seat & launch it
    if (!plungerBall) {
      plungerBall = this.balls.find(
        (b) => b.active && !b.onRampId && b.heldAt === 'none' && b.x > TABLE.plungerDividerX + 0.1 && b.z > TABLE.plungerRestZ - 1.5
      );
    }
    if (!plungerBall) {
      this.plungerCharge = 0;
      this.plungerHeld = false;
      this.plungerHoldTime = 0;
      return false;
    }

    // Quick tap (< 0.20s) fires a crisp, reliable auto-launch; holding lets you dial color-coded zones
    const manualCharge = this.plungerCharge;
    const isManualHold = powerOverride !== undefined || this.plungerHoldTime >= 0.2;
    const p =
      powerOverride !== undefined
        ? THREE.MathUtils.clamp(powerOverride, 0.35, 1.0)
        : this.plungerHoldTime < 0.2
        ? 0.78
        : 0.35 + manualCharge * 0.65;

    const launchSpeed = 29.0 + p * 8.0;
    plungerBall.x = TABLE.plungerX;
    plungerBall.z = Math.min(plungerBall.z, TABLE.plungerRestZ);
    plungerBall.vx = 0;
    plungerBall.vz = -launchSpeed;
    plungerBall.inPlunger = false;

    // Open Color-Coded Skill Shot window!
    this.skillShotTimer = SKILL_SHOT.windowSeconds;
    this.skillShotLaneIndex = (this.skillShotsHit + (4 - this.lives)) % 3;
    const meterVal = powerOverride !== undefined ? powerOverride : manualCharge;
    const zone = isManualHold ? getSkillShotZone(meterVal) : 'good';
    this.skillShotSweetSpotPending = isManualHold && zone === 'perfect';
    this.skillShotGoodPending = isManualHold && zone === 'good';

    this.plungerCharge = 0;
    this.plungerHeld = false;
    this.plungerHoldTime = 0;
    this.ballSaveTimer = Math.max(this.ballSaveTimer, this.tycoonUpgrades.magnetLift ? 18.0 : 10.0);
    this.cb.onSfx('plunger', 0.85);
    this.cb.onVo?.('lets_ride');
    const burstColor = this.skillShotSweetSpotPending
      ? 0x4ade80
      : this.skillShotGoodPending
      ? 0x38e8ff
      : 0xfb923c;
    this.cb.onBurst(
      plungerBall.x,
      0.5,
      plungerBall.z,
      burstColor,
      this.skillShotSweetSpotPending ? 24 : 14
    );

    if (!this.skillShotSweetSpotPending && !this.skillShotGoodPending) {
      const targetLetter = this.evoLetters[this.skillShotLaneIndex]?.letter ?? 'V';
      this.announce('SKILL SHOT ACTIVE!', `HIT PULSING "${targetLetter}" LANE AT TOP!`, '#fde047');
    }
    return true;
  }

  private awardSkillShot(reason: string, x: number, z: number): void {
    if (this.skillShotTimer <= 0) return;
    this.skillShotTimer = 0;
    this.skillShotSweetSpotPending = false;
    this.skillShotGoodPending = false;
    this.skillShotsHit++;
    this.multiplier = Math.min(8, this.multiplier + 1);
    this.addScore(SKILL_SHOT.perfectPoints);
    const cap = this.earnTycoonCapital(40);
    this.advanceLockQualification(1, 'SKILL SHOT');
    this.cb.onSfx('crowd_cheer', 0.82);
    this.cb.onSfx('shop_chime', 0.9);
    this.cb.onVo?.('skill_shot');
    this.cb.onBurst(x, 0.9, z, 0x4ade80, 26, 'jackpot');
    this.cb.onBurst(x, 0.9, z, 0xfde047, 16, 'confetti');
    this.cb.onShake(0.32);
    this.cb.onHaptic?.('skill_shot', 1.0);
    this.announce(
      'PERFECT SKILL SHOT! +10,000',
      `${reason} • +$${cap} CAPITAL & ${this.multiplier}X!`,
      '#4ade80'
    );
  }

  private awardGoodPlunge(x: number, z: number): void {
    if (!this.skillShotGoodPending) return;
    this.skillShotGoodPending = false;
    this.addScore(SKILL_SHOT.goodPoints);
    this.cb.onSfx('shop_chime', 0.8);
    this.cb.onBurst(x, 0.8, z, 0x38e8ff, 18, 'confetti');
    this.cb.onShake(0.14);
    this.cb.onHaptic?.('drop_target', 0.8);
    const targetLetter = this.evoLetters[this.skillShotLaneIndex]?.letter ?? 'V';
    this.announce(
      'GOOD PLUNGE! +4,000',
      `HIT PULSING "${targetLetter}" LANE FOR +10,000 SKILL SHOT!`,
      '#38e8ff'
    );
  }

  public markRideCompleted(rideId: ParkRideId): void {
    if (this.ridesCompleted.has(rideId)) return;
    this.ridesCompleted.add(rideId);
    if (this.ridesCompleted.size >= PARK_RIDES.length) {
      this.parkChampionCount++;
      this.multiplier = Math.min(8, this.multiplier + 2);
      this.addScore(50000);
      this.earnTycoonCapital(150);
      this.cb.onSfx('crowd_cheer', 1.0);
      this.cb.onSfx('firework', 0.9);
      this.cb.onVo?.('park_champion');
      this.cb.onFirework();
      this.cb.onFirework();
      this.cb.onBurst(0, 1.4, -2.0, 0xfde047, 28, 'jackpot');
      this.cb.onShake(0.55);
      this.cb.onHaptic?.('jackpot', 1.2);
      this.announce(
        'GRAND PARK CHAMPION! +50,000',
        `ALL ${PARK_RIDES.length} EVOLAND RIDES CONQUERED! • ${this.multiplier}X`,
        '#fde047'
      );
    }
  }

  private advanceMultiplierForEvo(): void {
    if (this.multiplier < 2) this.multiplier = 2;
    else if (this.multiplier < 3) this.multiplier = 3;
    else if (this.multiplier < 5) this.multiplier = 5;
    else this.multiplier = Math.min(8, this.multiplier + 1);
  }

  public hitEvoLetter(letter: 'E' | 'V' | 'O'): void {
    const idx = this.evoLetters.findIndex((e) => e.letter === letter);
    if (idx < 0) return;
    this.triggerEvoLetter(idx);
  }

  private triggerEvoLetter(idx: number): void {
    const evo = this.evoLetters[idx];
    if (!evo) return;

    evo.cooldown = 0.65;
    evo.hitFlash = 1.0;

    // Check if this hit nails the active Skill Shot lane!
    const isSkillShotLane = this.skillShotTimer > 0 && idx === this.skillShotLaneIndex;
    if (isSkillShotLane) {
      this.awardSkillShot(`TOP "${evo.letter}" LANE BULLSEYE`, evo.x, evo.z);
    }

    const wasLit = evo.lit;
    evo.lit = true;
    this.addScore(wasLit ? 500 : 1500);
    this.cb.onSfx('shop_chime', wasLit ? 0.55 : 0.82);
    this.cb.onBurst(evo.x, 0.7, evo.z, evo.color, wasLit ? 10 : 18, wasLit ? 'spark' : 'confetti');

    // Check E-V-O completion!
    if (this.evoResetTimer <= 0 && this.evoLetters.every((e) => e.lit)) {
      this.evoCompletions++;
      this.lastEvoCompleteTime = this.elapsedTime;
      this.evoFlashTimer = 2.8;
      this.evoResetTimer = 2.8;
      this.advanceMultiplierForEvo();
      this.addScore(15000);
      const cap = this.earnTycoonCapital(45);
      this.cb.onSfx('crowd_cheer', 0.9);
      this.cb.onSfx('firework', 0.75);
      this.cb.onVo?.('evo_lit');
      this.cb.onFirework();
      this.cb.onShake(0.38);
      this.cb.onHaptic?.('jackpot', 1.0);
      for (const e of this.evoLetters) {
        e.hitFlash = 1.0;
        this.cb.onBurst(e.x, 0.85, e.z, e.color, 20, 'jackpot');
      }
      const isNight = this.parkStatus === 'open_late' || this.mode === 'fright_night';
      if (isNight && !this.discoveredEasterEggs.has('midnight_finale')) {
        this.triggerEasterEgg('midnight_finale');
      } else if (this.parkStatus === 'storm') {
        this.setParkStatus('open_late', false);
        this.announce(
          'E-V-O CLEARED THE STORM! +15,000',
          `OPEN LATE 2X • +$${cap} CAPITAL • ${this.multiplier}X!`,
          '#ff5ec4'
        );
      } else {
        this.announce(
          'E-V-O COMPLETE! +15,000',
          `BACKGLASS LIT • +$${cap} CAPITAL • ${this.multiplier}X!`,
          '#fde047'
        );
      }
      this.advanceLockQualification(1, 'E-V-O');
    } else if (!wasLit && !isSkillShotLane) {
      const litCount = this.evoLetters.filter((e) => e.lit).length;
      this.announce(`"${evo.letter}" LIT ON BACKGLASS!`, `E-V-O ${litCount}/3 • +1,500`, '#5eead4');
    }
  }

  private shiftEvoLetters(dir: -1 | 1): void {
    if (this.evoResetTimer > 0) return;
    const prev = this.evoLetters.map((e) => e.lit);
    if (dir < 0) {
      // Shift left: E <- V <- O <- E
      this.evoLetters[0].lit = prev[1];
      this.evoLetters[1].lit = prev[2];
      this.evoLetters[2].lit = prev[0];
    } else {
      // Shift right: E -> V -> O -> E
      this.evoLetters[0].lit = prev[2];
      this.evoLetters[1].lit = prev[0];
      this.evoLetters[2].lit = prev[1];
    }
  }

  public triggerDropTower(): void {
    const ball = this.balls.find((b) => b.active && !b.inPlunger && !b.onRampId && b.heldAt === 'none');
    if (ball) {
      this.captureBallInDropTower(ball);
    } else {
      const spawned = this.spawnFreeBall(ATTRACTIONS.dropTower.x, ATTRACTIONS.dropTower.z, 0, 0);
      this.captureBallInDropTower(spawned);
    }
  }

  private captureBallInDropTower(b: BallState): void {
    // 1.95s Ride Queue Boarding + Magnet Lift + Drop breather
    b.heldAt = 'droptower';
    b.holdDuration = 1.95;
    b.holdTimer = 1.95;
    b.holdPulseTimer = 0.42;
    b.x = ATTRACTIONS.dropTower.x;
    b.z = ATTRACTIONS.dropTower.z;
    b.y = b.radius;
    b.vx = 0;
    b.vz = 0;
    this.dropTowerActive = true;
    this.dropTowerCount++;
    this.dropTowerCooldown = 5.5;
    this.dropTowerProgress = 0;
    this.dropTowerFlash = 1.0;
    this.cb.onSfx('queue_board', 0.8);
    this.cb.onSfx('ball_lock', 0.72);
    this.cb.onRideVo?.('dropTower');
    this.cb.onBurst(b.x, 0.7, b.z, 0xff6b5b, 18);
    this.announce('SKY-PLUNGE BOARDING!', 'RIDE QUEUE HOLD — LIFTING IN 3, 2, 1...', '#ff8a75');
  }

  public nudge(dirX: number, dirZ = -1): void {
    if (this.screen !== 'playing' || this.nudgeCooldown > 0) return;
    this.nudgeCooldown = 0.45;
    this.recordSecretInput('N');
    for (const b of this.balls) {
      if (!b.active || b.inPlunger || b.onRampId || b.heldAt !== 'none') continue;
      b.vx += dirX * 3.4;
      b.vz += dirZ * 2.2;
    }
    this.cb.onShake(0.28);
    this.cb.onSfx('flipper', 0.4);
    this.cb.onHaptic?.('nudge', 0.9);
  }

  public triggerCarRide(capturingBall?: BallState): void {
    if (this.carRideActive) return;
    if (this.isRideClosed('carRide')) {
      this.carRideCooldown = 2.0;
      this.awardRainCheck('GRAND BLVD CAR', ATTRACTIONS.carRide.triggerX, ATTRACTIONS.carRide.triggerZ);
      return;
    }
    this.carRideActive = true;
    this.carRideT = 0;
    this.carRideCount++;
    this.carRideCooldown = 4.5;
    const statusMult = this.getRideStatusMultiplier('carRide');
    const bonus = 4000 * this.carRideCount * statusMult;
    this.addScore(bonus);
    const cap = this.earnTycoonCapital(35);

    // 1.55s Ride Queue Hold at Grand Boulevard Car Ride station for natural pacing breather
    const b =
      capturingBall ??
      this.balls.find((ball) => ball.active && !ball.inPlunger && !ball.onRampId && ball.heldAt === 'none');
    if (b) {
      b.heldAt = 'carRide';
      b.holdDuration = 1.55;
      b.holdTimer = 1.55;
      b.holdPulseTimer = 0.4;
      b.x = ATTRACTIONS.carRide.triggerX;
      b.z = ATTRACTIONS.carRide.triggerZ;
      b.y = b.radius;
      b.vx = 0;
      b.vz = 0;
    }

    this.cb.onSfx('queue_board', 0.78);
    this.cb.onSfx('car_ride', 0.85);
    this.cb.onSfx('crowd_cheer', 0.55);
    this.cb.onRideVo?.('carRide');
    this.cb.onBurst(ATTRACTIONS.carRide.triggerX, 0.9, ATTRACTIONS.carRide.triggerZ, 0x22d3ee, 18, 'confetti');
    this.cb.onShake(0.18);
    this.cb.onHaptic?.('ramp', 0.8);
    this.announce(
      'GRAND BLVD CAR BOARDING!',
      `${statusMult > 1 ? 'OPEN LATE 2X • ' : ''}+${bonus.toLocaleString()} • +$${cap} CAPITAL`,
      '#38e8ff'
    );
    this.advanceLockQualification(1, 'CAR RIDE');
    this.markRideCompleted('carRide');
  }

  public triggerMultiball(mode: 'fright_night' | 'graduate_day' | 'tycoon_rush', reason?: string): void {
    this.mode = mode;
    this.modeTimer = mode === 'tycoon_rush' ? 38.0 : 34.0;
    this.lockedBalls = 0;
    this.trapDoorOpen = false;
    this.lockWindowTimer = 0;
    this.lockProgress = 0;
    this.lockGoal = this.getLockGoalForStage(0);
    this.manorSeals = 0;
    this.ballSaveTimer = this.tycoonUpgrades.magnetLift ? 24.0 : 16.0;
    this.multiplier = mode === 'tycoon_rush' ? 4 : mode === 'graduate_day' ? 3 : 2;

    // Dramatic Freeze & 3-2-1 Launch Sequence!
    this.multiballCountdownActive = true;
    this.multiballCountdownTimer = 2.7; // 0.9s each for 3, 2, 1
    this.multiballCountdownNumber = 3;
    this.multiballCountdownMode = mode;
    this.multiballCountdownReason =
      reason ??
      (mode === 'tycoon_rush'
        ? 'SECRET TYCOON ATTRACTION — 4-BALL VIP COASTER RUSH!'
        : mode === 'fright_night'
        ? 'PHANTOM CREST MANOR UNSEALED (3/3)!'
        : '3 BALLS LOCKED AT MIRAGE FUNHOUSE!');
    this.savedBallVelocities.clear();

    const burstColor = mode === 'tycoon_rush' ? 0x5eead4 : mode === 'graduate_day' ? 0xfde047 : 0xa78bfa;

    // Freeze all existing active balls in place (unholding any ball currently inside manor/trapdoor/queue)
    for (const b of this.balls) {
      if (!b.active) continue;
      if (b.heldAt === 'manor') {
        b.heldAt = 'none';
        b.x = ATTRACTIONS.manor.scoopX + 0.25;
        b.z = ATTRACTIONS.manor.scoopZ + 1.15;
        b.y = b.radius;
        this.savedBallVelocities.set(b.id, { vx: 4.5, vz: 10.5 });
      } else if (b.heldAt === 'trapdoor' || b.heldAt === 'carRide' || b.heldAt === 'droptower' || b.heldAt === 'logFlume' || b.heldAt === 'safariCruise') {
        b.heldAt = 'none';
        b.y = b.radius;
        this.dropTowerActive = false;
        this.dropTowerProgress = 0;
        b.x = ATTRACTIONS.funhouse.x;
        b.z = ATTRACTIONS.funhouse.z + 0.85;
        this.savedBallVelocities.set(b.id, { vx: -4.2, vz: -9.5 });
      } else if (b.inPlunger) {
        b.inPlunger = false;
        b.x = ATTRACTIONS.funhouse.x;
        b.z = ATTRACTIONS.funhouse.z + 0.85;
        b.y = b.radius;
        this.savedBallVelocities.set(b.id, { vx: -4.2, vz: -9.5 });
      } else {
        const spd = Math.hypot(b.vx, b.vz);
        if (spd < 4.5) {
          this.savedBallVelocities.set(b.id, { vx: b.x < 0 ? 4.2 : -4.2, vz: -8.5 });
        } else {
          this.savedBallVelocities.set(b.id, { vx: b.vx, vz: b.vz });
        }
      }
      b.vx = 0;
      b.vz = 0;
      b.vy = 0;
      this.cb.onBurst(b.x, 0.85, b.z, burstColor, 20, 'jackpot');
    }

    // Spawn extra multiball balls visibly staged on the playfield, frozen until "GO!"
    const targetBalls = mode === 'tycoon_rush' ? 4 : 3;
    let activeCount = this.balls.filter((b) => b.active).length;
    const spawnOffsets =
      mode === 'tycoon_rush'
        ? [
            { x: ATTRACTIONS.funhouse.x - 1.0, z: ATTRACTIONS.funhouse.z + 0.85, vx: -6.2, vz: -9.6 },
            { x: ATTRACTIONS.funhouse.x + 1.0, z: ATTRACTIONS.funhouse.z + 0.85, vx: 6.4, vz: -9.2 },
            { x: ATTRACTIONS.funhouse.x - 0.5, z: ATTRACTIONS.funhouse.z - 0.9, vx: -3.2, vz: -10.8 },
            { x: ATTRACTIONS.funhouse.x + 0.5, z: ATTRACTIONS.funhouse.z - 0.9, vx: 3.4, vz: -10.4 },
          ]
        : mode === 'fright_night'
        ? [
            { x: ATTRACTIONS.manor.scoopX + 0.9, z: ATTRACTIONS.manor.scoopZ + 1.35, vx: 5.5, vz: 9.2 },
            { x: ATTRACTIONS.funhouse.x - 0.7, z: ATTRACTIONS.funhouse.z + 0.7, vx: -5.2, vz: -9.5 },
            { x: ATTRACTIONS.funhouse.x + 0.7, z: ATTRACTIONS.funhouse.z + 0.7, vx: 5.8, vz: -8.8 },
          ]
        : [
            { x: ATTRACTIONS.funhouse.x - 0.85, z: ATTRACTIONS.funhouse.z + 0.75, vx: -5.8, vz: -9.8 },
            { x: ATTRACTIONS.funhouse.x + 0.85, z: ATTRACTIONS.funhouse.z + 0.75, vx: 6.2, vz: -9.0 },
            { x: ATTRACTIONS.funhouse.x, z: ATTRACTIONS.funhouse.z - 0.85, vx: -2.8, vz: -10.5 },
          ];
    let idx = 0;
    while (activeCount < targetBalls && idx < spawnOffsets.length) {
      const s = spawnOffsets[idx++];
      const nb = this.spawnFreeBall(s.x, s.z, 0, 0);
      this.savedBallVelocities.set(nb.id, { vx: s.vx, vz: s.vz });
      this.cb.onBurst(s.x, 0.85, s.z, burstColor, 22, 'jackpot');
      activeCount++;
    }

    // Celebratory trigger audio + first countdown beat ("3")
    this.cb.onSfx('countdown_3', 0.9);
    if (mode === 'tycoon_rush') {
      this.cb.onSfx('firework', 0.9);
      this.cb.onVo?.('vip_rush');
      this.cb.onFirework();
      this.cb.onFirework();
      this.announce('VIP COASTER RUSH 4-BALL!', 'GET READY — LAUNCHING IN 3, 2, 1...', '#5eead4');
    } else if (mode === 'fright_night') {
      this.cb.onSfx('spooky_manor', 0.9);
      this.cb.onVo?.('fright_night');
      this.announce('FRIGHT NIGHT MULTIBALL!', 'GET READY — LAUNCHING IN 3, 2, 1...', '#c4b5fd');
    } else {
      this.cb.onSfx('firework', 0.85);
      this.cb.onVo?.('graduate_day');
      this.cb.onFirework();
      this.announce('GRADUATE DAY MULTIBALL!', 'GET READY — LAUNCHING IN 3, 2, 1...', '#fde047');
    }
    this.cb.onShake(0.42);
    this.cb.onHaptic?.('multiball', 0.9);
  }

  private releaseMultiballCountdown(): void {
    this.multiballCountdownActive = false;
    this.multiballCountdownTimer = 0;
    this.multiballCountdownNumber = 0;

    const burstColor =
      this.multiballCountdownMode === 'tycoon_rush'
        ? 0x5eead4
        : this.multiballCountdownMode === 'graduate_day'
        ? 0xfde047
        : 0xa78bfa;
    for (const b of this.balls) {
      if (!b.active) continue;
      const saved = this.savedBallVelocities.get(b.id);
      if (saved) {
        b.vx = saved.vx;
        b.vz = saved.vz;
      } else {
        b.vx = (Math.random() - 0.5) * 9.0;
        b.vz = -9.5;
      }
      this.cb.onBurst(b.x, 0.9, b.z, burstColor, 24, 'jackpot');
    }
    this.savedBallVelocities.clear();

    this.cb.onSfx('countdown_go', 0.95);
    this.cb.onSfx('plunger', 0.75);
    this.cb.onSfx('crowd_cheer', 0.95);
    this.cb.onVo?.('multiball_ready');
    if (this.multiballCountdownMode === 'tycoon_rush') {
      this.cb.onSfx('firework', 0.9);
      this.cb.onFirework();
      this.cb.onFirework();
      this.announce('VIP COASTER RUSH GO!', '4 BALLS IN PLAY • 4X TYCOON JACKPOTS!', '#5eead4');
    } else if (this.multiballCountdownMode === 'graduate_day') {
      this.cb.onSfx('firework', 0.85);
      this.cb.onFirework();
      this.cb.onFirework();
      this.announce('GRADUATE DAY LAUNCH!', '3 BALLS IN PLAY • 3X JACKPOTS!', '#fde047');
    } else {
      this.cb.onSfx('spooky_manor', 0.75);
      this.announce('FRIGHT NIGHT LAUNCH!', '3 BALLS IN PLAY • 2X TWILIGHT SCORES!', '#c4b5fd');
    }
    this.cb.onShake(0.62);
    this.cb.onHaptic?.('multiball', 1.15);
  }

  private addScore(points: number): void {
    const expansionBoost = 1 + this.parkExpansionLevel * 0.15;
    const total = Math.round(points * this.multiplier * expansionBoost);
    this.score += total;
    if (this.score > this.highScore) {
      this.highScore = this.score;
    }
    this.cb.onScoreChanged();
  }

  private announce(text: string, subtext = '', color = '#38e8ff'): void {
    this.lastCallout = text;
    this.cb.onCallout(text, subtext, color);
  }

  public step(dt: number): void {
    this.elapsedTime += dt;

    // Ambient animated elements (always run even on title screen for living park!)
    const batSpeed = this.mode === 'fright_night' ? 3.4 : 1.8 + this.manorSeals * 0.65;
    this.batPhase += dt * batSpeed;
    this.batX = ATTRACTIONS.manor.pendulumPivotX + Math.sin(this.batPhase) * ATTRACTIONS.manor.pendulumAmplitude;
    this.batZ = ATTRACTIONS.manor.pendulumPivotZ + Math.abs(Math.cos(this.batPhase)) * 0.22;

    const boatSpeed = 0.055 + this.safariBoatBoost * 0.18;
    this.safariBoatT = (this.safariBoatT + dt * boatSpeed) % 1.0;
    this.safariBoatBoost = Math.max(0, this.safariBoatBoost - dt * 0.45);
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.2);

    if (this.carRideActive) {
      this.carRideT += dt * 0.24;
      if (this.carRideT >= 1.0) {
        this.carRideActive = false;
        this.carRideT = 0;
      }
    }
    if (this.carRideCooldown > 0) this.carRideCooldown = Math.max(0, this.carRideCooldown - dt);
    if (this.dropTowerCooldown > 0) this.dropTowerCooldown = Math.max(0, this.dropTowerCooldown - dt);
    if (this.nudgeCooldown > 0) this.nudgeCooldown = Math.max(0, this.nudgeCooldown - dt);
    if (this.funhouseBumpCooldown > 0) this.funhouseBumpCooldown = Math.max(0, this.funhouseBumpCooldown - dt);
    if (this.mysteryDuckCelebration > 0) this.mysteryDuckCelebration = Math.max(0, this.mysteryDuckCelebration - dt);
    if (this.evoFlashTimer > 0) this.evoFlashTimer = Math.max(0, this.evoFlashTimer - dt);
    if (this.evoResetTimer > 0) {
      this.evoResetTimer -= dt;
      if (this.evoResetTimer <= 0) {
        this.evoResetTimer = 0;
        for (const e of this.evoLetters) e.lit = false;
      }
    }

    // Animate & decay the 8 new playfield rides
    for (const ride of this.playfieldRides) {
      ride.hitFlash = Math.max(0, ride.hitFlash - dt * 3.0);
      if (ride.cooldown > 0) ride.cooldown = Math.max(0, ride.cooldown - dt);
      const closed = this.isRideClosed(ride.id);
      const baseSpeed =
        ride.id === 'ferrisWheel'
          ? 0.55
          : ride.id === 'monorail'
          ? 0.35
          : ride.id === 'swingShip'
          ? 1.5
          : ride.id === 'cometScrambler'
          ? 1.6
          : ride.id === 'bumperCars'
          ? 1.4
          : 0.9;
      const targetSpeed = closed ? baseSpeed * 0.15 : this.parkStatus === 'open_late' ? baseSpeed * 1.4 : baseSpeed;
      ride.animSpeed += (targetSpeed - ride.animSpeed) * Math.min(1, dt * 1.6);
      ride.animPhase += dt * ride.animSpeed;
    }

    // Decay visual flashes
    this.slingshotFlashL = Math.max(0, this.slingshotFlashL - dt * 5);
    this.slingshotFlashR = Math.max(0, this.slingshotFlashR - dt * 5);
    this.kickbackLeftFlash = Math.max(0, this.kickbackLeftFlash - dt * 3.5);
    this.kickbackRightFlash = Math.max(0, this.kickbackRightFlash - dt * 3.5);
    if (this.kickbackLeftCooldown > 0) this.kickbackLeftCooldown = Math.max(0, this.kickbackLeftCooldown - dt);
    if (this.kickbackRightCooldown > 0) this.kickbackRightCooldown = Math.max(0, this.kickbackRightCooldown - dt);
    if (!this.kickbackLeftArmed && this.kickbackLeftRearmTimer > 0) {
      this.kickbackLeftRearmTimer -= dt;
      if (this.kickbackLeftRearmTimer <= 0) {
        this.kickbackLeftRearmTimer = 0;
        this.kickbackLeftArmed = true;
      }
    }
    if (!this.kickbackRightArmed && this.kickbackRightRearmTimer > 0) {
      this.kickbackRightRearmTimer -= dt;
      if (this.kickbackRightRearmTimer <= 0) {
        this.kickbackRightRearmTimer = 0;
        this.kickbackRightArmed = true;
      }
    }
    this.dropTowerFlash = Math.max(0, this.dropTowerFlash - dt * 3.5);
    for (const f of this.flippers) {
      f.hitFlash = Math.max(0, f.hitFlash - dt * 7.2);
      f.recoil = Math.max(0, f.recoil - dt * 6.5);
    }
    for (const b of this.bumpers) b.hitFlash = Math.max(0, b.hitFlash - dt * 4.5);
    for (const s of this.shops) s.hitFlash = Math.max(0, s.hitFlash - dt * 3.5);
    for (const r of this.ramps) {
      r.hitFlash = Math.max(0, r.hitFlash - dt * 2.5);
      r.stuntFlash = Math.max(0, r.stuntFlash - dt * 1.9);
    }
    for (const e of this.evoLetters) {
      e.hitFlash = Math.max(0, e.hitFlash - dt * 3.5);
      if (e.cooldown > 0) e.cooldown = Math.max(0, e.cooldown - dt);
    }
    for (const t of this.dropTargets) {
      t.hitFlash = Math.max(0, t.hitFlash - dt * 4.0);
      const targetAnim = t.dropped ? 1 : 0;
      const rate = t.dropped ? 8.5 : 6.0;
      t.dropAnim += (targetAnim - t.dropAnim) * Math.min(1, dt * rate);
      if (Math.abs(targetAnim - t.dropAnim) < 0.005) t.dropAnim = targetAnim;
    }

    // Bank reset timers for cleared disappearing target banks
    for (const bankId of Object.keys(this.bankResetTimers)) {
      this.bankResetTimers[bankId] -= dt;
      if (this.bankResetTimers[bankId] <= 0) {
        delete this.bankResetTimers[bankId];
        for (const t of this.dropTargets) {
          if (t.bankId === bankId) {
            t.dropped = false;
            t.hitFlash = 1.0;
            this.cb.onBurst(t.x, 0.55, t.z, t.color, 8);
          }
        }
        this.cb.onSfx('shop_chime', 0.55);
      }
    }

    // Spinners decay back to gentle theme-park idle speed
    for (const sp of this.spinners) {
      sp.spinAngle += sp.spinVel * dt;
      const idleVel = sp.id === 'carousel' ? 1.1 : 1.35;
      if (Math.abs(sp.spinVel) > idleVel) {
        sp.spinVel *= Math.pow(0.45, dt);
        if (Math.abs(sp.spinVel) < idleVel) {
          sp.spinVel = Math.sign(sp.spinVel || 1) * idleVel;
        }
      }
    }

    // Nighttime & Celebration fireworks timer (Graduate Day, VIP Coaster Rush, Open Late night, and Fright Night twilight)
    const isNightShow =
      this.mode === 'graduate_day' ||
      this.mode === 'tycoon_rush' ||
      this.mode === 'fright_night' ||
      (this.mode === 'afternoon' && this.parkStatus === 'open_late');
    if (isNightShow) {
      this.fireworkCooldown -= dt;
      if (this.fireworkCooldown <= 0) {
        if (this.mode === 'graduate_day' || this.mode === 'tycoon_rush') {
          this.fireworkCooldown = 0.72 + Math.random() * 0.6;
          this.cb.onFirework();
          this.cb.onSfx('firework', 0.44);
        } else if (this.parkStatus === 'open_late') {
          this.fireworkCooldown = 1.25 + Math.random() * 0.9;
          this.cb.onFirework();
          this.cb.onSfx('firework', 0.36);
        } else {
          // Fright Night twilight fireworks
          this.fireworkCooldown = 1.9 + Math.random() * 1.1;
          this.cb.onFirework();
          this.cb.onSfx('firework', 0.32);
        }
      }
    }

    if (this.screen !== 'playing') {
      return;
    }

    // Dynamic Park Weather & Time-of-Day cycle (pauses only during multiball)
    if (this.mode === 'afternoon') {
      if (this.parkStatus === 'normal') {
        const hasLaunchedBall = this.balls.some((b) => b.active && !b.inPlunger);
        if (hasLaunchedBall) {
          this.parkCycleTimer -= dt;
          if (this.parkCycleTimer <= 0) {
            this.setParkStatus('sunset', true);
          }
        }
      } else if (this.parkStatus === 'sunset') {
        this.parkStatusTimer -= dt;
        if (this.parkStatusTimer <= 0) {
          this.setParkStatus('storm', true);
        }
      } else if (this.parkStatus === 'storm') {
        this.parkStatusTimer -= dt;
        this.lightningCooldown -= dt;
        if (this.lightningCooldown <= 0) {
          this.lightningCooldown = 3.2 + Math.random() * 3.8;
          this.lightningFlash = 0.75 + Math.random() * 0.25;
        }
        if (this.parkStatusTimer <= 0) {
          // After the storm passes, the park stays Open Late so everyone can ride everything!
          this.setParkStatus('open_late', true);
        }
      } else if (this.parkStatus === 'open_late') {
        this.parkStatusTimer -= dt;
        if (this.parkStatusTimer <= 0) {
          this.setParkStatus('normal', true);
        }
      }
    }

    // Decay per-ball color splash override
    for (const b of this.balls) {
      if (b.colorOverrideTimer > 0) {
        b.colorOverrideTimer = Math.max(0, b.colorOverrideTimer - dt);
        if (b.colorOverrideTimer <= 0) b.colorOverride = null;
      }
    }

    // Skill Shot countdown window
    if (this.skillShotTimer > 0) {
      this.skillShotTimer = Math.max(0, this.skillShotTimer - dt);
      if (this.skillShotTimer <= 0) {
        this.skillShotSweetSpotPending = false;
        this.skillShotGoodPending = false;
      }
    }

    // Flipper audio triggers, hold-duration tracking & classic pinball E-V-O rollover lane-change!
    if (this.leftFlipperInput) {
      this.flipperHoldDuration.left += dt;
    }
    if (this.rightFlipperInput) {
      this.flipperHoldDuration.right += dt;
    }
    for (const [id, cd] of this.ballFlipperLaunchCooldown.entries()) {
      if (cd <= dt) this.ballFlipperLaunchCooldown.delete(id);
      else this.ballFlipperLaunchCooldown.set(id, cd - dt);
    }
    if (this.leftFlipperInput && !this.prevLeftFlipper) {
      this.cb.onSfx('flipper', 0.65);
      this.shiftEvoLetters(-1);
    }
    if (this.rightFlipperInput && !this.prevRightFlipper) {
      this.cb.onSfx('flipper', 0.65);
      this.shiftEvoLetters(1);
    }
    this.prevLeftFlipper = this.leftFlipperInput;
    this.prevRightFlipper = this.rightFlipperInput;

    // Plunger charging
    const hasPlungerBall = this.balls.some((b) => b.active && b.inPlunger);
    if (this.plungerHeld && hasPlungerBall) {
      this.plungerHoldTime += dt;
      this.plungerCharge = Math.min(1.0, this.plungerCharge + dt * 1.1);
    } else if (!this.plungerHeld && this.plungerCharge > 0.05 && hasPlungerBall) {
      this.launchPlunger();
    }

    // Dramatic Multiball Freeze & 3-2-1 Launch Sequence
    if (this.multiballCountdownActive) {
      this.multiballCountdownTimer -= dt;
      // Keep flippers responsive visually while balls stay frozen in place
      this.stepFlippers(dt);
      const nextNum = Math.max(0, Math.ceil(this.multiballCountdownTimer / 0.9));
      if (this.multiballCountdownTimer <= 0) {
        this.releaseMultiballCountdown();
      } else if (nextNum !== this.multiballCountdownNumber && nextNum >= 1 && nextNum <= 3) {
        this.multiballCountdownNumber = nextNum;
        this.cb.onSfx(nextNum === 2 ? 'countdown_2' : 'countdown_1', 0.9);
        const burstColor = this.multiballCountdownMode === 'graduate_day' ? 0xfde047 : 0xa78bfa;
        for (const b of this.balls) {
          if (b.active) this.cb.onBurst(b.x, 0.85, b.z, burstColor, 12);
        }
        this.cb.onShake(0.16);
      }
      return;
    }

    // Timers
    if (this.ballSaveTimer > 0) this.ballSaveTimer = Math.max(0, this.ballSaveTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
      }
    }

    // Multiball mode timer
    if (this.mode !== 'afternoon') {
      this.modeTimer -= dt;
      const activeCount = this.balls.filter((b) => b.active).length;
      if (this.modeTimer <= 0 || activeCount <= 1) {
        this.mode = 'afternoon';
        this.multiplier = 1;
        this.announce('SUNNY AFTERNOON RETURNS', 'COMPLETE RAMPS & SHOPS TO RE-QUALIFY LOCK', '#38bdf8');
      }
    }

    // Skill-based timed Funhouse Lock Window countdown
    if (this.trapDoorOpen && this.mode === 'afternoon') {
      this.lockWindowTimer -= dt;
      if (this.lockWindowTimer <= 0) {
        this.trapDoorOpen = false;
        this.lockWindowTimer = 0;
        this.lockProgress = Math.floor(this.lockGoal * 0.5);
        this.announce('LOCK WINDOW CLOSED!', 'RE-QUALIFY ON RAMPS OR SHOPS', '#ff8a75');
      }
    }

    // High-precision adaptive substepping paired with swept-capsule flipper CCD:
    // 12x (720Hz) whenever any flipper is moving OR any active ball is near a flipper, 8x (480Hz) otherwise.
    // At max speed (36 u/s), ball moves <= 0.05 units/substep (13% of ball radius), preventing tunneling at 3x lower CPU cost.
    const anyFlipperMoving = this.flippers.some((f) => {
      const target = (f.side === 'left' ? this.leftFlipperInput : this.rightFlipperInput) ? f.activeAngle : f.restAngle;
      return Math.abs(target - f.angle) > 0.0005 || Math.abs(f.angularVelocity) > 0.1;
    });
    const anyBallNearFlipper =
      !anyFlipperMoving &&
      this.balls.some((b) => {
        if (!b.active || b.inPlunger || b.onRampId || b.onTunnelId || b.heldAt !== 'none') return false;
        return this.flippers.some((f) => {
          const r = f.length + 1.8;
          const dx = b.x - f.pivotX;
          const dz = b.z - f.pivotZ;
          return dx * dx + dz * dz < r * r;
        });
      });
    const substeps = anyFlipperMoving || anyBallNearFlipper ? 12 : 8;
    const subDt = dt / substeps;
    for (let s = 0; s < substeps; s++) {
      this.stepFlippers(subDt);
      this.stepBalls(subDt);
      if (this.multiballCountdownActive) break;
    }

    // Decay tunnel flashes & ball tunnel cooldowns
    for (const tun of this.trainTunnels) {
      tun.hitFlash = Math.max(0, tun.hitFlash - dt * 2.5);
    }
    for (const b of this.balls) {
      if (b.tunnelCooldown > 0) b.tunnelCooldown = Math.max(0, b.tunnelCooldown - dt);
    }

    // Anti-stuck safeguard: if any free ball barely moves for 2.2s (and isn't cradled on a held flipper), gently free it
    for (const b of this.balls) {
      if (!b.active || b.inPlunger || b.onRampId || b.onTunnelId || b.heldAt !== 'none') {
        this.stuckTracker.delete(b.id);
        continue;
      }
      const holdingFlipper = (this.leftFlipperInput && b.z > 6.5 && b.x < 0) || (this.rightFlipperInput && b.z > 6.5 && b.x > -1);
      if (holdingFlipper) {
        this.stuckTracker.delete(b.id);
        continue;
      }
      const prev = this.stuckTracker.get(b.id);
      if (!prev) {
        this.stuckTracker.set(b.id, { x: b.x, z: b.z, time: 0 });
      } else {
        const moved = Math.hypot(b.x - prev.x, b.z - prev.z);
        if (moved > 0.18) {
          prev.x = b.x;
          prev.z = b.z;
          prev.time = 0;
        } else {
          prev.time += dt;
          if (prev.time >= 2.2) {
            const kickX = b.x < -0.5 ? 4.5 : -4.5;
            b.vx = kickX;
            b.vz = -5.5;
            prev.time = 0;
            this.cb.onBurst(b.x, 0.6, b.z, 0x38e8ff, 8);
          }
        }
      }
    }

    // Update trails once per visual step
    for (const b of this.balls) {
      if (!b.active) continue;
      b.trail.push({ x: b.x, y: b.y, z: b.z });
      if (b.trail.length > 12) b.trail.shift();
    }

    // Cleanup drained balls
    this.handleDrains();
  }

  private stepFlippers(dt: number): void {
    // Crisp, readable swing speed (~42ms full throw, ~36ms on double-tap power snap) for zero-tunneling contact
    const baseUpSpeed = 22.5;
    const downSpeed = 13.0;

    for (const f of this.flippers) {
      f.prevAngle = f.angle;
      const active = f.side === 'left' ? this.leftFlipperInput : this.rightFlipperInput;
      const target = active ? f.activeAngle : f.restAngle;
      const diff = target - f.angle;
      const upSpeed = this.flipperDoubleTapBoost[f.side] ? 26.0 : baseUpSpeed;
      const speed = active ? upSpeed : downSpeed;
      const maxStep = speed * dt;

      if (Math.abs(diff) <= maxStep) {
        f.angle = target;
      } else {
        f.angle += Math.sign(diff) * maxStep;
      }
      f.angularVelocity = (f.angle - f.prevAngle) / dt;

      const trig = this.flipperTrig.get(f.id);
      if (trig) {
        trig.prevCos = trig.cos;
        trig.prevSin = trig.sin;
        if (f.angle !== f.prevAngle) {
          trig.cos = Math.cos(f.angle);
          trig.sin = Math.sin(f.angle);
        }
      }
    }
  }

  private stepBalls(dt: number): void {
    for (const b of this.balls) {
      if (!b.active) continue;

      // Held in Ride Queue / Boarding (Haunted Manor, Drop Tower, Car Ride, Log Flume, Safari Boat, or Funhouse Trap Door)
      if (b.heldAt !== 'none') {
        b.holdTimer -= dt;
        // Subtle periodic boarding spark pulse so the player clearly sees the ball boarding in line
        if (b.heldAt !== 'trapdoor') {
          b.holdPulseTimer = (b.holdPulseTimer ?? 0.45) - dt;
          if (b.holdPulseTimer <= 0) {
            b.holdPulseTimer = 0.48;
            const pulseCol =
              b.heldAt === 'droptower'
                ? 0xff8a75
                : b.heldAt === 'manor'
                ? 0xc4b5fd
                : b.heldAt === 'carRide'
                ? 0x38e8ff
                : 0x2dd4bf;
            this.cb.onBurst(b.x, b.y + 0.25, b.z, pulseCol, 6, 'spark');
          }
        }
        if (b.heldAt === 'droptower') {
          const dur = Math.max(0.1, b.holdDuration);
          const frac = THREE.MathUtils.clamp(1 - b.holdTimer / dur, 0, 1);
          let hFrac = 0;
          if (frac < 0.22) {
            // Brief boarding-in-line pause at base before magnet lift engages
            hFrac = 0;
          } else if (frac < 0.64) {
            // Smooth electromagnetic climb to the summit
            const t = (frac - 0.22) / 0.42;
            hFrac = t * t * (3 - 2 * t);
          } else if (frac < 0.84) {
            // Dramatic suspense hover at the top!
            hFrac = 1.0 + Math.sin(this.elapsedTime * 36) * 0.02;
          } else {
            // Accelerating free-fall plunge!
            const dropT = (frac - 0.84) / 0.16;
            hFrac = Math.max(0, 1.0 - dropT * dropT);
          }
          this.dropTowerProgress = THREE.MathUtils.clamp(hFrac, 0, 1);
          b.x = ATTRACTIONS.dropTower.x;
          b.z = ATTRACTIONS.dropTower.z;
          b.y = b.radius + hFrac * (ATTRACTIONS.dropTower.maxHeight - b.radius);
        }
        if (b.holdTimer <= 0) {
          if (b.heldAt === 'manor') {
            b.heldAt = 'none';
            b.x = ATTRACTIONS.manor.scoopX + 0.2;
            b.z = ATTRACTIONS.manor.scoopZ + 1.1;
            b.y = b.radius;
            b.vx = 4.2 + (Math.random() - 0.5) * 2.0;
            b.vz = 11.5;
            this.cb.onSfx('plunger', 0.7);
            this.cb.onBurst(b.x, 0.7, b.z, 0x38e8ff, 14);
          } else if (b.heldAt === 'carRide') {
            b.heldAt = 'none';
            b.x = ATTRACTIONS.carRide.triggerX - 0.55;
            b.z = ATTRACTIONS.carRide.triggerZ + 0.75;
            b.y = b.radius;
            b.vx = -5.4 + (Math.random() - 0.5) * 1.4;
            b.vz = 8.4;
            this.cb.onSfx('plunger', 0.68);
            this.cb.onBurst(b.x, 0.75, b.z, 0x38e8ff, 16, 'confetti');
          } else if (b.heldAt === 'droptower') {
            b.heldAt = 'none';
            this.dropTowerActive = false;
            this.dropTowerProgress = 0;
            this.dropTowerFlash = 1.0;
            b.x = ATTRACTIONS.dropTower.x + 0.25;
            b.z = ATTRACTIONS.dropTower.z + 0.65;
            b.y = b.radius;
            b.vx = 5.6 + (Math.random() - 0.5) * 1.4;
            b.vz = 11.2;
            const statusMult = this.getRideStatusMultiplier('dropTower');
            const bonus = (8000 + Math.min(4, this.dropTowerCount - 1) * 2000) * statusMult;
            this.addScore(bonus);
            const cap = this.earnTycoonCapital(35);
            this.cb.onSfx('drop_tower', 0.88);
            this.cb.onSfx('crowd_cheer', 0.72);
            this.cb.onBurst(b.x, 0.85, b.z, 0xff6b5b, 26);
            this.cb.onBurst(b.x, 0.85, b.z, 0xfde047, 14);
            this.cb.onShake(0.3);
            this.announce(
              'SKY-PLUNGE DROP!',
              `${statusMult > 1 ? 'OPEN LATE 2X • ' : ''}+${Math.round(bonus * this.multiplier).toLocaleString()} • +$${cap} CAPITAL`,
              '#ff8a75'
            );
            this.advanceLockQualification(1, 'SKY-PLUNGE');
            this.markRideCompleted('dropTower');
          } else if (b.heldAt === 'logFlume' || b.heldAt === 'safariCruise') {
            const rideId = b.heldAt;
            const ride = this.playfieldRides.find((r) => r.id === rideId);
            b.heldAt = 'none';
            b.y = b.radius;
            if (ride) {
              b.x = ride.x + Math.sign(ride.kickVx || -1) * 0.45;
              b.z = ride.z + Math.sign(ride.kickVz || -1) * 0.45;
              b.vx = ride.kickVx + (Math.random() - 0.5) * 1.4;
              b.vz = ride.kickVz + (Math.random() - 0.5) * 1.2;
              this.cb.onSfx('water_splash', 0.85);
              this.cb.onBurst(ride.x, 0.85, ride.z, ride.color, 22);
              this.cb.onBurst(ride.x, 0.85, ride.z, 0xe0f2fe, 12);
            }
          } else if (b.heldAt === 'trapdoor') {
            b.heldAt = 'none';
            b.active = false; // Ball locked!
            this.lockedBalls++;
            this.trapDoorOpen = false;
            this.lockWindowTimer = 0;
            this.lockProgress = 0;
            this.lockGoal = this.getLockGoalForStage(this.lockedBalls);
            this.earnTycoonCapital(40);
            this.markRideCompleted('funhouse');
            this.recordStormIndoorHit(ATTRACTIONS.funhouse.x, ATTRACTIONS.funhouse.z);
            if (this.lockedBalls >= this.locksRequired) {
              this.triggerMultiball('graduate_day', '3 BALLS LOCKED AT MIRAGE FUNHOUSE!');
            } else {
              this.spawnBallInPlunger();
              const rem = this.locksRequired - this.lockedBalls;
              this.announce(
                `BALL ${this.lockedBalls}/${this.locksRequired} LOCKED!`,
                `${rem} MORE TO GO • COMPLETE RAMPS/SHOPS TO RE-OPEN`,
                '#facc15'
              );
            }
          }
        }
        continue;
      }

      // Riding one of the 4 elevated 3D roller coaster ramps!
      if (b.onRampId) {
        const ramp = this.ramps.find((r) => r.id === b.onRampId);
        const curve = this.rampCurves.get(b.onRampId);
        if (!ramp || !curve) {
          b.onRampId = null;
          continue;
        }
        const prevRampT = b.rampT;
        b.rampT += b.rampSpeed * dt;
        if (ramp.id === 'water') {
          if (prevRampT < 0.34 && b.rampT >= 0.34) {
            this.cb.onSfx('water_splash', 0.65);
          } else if (prevRampT < 0.62 && b.rampT >= 0.62) {
            this.cb.onSfx('water_rush', 0.72);
            this.cb.onSfx('coaster_roar', 0.76);
          }
        } else {
          // Authentic chain-lift anti-rollback ticks during the climb phase
          if (
            (prevRampT < 0.09 && b.rampT >= 0.09) ||
            (prevRampT < 0.17 && b.rampT >= 0.17) ||
            (prevRampT < 0.25 && b.rampT >= 0.25) ||
            (prevRampT < 0.33 && b.rampT >= 0.33)
          ) {
            this.cb.onSfx('coaster_chain_tick', 0.52);
          }
          // Cresting into the exhilarating drop: coaster roar + wind whoosh + steel track clatter
          if (prevRampT < 0.42 && b.rampT >= 0.42) {
            this.cb.onSfx('coaster_roar', 0.88);
            this.cb.onSfx('coaster_track_rush', 0.74);
          }
        }
        // Special Coaster Stunt Element (Loop-the-Loop / Corkscrew) mid-ride bonus!
        if (prevRampT < ramp.stuntT && b.rampT >= ramp.stuntT) {
          ramp.stuntFlash = 1.0;
          const stuntPt = curve.getPoint(ramp.stuntT);
          const tierBonus = 1 + this.getCoasterUpgradeTier() * 0.25;
          const overdriveMult = this.tycoonUpgrades.coasterOverdrive ? 2 : 1;
          const statusMult = this.getRideStatusMultiplier(ramp.id);
          const effectiveStuntMult = Math.round(ramp.stuntMultiplier * tierBonus * 10) / 10;
          const stuntPts = Math.round(2500 * effectiveStuntMult * statusMult * overdriveMult);
          this.multiplier = Math.min(10, this.multiplier + 1);
          this.addScore(stuntPts);
          const stuntCap = this.earnTycoonCapital(ramp.stuntCapital);
          this.cb.onSfx('coaster_roar', 0.92);
          this.cb.onSfx('shop_chime', 0.82);
          this.cb.onBurst(stuntPt.x, stuntPt.y + 0.15, stuntPt.z, 0xfde047, 18, ramp.id === 'water' ? 'splash' : 'jackpot');
          this.cb.onShake(0.14);
          this.cb.onHaptic?.('ramp', 0.72);
          this.announce(
            `${ramp.stuntName}! ${effectiveStuntMult}X STUNT!`,
            `+1X MULT (${this.multiplier}X) • +$${stuntCap} PARK CAPITAL!`,
            '#fde047'
          );
        }

        if (b.rampT >= 1.0) {
          const endPt = curve.getPoint(1.0, this._curveTmp);
          b.x = endPt.x;
          b.y = b.radius;
          b.z = endPt.z;
          b.vx = ramp.exitVx;
          b.vz = ramp.exitVz;
          b.onRampId = null;
          ramp.completions++;
          ramp.hitFlash = 1.0;
          this.comboCount++;
          this.comboTimer = 7.0;
          const statusMult = this.getRideStatusMultiplier(ramp.id);
          const overdriveMult = this.tycoonUpgrades.coasterOverdrive ? 2 : 1;
          const pts =
            ramp.points *
            ramp.stuntMultiplier *
            (1 + Math.min(this.comboCount - 1, 4) * 0.25) *
            statusMult *
            overdriveMult;
          this.addScore(pts);
          const baseCapital =
            ramp.id === 'hyper' ? 80 : ramp.id === 'suspended' ? 65 : ramp.id === 'water' ? 55 : 45;
          const earnedCap = this.earnTycoonCapital(baseCapital);
          if (ramp.id === 'water') {
            this.cb.onSfx('water_splash', 0.8);
          }
          this.cb.onSfx('crowd_cheer', 0.62);
          this.cb.onBurst(b.x, 0.85, b.z, ramp.color, 24, ramp.id === 'water' ? 'splash' : 'jackpot');
          this.cb.onShake(Math.min(0.38, 0.24 + Math.min(this.comboCount, 4) * 0.03));
          this.cb.onHaptic?.('ramp', 0.9);
          this.announce(
            `${ramp.name.toUpperCase()}!`,
            `${ramp.stuntMultiplier}X STUNT • ${overdriveMult > 1 ? '2X RAILS • ' : ''}${statusMult > 1 ? '2X BONUS • ' : ''}+${Math.round(pts * this.multiplier * (1 + this.parkExpansionLevel * 0.15)).toLocaleString()} • +$${earnedCap} CAPITAL`,
            '#fcd34d'
          );
          this.advanceLockQualification(2, ramp.name.toUpperCase());
          this.markRideCompleted(ramp.id);
          this.kickbackLeftArmed = true;
          this.kickbackRightArmed = true;
        } else {
          const pt = curve.getPoint(b.rampT, this._curveTmp);
          b.x = pt.x;
          b.y = pt.y;
          b.z = pt.z;
          if (ramp.id === 'water' && Math.random() < 0.07) {
            this.cb.onBurst(b.x, b.y, b.z, 0x2dd4bf, 4, 'splash');
          }
        }
        continue;
      }

      // Riding a Hidden Underground Train Tunnel Ramp!
      if (b.onTunnelId) {
        const tun = this.trainTunnels.find((t) => t.id === b.onTunnelId);
        const curve = this.tunnelCurves.get(b.onTunnelId);
        if (!tun || !curve) {
          b.onTunnelId = null;
          continue;
        }
        b.tunnelT += 1.65 * dt; // swift underground express (~0.6s cross-park whisk!)
        if (b.tunnelT >= 1.0) {
          b.x = tun.exitX;
          b.y = b.radius;
          b.z = tun.exitZ;
          b.vx = tun.exitVx + (Math.random() - 0.5) * 0.25;
          b.vz = tun.exitVz;
          b.onTunnelId = null;
          b.tunnelT = 0;
          b.tunnelCooldown = 1.6;
          tun.hitFlash = 1.0;
          tun.uses++;
          this.tunnelsUsed++;
          // Re-arm both far-outlane kickback saves & grant brief exit grace ball save
          this.kickbackLeftArmed = true;
          this.kickbackRightArmed = true;
          this.kickbackLeftRearmTimer = 0;
          this.kickbackRightRearmTimer = 0;
          this.ballSaveTimer = Math.max(this.ballSaveTimer, 4.5);
          const statusMult = this.parkStatus === 'open_late' || this.parkStatus === 'storm' ? 2 : 1;
          const overdriveMult = this.tycoonUpgrades.coasterOverdrive ? 2 : 1;
          const pts = tun.points * statusMult * overdriveMult;
          this.addScore(pts);
          const cap = this.earnTycoonCapital(25);
          this.cb.onSfx('ramp_whoosh', 0.78);
          this.cb.onBurst(b.x, 0.75, b.z, tun.color, 14);
          this.cb.onShake(0.16);
          const tag = `${overdriveMult > 1 ? '2X RAILS • ' : ''}${statusMult > 1 ? (this.parkStatus === 'storm' ? '2X UNDERGROUND • ' : '2X LATE • ') : ''}`;
          this.announce(
            `${tun.name.toUpperCase()}!`,
            `${tag}+${Math.round(pts * this.multiplier * (1 + this.parkExpansionLevel * 0.15)).toLocaleString()} • +$${cap} CAPITAL`,
            tun.accentHex
          );
          this.advanceLockQualification(1, 'TRAIN TUNNEL');
        } else {
          const pt = curve.getPoint(b.tunnelT, this._curveTmp);
          b.x = pt.x;
          b.y = pt.y;
          b.z = pt.z;
        }
        continue;
      }

      // Ball sitting in plunger lane
      if (b.inPlunger) {
        b.x = TABLE.plungerX;
        b.z = TABLE.plungerRestZ + this.plungerCharge * 0.92;
        b.y = b.radius;
        b.vx = 0;
        b.vz = 0;
        continue;
      }

      // Numerical safety guard: recover immediately if any coordinate or velocity ever becomes non-finite
      if (!Number.isFinite(b.x) || !Number.isFinite(b.z) || !Number.isFinite(b.vx) || !Number.isFinite(b.vz)) {
        b.x = 0;
        b.z = -3.0;
        b.y = b.radius;
        b.vx = 0;
        b.vz = 2.0;
      }

      // Apply playfield gravity & smooth rolling drag
      b.vz += TABLE.gravityZ * dt;
      const drag = 1 - 0.36 * dt;
      b.vx *= drag;
      b.vz *= drag;

      // Clamp max velocity for readable, rock-solid pinball physics
      const speedSq = b.vx * b.vx + b.vz * b.vz;
      const maxSpeed = 36.0;
      if (speedSq > maxSpeed * maxSpeed) {
        const sc = maxSpeed / Math.sqrt(speedSq);
        b.vx *= sc;
        b.vz *= sc;
      }

      const prevBx = b.x;
      const prevBz = b.z;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y = b.radius;

      // Re-seat ball on plunger if it ever rolls back down to the bottom of the shooter lane
      if (b.x > TABLE.plungerDividerX + 0.12 && b.z > TABLE.plungerRestZ - 0.6 && b.vz >= -0.6) {
        b.inPlunger = true;
        b.x = TABLE.plungerX;
        b.z = TABLE.plungerRestZ;
        b.vx = 0;
        b.vz = 0;
        continue;
      }

      // Collide with walls & slingshots (AABB-accelerated)
      for (let wi = 0; wi < this.wallCache.length; wi++) {
        this.collideBallWallCached(b, this.wallCache[wi]);
      }

      // Check far left/right outlane kickback saves!
      this.checkOutlaneKickbacks(b);

      // Collide with all 4 flippers (bulletproof swept capsule CCD!)
      let hitFlipper = false;
      for (const f of this.flippers) {
        if (this.collideBallFlipper(b, f, prevBx, prevBz)) {
          hitFlipper = true;
        }
      }
      // If a flipper pushed the ball, re-check walls once so the ball stays cleanly inside rails
      if (hitFlipper) {
        for (let wi = 0; wi < this.wallCache.length; wi++) {
          this.collideBallWallCached(b, this.wallCache[wi]);
        }
      }

      // Collide with pop bumpers
      for (const bmp of this.bumpers) {
        this.collideBallBumper(b, bmp);
      }

      // Collide with disappearing Amusement Park Item drop targets
      for (const target of this.dropTargets) {
        this.collideBallDropTarget(b, target);
      }

      // Collide with Park Shop Kiosk targets
      for (const shop of this.shops) {
        this.collideBallShop(b, shop);
      }

      // Check Spinners (Grand Carousel & Whirlwind Star)
      for (const sp of this.spinners) {
        this.checkBallSpinner(b, sp);
      }

      // Check 8 New Theme Park Rides on the Playfield!
      this.checkPlayfieldRides(b);

      // Check Hidden Underground Train Tunnel Ramps!
      this.checkTrainTunnels(b);

      // Check Upper E-V-O Rollover Lanes & Plunge Skill Shot
      this.checkEvoAndSkillShot(b);

      // Check Sky-Plunge Drop Tower Magnet Catch
      this.checkDropTower(b);

      // Check Swinging Bat Pendulum & Haunted Manor Hideaway
      this.checkHauntedManor(b);

      // Check Funhouse Trap Door Ball Lock
      this.checkFunhouseTrapDoor(b);

      // Check Grand Boulevard Car Ride Lane
      this.checkCarRide(b);

      // Check 4 Roller Coaster Ramp entrances
      this.checkRampEntries(b);

      // Keep inside outer safety bounds
      if (b.x < -TABLE.halfW + b.radius) {
        b.x = -TABLE.halfW + b.radius;
        b.vx = Math.abs(b.vx) * 0.6;
      }
      if (b.x > TABLE.halfW - b.radius) {
        b.x = TABLE.halfW - b.radius;
        b.vx = -Math.abs(b.vx) * 0.6;
      }
      if (b.z < -TABLE.halfL + b.radius) {
        b.z = -TABLE.halfL + b.radius;
        b.vz = Math.abs(b.vz) * 0.6;
      }
    }

    // Ball-to-ball elastic collisions during multiball
    for (let i = 0; i < this.balls.length; i++) {
      const a = this.balls[i];
      if (!a.active || a.onRampId || a.heldAt !== 'none' || a.inPlunger) continue;
      for (let j = i + 1; j < this.balls.length; j++) {
        const b = this.balls[j];
        if (!b.active || b.onRampId || b.heldAt !== 'none' || b.inPlunger) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const minDist = a.radius + b.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq > 0.00001 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.z -= nz * overlap;
          b.x += nx * overlap;
          b.z += nz * overlap;

          const rvx = b.vx - a.vx;
          const rvz = b.vz - a.vz;
          const velAlongNormal = rvx * nx + rvz * nz;
          if (velAlongNormal < 0) {
            const jImp = -(1 + 0.88) * velAlongNormal * 0.5;
            a.vx -= jImp * nx;
            a.vz -= jImp * nz;
            b.vx += jImp * nx;
            b.vz += jImp * nz;
            this.cb.onSfx('ball_clack', 0.48);
          }

          // Ensure multiball separation never shoves a ball into or through a flipper
          for (const f of this.flippers) {
            this.collideBallFlipper(a, f, a.x, a.z);
            this.collideBallFlipper(b, f, b.x, b.z);
          }
        }
      }
    }
  }

  private collideBallWallCached(
    b: BallState,
    entry: {
      w: WallSegment;
      abx: number;
      abz: number;
      invLenSq: number;
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
    }
  ): void {
    const minDist = b.radius + 0.08;
    // Fast AABB reject skips >95% of wall segments without division or projection
    if (
      b.x < entry.minX - minDist ||
      b.x > entry.maxX + minDist ||
      b.z < entry.minZ - minDist ||
      b.z > entry.maxZ + minDist
    ) {
      return;
    }

    const w = entry.w;
    let t = ((b.x - w.x1) * entry.abx + (b.z - w.z1) * entry.abz) * entry.invLenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = w.x1 + entry.abx * t;
    const cz = w.z1 + entry.abz * t;

    const dx = b.x - cx;
    const dz = b.z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist || distSq < 1e-8) return;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;

    // One-way gate check (plunger lane exit)
    if (w.oneWayNormal) {
      const vDotGate = b.vx * w.oneWayNormal.x + b.vz * w.oneWayNormal.z;
      if (vDotGate > 0) return; // allow ball to pass out of plunger lane
    }

    const vn = b.vx * nx + b.vz * nz;
    // Push out
    b.x += nx * (minDist - dist);
    b.z += nz * (minDist - dist);

    if (vn < 0) {
      const e = w.restitution ?? 0.65;
      b.vx -= (1 + e) * vn * nx;
      b.vz -= (1 + e) * vn * nz;

      if (w.isSlingshot && Math.abs(vn) > 2.0) {
        const kick = 10.5;
        b.vx += nx * kick;
        b.vz += nz * kick;
        this.addScore(this.tycoonUpgrades.goldenBumpers ? 900 : 450);
        this.cb.onSfx('slingshot', 0.72);
        this.cb.onBurst(
          cx,
          0.52,
          cz,
          this.tycoonUpgrades.goldenBumpers ? 0xfde047 : w.isSlingshot === 'left' ? 0xff6b5b : 0x2dd4bf,
          14,
          'spark'
        );
        this.cb.onShake(0.14);
        this.cb.onHaptic?.('slingshot', 0.85);
        if (w.isSlingshot === 'left') this.slingshotFlashL = 1.0;
        else this.slingshotFlashR = 1.0;
      }
    }
  }

  private collideBallFlipper(b: BallState, f: FlipperDef, prevBx: number, prevBz: number): boolean {
    // Quick bounding-circle reject around flipper pivot BEFORE any trig or projection
    const maxReach = f.length + f.radiusTip + b.radius + 0.55;
    const maxReachSq = maxReach * maxReach;
    const relX = b.x - f.pivotX;
    const relZ = b.z - f.pivotZ;
    const prevRelX = prevBx - f.pivotX;
    const prevRelZ = prevBz - f.pivotZ;
    if (relX * relX + relZ * relZ > maxReachSq && prevRelX * prevRelX + prevRelZ * prevRelZ > maxReachSq) {
      return false;
    }

    const trig = this.flipperTrig.get(f.id);
    const cos = trig ? trig.cos : Math.cos(f.angle);
    const sin = trig ? trig.sin : Math.sin(f.angle);
    const prevCos = trig ? trig.prevCos : Math.cos(f.prevAngle);
    const prevSin = trig ? trig.prevSin : Math.sin(f.prevAngle);

    // Projection along the flipper axis & signed perpendicular distance in the +angle rotation direction (-sin, cos)
    const projCurr = relX * cos + relZ * sin;
    const projPrev = prevRelX * prevCos + prevRelZ * prevSin;
    const perpCurr = relX * -sin + relZ * cos;
    const perpPrev = prevRelX * -prevSin + prevRelZ * prevCos;

    const t = Math.max(0, Math.min(1, projCurr / f.length));
    const cx = f.pivotX + cos * (f.length * t);
    const cz = f.pivotZ + sin * (f.length * t);
    const fRadius = f.radiusBase + (f.radiusTip - f.radiusBase) * t;
    const minDist = b.radius + fRadius;

    const dAngle = f.angle - f.prevAngle;
    // Along the blade shaft (strictly inside the tapered segment [0, length]) vs end-cap zones
    const onShaft =
      projCurr >= 0 &&
      projCurr <= f.length;
    const withinSweptShaft =
      Math.max(projCurr, projPrev) >= -f.radiusBase * 0.35 &&
      Math.min(projCurr, projPrev) <= f.length + f.radiusTip * 0.35;

    let hit = false;
    let nx = 0;
    let nz = 0;

    // 1. Axis-Crossing Guard: if the ball's center crossed the flipper centerline between prev and curr,
    //    ALWAYS resolve back to the side it came from (prevents tunneling at any speed or angle!)
    if (withinSweptShaft && perpPrev * perpCurr <= 0 && Math.abs(perpPrev) > 1e-6) {
      const keepSide = Math.sign(perpPrev);
      hit = true;
      nx = -sin * keepSide;
      nz = cos * keepSide;
      b.x = cx + nx * (minDist + 0.006);
      b.z = cz + nz * (minDist + 0.006);
    }

    // 2. Active-Sweep Leading-Face Guard: if the flipper swept into or past the ball on its leading face
    if (!hit && withinSweptShaft && Math.abs(dAngle) > 1e-6) {
      const sweepDir = Math.sign(dAngle);
      const sPrev = perpPrev * sweepDir;
      const sCurr = perpCurr * sweepDir;
      // Ball was on the leading side (or touching the leading surface) before the sweep and is now inside/behind it
      if (sPrev >= -fRadius && sCurr < minDist) {
        hit = true;
        nx = -sin * sweepDir;
        nz = cos * sweepDir;
        b.x = cx + nx * (minDist + 0.006);
        b.z = cz + nz * (minDist + 0.006);
      }
    }

    // 3. Exact Tapered-Capsule Closest-Point Overlap Check (handles tip cap, pivot cap, cradling, and grazing hits)
    if (!hit) {
      const dx = b.x - cx;
      const dz = b.z - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq >= minDist * minDist) return false;

      hit = true;
      if (distSq < 1e-9) {
        const keepSide = Math.abs(perpPrev) > 1e-5 ? Math.sign(perpPrev) : f.side === 'left' ? -1 : 1;
        nx = -sin * keepSide;
        nz = cos * keepSide;
        b.x = cx + nx * (minDist + 0.006);
        b.z = cz + nz * (minDist + 0.006);
      } else {
        const dist = Math.sqrt(distSq);
        nx = dx / dist;
        nz = dz / dist;

        // Wrong-side ejection safeguard along the blade shaft:
        // If the ball was clearly on one side of the blade before this substep, never eject it out the opposite face!
        if (onShaft && Math.abs(perpPrev) > 0.04) {
          const nPerp = nx * -sin + nz * cos;
          if (nPerp * perpPrev < 0) {
            const keepSide = Math.sign(perpPrev);
            nx = -sin * keepSide;
            nz = cos * keepSide;
            b.x = cx + nx * (minDist + 0.006);
            b.z = cz + nz * (minDist + 0.006);
          } else {
            b.x = cx + nx * (minDist + 0.005);
            b.z = cz + nz * (minDist + 0.005);
          }
        } else {
          b.x = cx + nx * (minDist + 0.005);
          b.z = cz + nz * (minDist + 0.005);
        }
      }
    }

    if (!hit) return false;

    // Surface velocity of flipper at contact point: v = omega x r
    const rx = cx - f.pivotX;
    const rz = cz - f.pivotZ;
    const surfVx = -f.angularVelocity * rz;
    const surfVz = f.angularVelocity * rx;

    const relVx = b.vx - surfVx;
    const relVz = b.vz - surfVz;
    const relVn = relVx * nx + relVz * nz;

    if (relVn < 0) {
      const isSwingingUp =
        (f.side === 'left' && f.angularVelocity < -1.0) || (f.side === 'right' && f.angularVelocity > 1.0);
      const isHoldingUp =
        (f.side === 'left' ? this.leftFlipperInput : this.rightFlipperInput) && Math.abs(f.angularVelocity) < 0.5;
      const launchCd = this.ballFlipperLaunchCooldown.get(b.id) ?? 0;

      if (isSwingingUp && launchCd <= 0) {
        this.ballFlipperLaunchCooldown.set(b.id, 0.04);
        this.lastBallLaunchedByFlipper[f.side] = { ballId: b.id, time: this.elapsedTime };

        const isLower = f.id === 'lowerLeft' || f.id === 'lowerRight';
        const sideSign = f.side === 'left' ? 1 : -1;
        const swingSpan = Math.max(0.01, Math.abs(f.activeAngle - f.restAngle));
        const swingFrac = THREE.MathUtils.clamp(Math.abs(f.angle - f.restAngle) / swingSpan, 0, 1);

        // Contact-zone aim angle measured from straight up (-Z):
        //   negative * sideSign => same-side upper lane/orbit
        //   near 0              => central & upper-central playfield
        //   positive * sideSign => cross-table / opposite side lanes (strictly clamped upward, never flat into opposite flipper)
        let aimAngleRad: number;
        let zoneForceMult: number;
        if (isLower) {
          if (t < 0.30) {
            // Base / early flip: drives cleanly up the same-side lane/orbit with base-lift multiplier
            const u = t / 0.30;
            aimAngleRad = -0.42 + u * 0.30; // -24.1 deg -> -6.9 deg
            zoneForceMult = 1.14;
          } else if (t <= 0.72) {
            // Mid / sweet-spot blade: naturally weighted into central & upper-central playfield
            const u = (t - 0.30) / 0.42;
            aimAngleRad = -0.12 + u * 0.48; // -6.9 deg -> +20.6 deg
            zoneForceMult = 1.08 + Math.sin(u * Math.PI) * 0.06; // peaks at 1.14x in sweet spot
          } else {
            // Tip / late hit: sweeps cross-table & up opposite side lanes with tip-whip multiplier
            const u = (t - 0.72) / 0.28;
            aimAngleRad = 0.36 + u * 0.44; // +20.6 deg -> +45.8 deg
            zoneForceMult = 1.16 + u * 0.10; // 1.16x -> 1.26x
          }
        } else {
          // Upper flippers aim across upper-center & opposite upper lanes/ramps
          if (t < 0.32) {
            const u = t / 0.32;
            aimAngleRad = 0.20 + u * 0.26; // +11.5 deg -> +26.4 deg
            zoneForceMult = 1.12;
          } else if (t <= 0.72) {
            const u = (t - 0.32) / 0.40;
            aimAngleRad = 0.46 + u * 0.32; // +26.4 deg -> +44.7 deg
            zoneForceMult = 1.10;
          } else {
            const u = (t - 0.72) / 0.28;
            aimAngleRad = 0.78 + u * 0.28; // +44.7 deg -> +60.7 deg
            zoneForceMult = 1.18;
          }
        }

        // Subtle stroke-timing nuance: catching ball higher in the arc pulls shot slightly steeper/more central
        aimAngleRad += (swingFrac - 0.35) * -0.14;

        // Input-type shot multipliers: double-tap power snap, cradle-release aimed shot, vs standard full flip
        const isDoubleTap = this.flipperDoubleTapBoost[f.side];
        const isCradleShot = this.flipperCradleShotReady[f.side];
        let inputForceMult = 1.04;
        if (isDoubleTap) {
          inputForceMult = 1.18;
          aimAngleRad *= 0.86; // focus power snap up into steep central/upper targets
        } else if (isCradleShot) {
          inputForceMult = 1.12;
          aimAngleRad *= 0.90; // crisp aimed release
        }

        const maxLatAngle = isLower ? 0.84 : 1.12; // ±48 deg lower flippers, ±64 deg upper flippers
        const worldAngle = THREE.MathUtils.clamp(aimAngleRad * sideSign, -maxLatAngle, maxLatAngle);
        const aimX = Math.sin(worldAngle);
        const aimZ = -Math.cos(worldAngle);

        // Damp stray tangential slide velocity along the blade so inlane momentum never drags shots flatly sideways
        const vTan = b.vx * cos + b.vz * sin;
        const restitution = 0.54;
        const impulse = -(1 + restitution) * relVn;
        const physVx = b.vx - vTan * 0.68 * cos + nx * impulse;
        const physVz = b.vz - vTan * 0.68 * sin + nz * impulse;
        const physSpd = Math.hypot(physVx, physVz);

        let dirX = aimX;
        let dirZ = aimZ;
        if (physSpd > 1e-4) {
          const pDirX = physVx / physSpd;
          const pDirZ = physVz / physSpd;
          // Blend mostly weighted central/zone aim with natural physical reflection (avoiding flat/downward tip grazes)
          const aimWeight = pDirZ >= -0.25 ? 0.95 : t < 0.30 ? 0.90 : 0.82;
          dirX = aimX * aimWeight + pDirX * (1 - aimWeight);
          dirZ = aimZ * aimWeight + pDirZ * (1 - aimWeight);
          const dLen = Math.hypot(dirX, dirZ) || 1;
          dirX /= dLen;
          dirZ /= dLen;
        }

        // Hard upward-cone guarantee: never launch flat across into the opposite flipper's underside
        const minUpZ = -Math.cos(maxLatAngle);
        if (dirZ > minUpZ) {
          dirZ = minUpZ;
          dirX = Math.sign(dirX || sideSign) * Math.sqrt(Math.max(0, 1 - dirZ * dirZ));
        }

        const baseLaunch = Math.max(physSpd * 0.56 + 7.2, isLower ? 18.8 : 17.2);
        const minSpd = isLower ? 17.0 : 15.5;
        const maxSpd = isLower ? (isDoubleTap ? 34.0 : isCradleShot ? 31.5 : 29.0) : isDoubleTap ? 31.0 : 27.5;
        const launchSpeed = THREE.MathUtils.clamp(baseLaunch * zoneForceMult * inputForceMult, minSpd, maxSpd);

        b.vx = dirX * launchSpeed;
        b.vz = dirZ * launchSpeed;

        const impact = Math.min(1.0, Math.max(0.35, (launchSpeed - 14.0) / 16.0));
        this.cb.onSfx('flipper_hit', Math.min(0.88, 0.46 + impact * 0.4));
        f.hitFlash = Math.max(f.hitFlash, impact);
        f.recoil = Math.max(f.recoil, impact);
        this.cb.onFlipperHit?.(f.id, cx, cz, impact, true);
        this.cb.onHaptic?.('flipper_hit', impact);
        if (impact > 0.42) {
          this.cb.onShake(0.05 + impact * 0.06);
        }
      } else if (isSwingingUp && launchCd > 0) {
        // Ball was already cleanly launched by this swing; positional separation above prevents tunneling
        // without letting the follow-through tip overwrite the aimed launch angle or double-boost speed.
      } else {
        // Passive contact: low-bounce cradling when held up, clean rolling when resting/returning
        const restitution = isHoldingUp ? 0.18 : 0.34;
        const impulse = -(1 + restitution) * relVn;
        b.vx += nx * impulse;
        b.vz += nz * impulse;
        if (isHoldingUp) {
          // Gentle rubber friction when cradling on a held flipper so the ball settles cleanly for aimed shots
          b.vx *= 0.88;
          b.vz *= 0.92;
        }
        if (Math.abs(relVn) > 3.5) {
          const impact = Math.min(0.85, Math.max(0.22, (Math.abs(relVn) - 3.0) / 14.0));
          this.cb.onSfx('flipper_hit', Math.min(0.55, 0.25 + Math.abs(relVn) * 0.018));
          f.hitFlash = Math.max(f.hitFlash, impact * 0.8);
          f.recoil = Math.max(f.recoil, impact * 0.6);
          this.cb.onFlipperHit?.(f.id, cx, cz, impact, false);
          if (impact > 0.45) {
            this.cb.onHaptic?.('flipper_hit', impact * 0.65);
          }
        }
      }
    }

    return true;
  }

  private collideBallBumper(b: BallState, bmp: BumperDef): void {
    const dx = b.x - bmp.x;
    const dz = b.z - bmp.z;
    const minDist = b.radius + bmp.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist || distSq < 1e-8) return;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;

    b.x = bmp.x + nx * (minDist + 0.01);
    b.z = bmp.z + nz * (minDist + 0.01);
    b.vx = nx * bmp.impulse + (Math.random() - 0.5) * 1.2;
    b.vz = nz * bmp.impulse + (Math.random() - 0.5) * 1.2;

    bmp.hitFlash = 1.0;
    this.addScore(this.tycoonUpgrades.goldenBumpers ? bmp.points * 2 : bmp.points);
    this.cb.onSfx('bumper', 0.72);
    this.cb.onBurst(bmp.x, 0.78, bmp.z, this.tycoonUpgrades.goldenBumpers ? 0xfde047 : bmp.color, 16, 'spark');
    this.cb.onShake(0.16);
    this.cb.onHaptic?.('bumper', 0.9);
  }

  private collideBallDropTarget(b: BallState, target: DropTargetDef): void {
    if (target.dropped) return;

    const dx = b.x - target.x;
    const dz = b.z - target.z;
    const minDist = b.radius + target.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist || distSq < 1e-8) return;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;

    b.x = target.x + nx * (minDist + 0.015);
    b.z = target.z + nz * (minDist + 0.015);
    const vn = b.vx * nx + b.vz * nz;
    if (vn < 0) {
      b.vx -= 1.82 * vn * nx;
      b.vz -= 1.82 * vn * nz;
    }
    b.vx += nx * 2.2;
    b.vz += nz * 2.2;

    // Pop & disappear!
    target.dropped = true;
    target.hitFlash = 1.0;
    this.dropTargetsCleared++;
    this.comboCount++;
    this.comboTimer = 7.0;
    this.addScore(target.points);
    this.cb.onSfx('funhouse_spring', 0.72);
    this.cb.onSfx('shop_chime', 0.65);
    this.cb.onBurst(target.x, 0.72, target.z, target.color, 18, 'confetti');
    this.cb.onShake(0.15);
    this.cb.onHaptic?.('drop_target', 0.85);

    const bankTargets = this.dropTargets.filter((t) => t.bankId === target.bankId);
    const clearedInBank = bankTargets.filter((t) => t.dropped).length;
    if (clearedInBank >= bankTargets.length) {
      const bankBonus = 6000;
      this.addScore(bankBonus);
      this.cb.onSfx('crowd_cheer', 0.82);
      this.cb.onVo?.('jackpot');
      this.cb.onShake(0.36);
      this.cb.onHaptic?.('jackpot', 1.0);
      for (const bt of bankTargets) {
        this.cb.onBurst(bt.x, 0.88, bt.z, 0xfde68a, 20, 'jackpot');
      }
      this.announce(
        `${target.bankName} CLEARED!`,
        `+${Math.round(bankBonus * this.multiplier).toLocaleString()} • RESETTING TARGETS`,
        '#fde047'
      );
      this.advanceLockQualification(1, target.bankName);
      this.bankResetTimers[target.bankId] = 2.6;
    } else {
      this.announce(
        `${target.label.toUpperCase()} POPPED!`,
        `${target.bankName} ${clearedInBank}/${bankTargets.length} • +${Math.round(target.points * this.multiplier).toLocaleString()}`,
        '#5eead4'
      );
    }
  }

  private collideBallShop(b: BallState, shop: ShopTargetDef): void {
    const dx = b.x - shop.x;
    const dz = b.z - shop.z;
    const minDist = b.radius + shop.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist || distSq < 1e-8) return;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;

    b.x = shop.x + nx * (minDist + 0.01);
    b.z = shop.z + nz * (minDist + 0.01);
    const vn = b.vx * nx + b.vz * nz;
    if (vn < 0) {
      b.vx -= 1.75 * vn * nx;
      b.vz -= 1.75 * vn * nz;
    }

    if (shop.hitFlash < 0.3) {
      shop.hitFlash = 1.0;
      const firstTime = !shop.collected;
      shop.collected = true;
      const stormMult = this.parkStatus === 'storm' ? 2 : this.parkStatus === 'open_late' ? 2 : 1;
      this.addScore((firstTime ? shop.points * 2 : shop.points) * stormMult);
      this.earnTycoonCapital(firstTime ? 20 : 8);
      this.cb.onSfx('shop_chime', 0.78);
      this.cb.onBurst(shop.x, 0.85, shop.z, shop.color, 16);
      if (shop.id === 'shop_photo') {
        this.cb.onBurst(shop.x, 1.05, shop.z, 0xfffbeb, 18, 'spark');
        if (
          !this.discoveredEasterEggs.has('golden_ticket') &&
          this.elapsedTime - this.lastEvoCompleteTime <= 12.0
        ) {
          this.triggerEasterEgg('golden_ticket');
        }
      }
      this.recordStormIndoorHit(shop.x, shop.z);

      if (firstTime) {
        const allDone = this.shops.every((s) => s.collected);
        if (allDone) {
          this.addScore(15000);
          this.earnTycoonCapital(60);
          this.trapDoorOpen = true;
          this.lockWindowTimer = this.getLockWindowForStage(this.lockedBalls) + 4.0;
          this.lockProgress = this.lockGoal;
          this.cb.onSfx('crowd_cheer', 0.9);
          this.cb.onVo?.('lock_lit');
          this.cb.onFirework();
          this.announce('EVOLAND PARK TOUR COMPLETE!', '+15,000 • FUNHOUSE LOCK OPEN!', '#facc15');
          // Reset shops for next tour
          this.shops.forEach((s) => (s.collected = false));
        } else {
          const bonusTag = this.parkStatus === 'storm' ? '2X STORM • ' : this.parkStatus === 'open_late' ? '2X LATE • ' : '';
          this.announce(`${shop.shopName.toUpperCase()}!`, `${bonusTag}COLLECTED: ${shop.itemName.toUpperCase()}`, '#38e8ff');
          this.advanceLockQualification(1, shop.shopName.toUpperCase());
        }
      }
    }
  }

  public triggerParkRide(rideId: NewRideId): void {
    const ride = this.playfieldRides.find((r) => r.id === rideId);
    if (!ride) return;
    const ball =
      this.balls.find((b) => b.active && !b.inPlunger && !b.onRampId && b.heldAt === 'none') ??
      this.spawnFreeBall(ride.x, ride.z, 0, -4);
    this.activatePlayfieldRide(ball, ride);
  }

  private checkPlayfieldRides(b: BallState): void {
    for (const ride of this.playfieldRides) {
      if (ride.cooldown > 0) continue;
      const dx = b.x - ride.x;
      const dz = b.z - ride.z;
      const hitR = ride.kind === 'bumper' || ride.kind === 'spinner' ? ride.radius + b.radius : ride.radius + b.radius * 0.4;
      const distSq = dx * dx + dz * dz;
      if (distSq >= hitR * hitR) continue;

      if (ride.kind === 'bumper' || ride.kind === 'spinner') {
        const dist = Math.max(0.01, Math.sqrt(distSq));
        const nx = dx / dist;
        const nz = dz / dist;
        b.x = ride.x + nx * (hitR + 0.02);
        b.z = ride.z + nz * (hitR + 0.02);
        const impulse = ride.kind === 'bumper' ? 13.8 : 11.8;
        b.vx = nx * impulse + (Math.random() - 0.5) * 1.4;
        b.vz = nz * impulse + (Math.random() - 0.5) * 1.4;
      }

      this.activatePlayfieldRide(b, ride);
      return;
    }
  }

  private activatePlayfieldRide(b: BallState, ride: PlayfieldRideDef): void {
    ride.cooldown = ride.kind === 'saucer' ? 2.2 : 0.75;
    ride.hitFlash = 1.0;

    // Storm closure check for outdoor rides!
    if (this.isRideClosed(ride.id)) {
      if (ride.kind === 'orbit' || ride.kind === 'saucer' || ride.kind === 'tower' || ride.kind === 'pendulum') {
        b.vx = (ride.kickVx || -3) * 0.5;
        b.vz = Math.abs(ride.kickVz || 6) * 0.65;
      }
      this.awardRainCheck(ride.short, ride.x, ride.z);
      return;
    }

    ride.hits++;
    const statusMult = this.getRideStatusMultiplier(ride.id);
    const pts = ride.points * statusMult;
    this.addScore(pts);
    const cap = this.earnTycoonCapital(15);
    this.comboCount++;
    this.comboTimer = 7.0;

    // Animate ride excitedly
    ride.animSpeed =
      ride.id === 'ferrisWheel'
        ? 4.2
        : ride.id === 'monorail'
        ? 2.2
        : ride.id === 'swingShip'
        ? 4.6
        : ride.id === 'cometScrambler'
        ? 9.5
        : ride.id === 'bumperCars'
        ? 6.5
        : 3.5;

    const rideBurstStyle =
      ride.id === 'logFlume' || ride.id === 'safariCruise'
        ? 'splash'
        : ride.kind === 'bumper'
        ? 'spark'
        : 'confetti';
    this.cb.onBurst(ride.x, 0.85, ride.z, ride.color, 20, rideBurstStyle);
    this.cb.onShake(ride.id === 'auroraTower' ? 0.28 : 0.16);
    this.cb.onHaptic?.(ride.id === 'auroraTower' ? 'jackpot' : 'bumper', 0.9);
    this.cb.onRideVo?.(ride.id);

    if (ride.id === 'logFlume' || ride.id === 'safariCruise') {
      // 1.25s Ride Queue Boarding Hold & splash/cruise kickout breather!
      b.heldAt = ride.id;
      b.holdDuration = 1.25;
      b.holdTimer = 1.25;
      b.holdPulseTimer = 0.4;
      b.x = ride.x;
      b.z = ride.z;
      b.vx = 0;
      b.vz = 0;
      this.cb.onSfx('queue_board', 0.72);
      if (ride.id === 'safariCruise') {
        this.safariBoatBoost = 1.0;
        this.cb.onSfx('ride_safari_boat', 0.85);
        const recentWaterCombo = this.elapsedTime - this.lastWaterRideTime <= 15.0;
        if (!this.discoveredEasterEggs.has('mystery_duck') && (recentWaterCombo || ride.hits >= 2)) {
          this.triggerEasterEgg('mystery_duck');
        }
      } else {
        this.lastWaterRideTime = this.elapsedTime;
        this.cb.onSfx('ride_log_flume', 0.88);
      }
    } else if (ride.id === 'auroraTower') {
      // Launch fireworks & boost multiplier!
      b.vx = ride.kickVx;
      b.vz = ride.kickVz;
      this.multiplier = Math.min(8, this.multiplier + 1);
      this.cb.onSfx('ride_aurora_tower', 0.88);
      this.cb.onSfx('firework', 0.72);
      this.cb.onFirework();
      this.cb.onBurst(ride.x, 1.35, ride.z, 0xfde047, 24, 'jackpot');
    } else if (ride.id === 'ferrisWheel') {
      b.vx = ride.kickVx + (Math.random() - 0.5) * 1.2;
      b.vz = ride.kickVz;
      this.cb.onSfx('ride_ferris', 0.85);
    } else if (ride.id === 'monorail') {
      b.vx = ride.kickVx + (Math.random() - 0.5) * 1.2;
      b.vz = ride.kickVz;
      this.cb.onSfx('ride_monorail', 0.86);
    } else if (ride.id === 'swingShip') {
      b.vx = ride.kickVx + (Math.random() - 0.5) * 1.2;
      b.vz = ride.kickVz;
      this.cb.onSfx('ride_swing_ship', 0.86);
    } else if (ride.id === 'bumperCars') {
      this.cb.onSfx('ride_bumper_cars', 0.86);
    } else if (ride.id === 'cometScrambler') {
      this.cb.onSfx('ride_scrambler', 0.84);
    } else {
      this.cb.onSfx('carousel_chime', 0.76);
    }

    const modeTag =
      this.parkStatus === 'open_late'
        ? 'OPEN LATE 2X • '
        : this.parkStatus === 'storm' && !ride.outdoor
        ? '2X STORM BONUS • '
        : '';
    const extraTag =
      ride.id === 'auroraTower'
        ? ` • ${this.multiplier}X MULT!`
        : ride.id === 'logFlume' || ride.id === 'safariCruise'
        ? ` • BOARDING (+$${cap})`
        : ` • +$${cap}`;
    this.announce(
      `${ride.name.toUpperCase()}!`,
      `${modeTag}+${Math.round(pts * this.multiplier).toLocaleString()}${extraTag}`,
      ride.accentHex
    );

    if (!ride.outdoor) {
      this.recordStormIndoorHit(ride.x, ride.z);
    }
    this.advanceLockQualification(1, ride.short);
    this.markRideCompleted(ride.id);
  }

  public triggerTrainTunnel(tunnelId: 'canyonExpress' | 'summitExpress' = 'summitExpress'): void {
    const tun = this.trainTunnels.find((t) => t.id === tunnelId);
    if (!tun) return;
    const ball =
      this.balls.find((b) => b.active && !b.inPlunger && !b.onRampId && !b.onTunnelId && b.heldAt === 'none') ??
      this.spawnFreeBall(tun.entryX, tun.entryZ, 0, -4);
    this.enterTrainTunnel(ball, tun);
  }

  private enterTrainTunnel(b: BallState, tun: TrainTunnelDef): void {
    b.onTunnelId = tun.id;
    b.tunnelT = 0.02;
    b.vx = 0;
    b.vz = 0;
    tun.hitFlash = 1.0;
    this.tunnelsVisited.add(tun.id);
    this.cb.onSfx('train_whistle', 0.82);
    this.cb.onVo?.('train_tunnel');
    this.cb.onBurst(tun.entryX, 0.5, tun.entryZ, tun.color, 12);
    if (
      !this.discoveredEasterEggs.has('secret_express') &&
      (this.tunnelsVisited.size >= 2 || this.mode === 'fright_night' || this.parkStatus === 'storm')
    ) {
      this.triggerEasterEgg('secret_express');
    } else {
      this.announce('HIDDEN TRAIN TUNNEL!', `BOARDING ${tun.name.toUpperCase()}...`, tun.accentHex);
    }
  }

  private checkTrainTunnels(b: BallState): void {
    if (b.tunnelCooldown > 0) return;
    for (const tun of this.trainTunnels) {
      const dx = b.x - tun.entryX;
      const dz = b.z - tun.entryZ;
      if (dx * dx + dz * dz < tun.entryRadius * tun.entryRadius) {
        this.enterTrainTunnel(b, tun);
        return;
      }
    }
  }

  private checkEvoAndSkillShot(b: BallState): void {
    // Color-coded plunge awards as soon as the ball enters the upper playfield arch!
    if (this.skillShotTimer > 0 && b.x < 5.5 && b.z < -7.4) {
      if (this.skillShotSweetSpotPending) {
        this.awardSkillShot('GOLD/GREEN PERFECT PLUNGE!', b.x, b.z);
      } else if (this.skillShotGoodPending) {
        this.awardGoodPlunge(b.x, b.z);
      }
    }

    for (let i = 0; i < this.evoLetters.length; i++) {
      const evo = this.evoLetters[i];
      if (evo.cooldown > 0) continue;
      const dx = b.x - evo.x;
      const dz = b.z - evo.z;
      const r = evo.radius + b.radius * 0.45;
      if (dx * dx + dz * dz < r * r) {
        this.triggerEvoLetter(i);
        return;
      }
    }
  }

  private checkDropTower(b: BallState): void {
    if (this.dropTowerActive || this.dropTowerCooldown > 0) return;
    const dx = b.x - ATTRACTIONS.dropTower.x;
    const dz = b.z - ATTRACTIONS.dropTower.z;
    const r = ATTRACTIONS.dropTower.catchRadius;
    if (dx * dx + dz * dz < r * r) {
      if (this.isRideClosed('dropTower')) {
        this.dropTowerCooldown = 2.0;
        b.vx = 4.5;
        b.vz = 6.5;
        this.awardRainCheck('SKY-PLUNGE', ATTRACTIONS.dropTower.x, ATTRACTIONS.dropTower.z);
        return;
      }
      this.captureBallInDropTower(b);
    }
  }

  private checkBallSpinner(b: BallState, sp: SpinnerDef): void {
    if (Math.abs(b.x - sp.x) < sp.width * 0.5 && Math.abs(b.z - sp.z) < 0.45) {
      if (this.elapsedTime - sp.lastTriggerTime > 0.25) {
        const speed = Math.hypot(b.vx, b.vz);
        if (speed > 2.5) {
          sp.lastTriggerTime = this.elapsedTime;
          if (this.isRideClosed(sp.id)) {
            this.awardRainCheck(sp.name.toUpperCase(), sp.x, sp.z);
            return;
          }
          sp.spinVel = Math.sign(-b.vz || 1) * Math.min(34.0, 10.0 + speed * 1.15);
          const spins = Math.max(2, Math.round(speed * 0.35));
          const statusMult = this.getRideStatusMultiplier(sp.id);
          const pts = spins * sp.pointsPerRev * statusMult;
          this.addScore(pts);
          this.cb.onSfx(sp.id === 'carousel' ? 'carousel_chime' : 'ride_whirlwind', 0.8);
          this.cb.onRideVo?.(sp.id);
          this.cb.onBurst(sp.x, 0.8, sp.z, 0x38bdf8, 10);
          this.markRideCompleted(sp.id);
          if (sp.id === 'carousel') {
            this.recordStormIndoorHit(sp.x, sp.z);
          }
          if (speed > 10) {
            const tag = statusMult > 1 ? (this.parkStatus === 'storm' ? '2X STORM • ' : '2X LATE • ') : '';
            this.announce(`${sp.name.toUpperCase()} SPIN!`, `${tag}+${Math.round(pts * this.multiplier).toLocaleString()}`, '#7dd3fc');
          }
        }
      }
    }
  }

  private checkHauntedManor(b: BallState): void {
    // 1. Check swinging Bat Pendulum guard
    const bdx = b.x - this.batX;
    const bdz = b.z - this.batZ;
    const bMin = b.radius + ATTRACTIONS.manor.pendulumRadius;
    if (bdx * bdx + bdz * bdz < bMin * bMin) {
      const dist = Math.max(0.01, Math.hypot(bdx, bdz));
      const nx = bdx / dist;
      const nz = bdz / dist;
      b.x = this.batX + nx * (bMin + 0.02);
      b.z = this.batZ + nz * (bMin + 0.02);
      b.vx = nx * 12.0;
      b.vz = Math.abs(nz) * 10.0 + 4.0;
      this.addScore(1200);
      this.cb.onSfx('spooky_manor', 0.55);
      this.cb.onBurst(this.batX, 0.9, this.batZ, 0xa78bfa, 12);
      this.announce('BAT PENDULUM GUARD!', 'TIME YOUR SHOT PAST THE BAT', '#a78bfa');
      return;
    }

    // 2. Check Haunted Manor Hideaway Scoop (3-Seal Skill Challenge — 1.65s Boarding Hold, INDOOR = 2x during Storms!)
    const mdx = b.x - ATTRACTIONS.manor.scoopX;
    const mdz = b.z - ATTRACTIONS.manor.scoopZ;
    if (mdx * mdx + mdz * mdz < ATTRACTIONS.manor.scoopRadius * ATTRACTIONS.manor.scoopRadius) {
      b.heldAt = 'manor';
      b.holdTimer = 1.65;
      b.holdDuration = 1.65;
      b.holdPulseTimer = 0.42;
      b.x = ATTRACTIONS.manor.scoopX;
      b.z = ATTRACTIONS.manor.scoopZ;
      b.vx = 0;
      b.vz = 0;
      this.manorVisits++;
      const statusMult = this.getRideStatusMultiplier('manor');
      const bonus = (5000 + this.manorVisits * 2500) * statusMult;
      this.addScore(bonus);
      const cap = this.earnTycoonCapital(35);
      this.cb.onSfx('queue_board', 0.72);
      this.cb.onSfx('spooky_manor', 0.9);
      this.cb.onBurst(b.x, 1.0, b.z, 0x38e8ff, 22);
      this.cb.onShake(0.22);
      this.markRideCompleted('manor');
      this.recordStormIndoorHit(b.x, b.z);

      if (this.mode === 'afternoon') {
        this.manorSeals++;
        if (this.manorSeals >= 3) {
          this.triggerMultiball('fright_night', '3 PHANTOM CREST MANOR SEALS BROKEN!');
        } else {
          this.cb.onRideVo?.('manor');
          const tag = statusMult > 1 ? (this.parkStatus === 'storm' ? '2X STORM • ' : '2X LATE • ') : '';
          const nextHint =
            this.manorSeals === 2
              ? `1 MORE FOR FRIGHT NIGHT! • +$${cap} CAPITAL`
              : `${tag}BOARDING MANOR • +$${cap} CAPITAL`;
          this.announce(`MANOR SEAL ${this.manorSeals}/3 BROKEN!`, nextHint, '#c4b5fd');
          this.advanceLockQualification(2, 'PHANTOM CREST');
        }
      } else {
        this.cb.onVo?.('super_jackpot');
        this.announce('MANOR SUPER JACKPOT!', `+${Math.round(bonus * this.multiplier).toLocaleString()} • +$${cap}`, '#facc15');
      }
    }
  }

  private checkFunhouseTrapDoor(b: BallState): void {
    const dx = b.x - ATTRACTIONS.funhouse.x;
    const dz = b.z - ATTRACTIONS.funhouse.z;
    const distSq = dx * dx + dz * dz;
    const r = ATTRACTIONS.funhouse.radius;

    // When sealed or already in multiball, the armored hatch deflects the ball cleanly
    if (!this.trapDoorOpen || this.mode !== 'afternoon') {
      const bounceR = r * 0.72 + b.radius;
      if (distSq < bounceR * bounceR && distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        b.x = ATTRACTIONS.funhouse.x + nx * (bounceR + 0.02);
        b.z = ATTRACTIONS.funhouse.z + nz * (bounceR + 0.02);
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) {
          b.vx -= 1.65 * vn * nx;
          b.vz -= 1.65 * vn * nz;
        }
        if (this.funhouseBumpCooldown <= 0 && this.mode === 'afternoon') {
          this.funhouseBumpCooldown = 1.4;
          const mult = this.getRideStatusMultiplier('funhouse');
          this.addScore(500 * mult);
          this.cb.onSfx('funhouse_spring', 0.65);
          this.cb.onRideVo?.('funhouse');
          this.cb.onBurst(ATTRACTIONS.funhouse.x, 0.5, ATTRACTIONS.funhouse.z, 0x38e8ff, 8);
          const rem = Math.max(1, this.lockGoal - this.lockProgress);
          this.announce('TRAP DOOR SEALED!', `HIT RAMPS OR SHOPS (${rem} MORE TO UNLOCK)`, '#38e8ff');
        }
      }
      return;
    }

    // When OPEN: requires a deliberate, controlled shot (not a slow accidental dribble)
    if (distSq < r * r) {
      const speed = Math.hypot(b.vx, b.vz);
      if (speed < 3.2 || b.vz > 2.2) return;
      b.heldAt = 'trapdoor';
      b.holdTimer = 0.85;
      b.holdDuration = 0.85;
      b.x = ATTRACTIONS.funhouse.x;
      b.z = ATTRACTIONS.funhouse.z;
      b.y = -0.1;
      b.vx = 0;
      b.vz = 0;
      const mult = this.getRideStatusMultiplier('funhouse');
      this.addScore(5000 * mult);
      this.cb.onSfx('ball_lock', 0.9);
      this.cb.onVo?.('locked');
      this.cb.onBurst(b.x, 0.5, b.z, 0xfacc15, 22);
      this.cb.onShake(0.25);
    }
  }

  private checkCarRide(b: BallState): void {
    if (this.carRideCooldown > 0) return;
    const dx = b.x - ATTRACTIONS.carRide.triggerX;
    const dz = b.z - ATTRACTIONS.carRide.triggerZ;
    if (dx * dx + dz * dz < ATTRACTIONS.carRide.triggerRadius * ATTRACTIONS.carRide.triggerRadius) {
      if (b.vz < 2.0 && Math.hypot(b.vx, b.vz) > 3.2) {
        this.triggerCarRide(b);
      }
    }
  }

  private checkRampEntries(b: BallState): void {
    const magnetAssist = this.tycoonUpgrades.magnetLift;
    for (const ramp of this.ramps) {
      const dx = b.x - ramp.entryX;
      const dz = b.z - ramp.entryZ;
      const entryR = ramp.entryRadius + (magnetAssist ? 0.18 : 0);
      if (dx * dx + dz * dz < entryR * entryR) {
        const dot = b.vx * ramp.dirX + b.vz * ramp.dirZ;
        const reqSpeed = magnetAssist ? ramp.minSpeed * 0.78 : ramp.minSpeed;
        if (dot >= reqSpeed) {
          if (this.isRideClosed(ramp.id)) {
            if (ramp.hitFlash < 0.2) {
              ramp.hitFlash = 1.0;
              b.vx = -b.vx * 0.45;
              b.vz = Math.abs(b.vz) * 0.55 + 3.0;
              this.awardRainCheck(ramp.name.toUpperCase(), ramp.entryX, ramp.entryZ);
            }
            return;
          }
          b.onRampId = ramp.id;
          b.rampT = 0.02;
          b.rampSpeed = 0.42 + Math.min(0.22, dot * 0.012);
          ramp.hitFlash = 1.0;
          this.cb.onSfx('coaster_roar', 0.84);
          if (ramp.id === 'water') {
            this.lastWaterRideTime = this.elapsedTime;
            this.cb.onSfx('water_splash', 0.85);
            this.cb.onSfx('water_rush', 0.72);
          } else if (ramp.id === 'wing') {
            this.cb.onSfx('ride_coaster_wing', 0.84);
          } else if (ramp.id === 'suspended') {
            this.cb.onSfx('ride_coaster_suspended', 0.84);
          } else {
            this.cb.onSfx('ride_coaster_hyper', 0.86);
          }
          this.cb.onRideVo?.(ramp.id);
          this.cb.onBurst(ramp.entryX, 0.7, ramp.entryZ, ramp.color, 14, ramp.id === 'water' ? 'splash' : 'spark');
          this.announce(ramp.name.toUpperCase(), `${ramp.subtitle} LAUNCHED!`, '#38e8ff');
          return;
        }
      }
    }
  }

  private checkOutlaneKickbacks(b: BallState): void {
    const shieldUp = this.tycoonUpgrades.kickbackShield;
    const rearmTime = shieldUp ? 3.0 : 12.0;
    const kickPts = shieldUp ? 2500 : 1000;

    // Left far outlane: x in (-8.0, -6.52), z around 6.6..8.6
    if (
      this.kickbackLeftArmed &&
      this.kickbackLeftCooldown <= 0 &&
      b.x > -8.0 &&
      b.x < -6.54 &&
      b.z > 6.6 &&
      b.z < 8.6 &&
      b.vz > 0
    ) {
      b.x = -7.26;
      b.z = 6.85;
      b.vx = 2.6;
      b.vz = -19.5;
      this.kickbackLeftArmed = false;
      this.kickbackLeftCooldown = 1.2;
      this.kickbackLeftFlash = 1.0;
      this.kickbackLeftRearmTimer = rearmTime;
      this.addScore(kickPts);
      this.cb.onSfx('plunger', 0.8);
      this.cb.onSfx('funhouse_spring', 0.72);
      this.cb.onBurst(-7.26, 0.55, 7.3, 0x34d399, 20, 'spark');
      this.cb.onShake(0.22);
      this.cb.onHaptic?.('slingshot', 0.95);
      this.announce(
        shieldUp ? 'SHIELD KICKBACK SAVE!' : 'OUTLANE KICKBACK SAVE!',
        `LEFT EXPRESS KICKER FIRED • +${kickPts.toLocaleString()}`,
        '#34d399'
      );
      return;
    }

    // Right far outlane: x in (5.34, 6.82), z around 6.6..8.6
    if (
      this.kickbackRightArmed &&
      this.kickbackRightCooldown <= 0 &&
      b.x > 5.36 &&
      b.x < 6.80 &&
      b.z > 6.6 &&
      b.z < 8.6 &&
      b.vz > 0
    ) {
      b.x = 6.08;
      b.z = 6.85;
      b.vx = -2.6;
      b.vz = -19.5;
      this.kickbackRightArmed = false;
      this.kickbackRightCooldown = 1.2;
      this.kickbackRightFlash = 1.0;
      this.kickbackRightRearmTimer = rearmTime;
      this.addScore(kickPts);
      this.cb.onSfx('plunger', 0.8);
      this.cb.onSfx('funhouse_spring', 0.72);
      this.cb.onBurst(6.08, 0.55, 7.3, 0x34d399, 20, 'spark');
      this.cb.onShake(0.22);
      this.cb.onHaptic?.('slingshot', 0.95);
      this.announce(
        shieldUp ? 'SHIELD KICKBACK SAVE!' : 'OUTLANE KICKBACK SAVE!',
        `RIGHT EXPRESS KICKER FIRED • +${kickPts.toLocaleString()}`,
        '#34d399'
      );
    }
  }

  private handleDrains(): void {
    for (const b of this.balls) {
      if (!b.active) continue;
      if (b.z > TABLE.drainZ) {
        b.active = false;
        this.stuckTracker.delete(b.id);
        if (this.ballSaveTimer > 0) {
          this.spawnFreeBall(TABLE.plungerX - 1.5, -5.5, -4.0, 2.0);
          this.announce('BALL SAVED!', 'BACK IN THE PARK!', '#38e8ff');
          this.cb.onSfx('plunger', 0.65);
          this.cb.onVo?.('ball_saved');
        }
      }
    }

    this.balls = this.balls.filter((b) => b.active);

    if (this.balls.length === 0 && this.screen === 'playing') {
      this.lives--;
      this.multiplier = 1 + this.permMultiplierLevel;
      this.mode = 'afternoon';
      this.trapDoorOpen = false;
      this.lockWindowTimer = 0;
      this.skillShotTimer = 0;
      this.skillShotSweetSpotPending = false;
      this.skillShotGoodPending = false;
      this.kickbackLeftArmed = true;
      this.kickbackRightArmed = true;
      this.kickbackLeftRearmTimer = 0;
      this.kickbackRightRearmTimer = 0;
      if (this.lives <= 0) {
        this.screen = 'gameover';
        this.announce('PARK CLOSED FOR TONIGHT', `FINAL SCORE: ${this.score.toLocaleString()}`, '#facc15');
        this.cb.onScoreChanged();
        this.cb.onGameOver?.();
      } else {
        this.spawnBallInPlunger();
        const upgrades = this.getTycoonUpgrades();
        const canAfford = upgrades.some((u) => (!u.purchased || u.repeatable) && this.tycoonCapital >= u.cost);
        const ballNum = Math.max(1, 3 + this.extraBallsPurchased - this.lives + 1);
        if (canAfford) {
          this.announce(
            `BALL ${ballNum} READY • $${this.tycoonCapital.toLocaleString()} CAPITAL!`,
            'PRESS [T] FOR TYCOON UPGRADES OR LAUNCH PLUNGER!',
            '#fde047'
          );
        } else {
          this.announce(`BALL ${ballNum} READY`, 'HOLD SPACE INTO GOLD/GREEN ZONE FOR SKILL SHOT!', '#38e8ff');
        }
        this.cb.onScoreChanged();
      }
    }
  }

  public getSnapshot(): GameStateSnapshot {
    const primary = this.balls[0];
    const rampsCompleted: Record<string, number> = {};
    for (const r of this.ramps) rampsCompleted[r.id] = r.completions;
    const closedRides: ParkRideId[] =
      this.parkStatus === 'storm' && !this.tycoonUpgrades.weatherDome
        ? Array.from(OUTDOOR_RIDE_IDS)
        : [];
    const activeColor = this.getActiveBallColor();
    const tycoonUpgrades = this.getTycoonUpgrades();
    const tycoonAffordableCount = tycoonUpgrades.filter(
      (u) => (!u.purchased || u.repeatable) && this.tycoonCapital >= u.cost
    ).length;

    return {
      screen: this.screen,
      score: this.score,
      highScore: this.highScore,
      lives: this.lives,
      ballsInPlay: this.balls.length,
      multiplier: this.multiplier,
      comboCount: this.comboCount,
      mode: this.mode,
      modeTimer: Math.max(0, Math.round(this.modeTimer * 10) / 10),
      multiballCountdownActive: this.multiballCountdownActive,
      multiballCountdownNumber: this.multiballCountdownNumber,
      multiballCountdownMode: this.multiballCountdownMode,
      multiballCountdownReason: this.multiballCountdownReason,
      parkStatus: this.parkStatus,
      parkStatusTimer: Math.max(0, Math.round(this.parkStatusTimer * 10) / 10),
      closedRides,
      ballColorHex: activeColor.hex,
      lockedBalls: this.lockedBalls,
      locksRequired: this.locksRequired,
      trapDoorOpen: this.trapDoorOpen,
      lockWindowTimer: Math.max(0, Math.round(this.lockWindowTimer * 10) / 10),
      lockProgress: this.lockProgress,
      lockGoal: this.lockGoal,
      lockObjectiveText: this.getLockObjectiveText(),
      manorSeals: this.manorSeals,
      plungerCharge: Math.round(this.plungerCharge * 100) / 100,
      plungerZone: getSkillShotZone(this.plungerCharge),
      ballSaveTimer: Math.max(0, Math.round(this.ballSaveTimer * 10) / 10),
      carRideActive: this.carRideActive,
      carRideCount: this.carRideCount,
      manorVisits: this.manorVisits,
      shopsCollected: this.shops.filter((s) => s.collected).map((s) => s.itemName),
      dropTargetsCleared: this.dropTargetsCleared,
      dropTargetsRemaining: this.dropTargets.filter((t) => !t.dropped).length,
      rampsCompleted,
      skillShotActive: this.skillShotTimer > 0,
      skillShotTimer: Math.max(0, Math.round(this.skillShotTimer * 10) / 10),
      skillShotLaneIndex: this.skillShotLaneIndex,
      skillShotsHit: this.skillShotsHit,
      evoLetters: {
        E: this.evoLetters[0]?.lit ?? false,
        V: this.evoLetters[1]?.lit ?? false,
        O: this.evoLetters[2]?.lit ?? false,
      },
      evoCompletions: this.evoCompletions,
      dropTowerCount: this.dropTowerCount,
      dropTowerActive: this.dropTowerActive,
      tunnelsUsed: this.tunnelsUsed,
      ridesCompleted: Array.from(this.ridesCompleted),
      totalRides: PARK_RIDES.length,
      parkChampionCount: this.parkChampionCount,
      tycoonCapital: this.tycoonCapital,
      tycoonTotalEarned: this.tycoonTotalEarned,
      tycoonUpgrades,
      tycoonAffordableCount,
      vipMultiballCount: this.vipMultiballCount,
      extraBallsPurchased: this.extraBallsPurchased,
      permMultiplierLevel: this.permMultiplierLevel,
      parkExpansionLevel: this.parkExpansionLevel,
      boardingRideName: this.getBoardingRideName(),
      easterEggsFound: Array.from(this.discoveredEasterEggs),
      totalEasterEggs: this.totalEasterEggs,
      lastCallout: this.lastCallout,
      player: primary
        ? {
            x: Math.round(primary.x * 100) / 100,
            y: Math.round(primary.y * 100) / 100,
            z: Math.round(primary.z * 100) / 100,
            inPlunger: primary.inPlunger,
          }
        : { x: 0, y: 0, z: 0, inPlunger: false },
    };
  }
}
