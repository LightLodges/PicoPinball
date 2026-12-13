import {
  BALL_RADIUS,
  CITY_GRAFFITI_LAYOUTS,
  COMMUNITY_FRIDGE_POS,
  CityGraffitiLayout,
  LEFT_KICKBACK_POS,
  LEFT_ORBIT_SPINNER,
  LEFT_RAMP_ENTRY_PATH,
  LEFT_RAMP_EXIT_PATH,
  LEFT_RAMP_GATE,
  PORTAL_POS,
  RIGHT_ORBIT_GATE,
  RIGHT_RAMP_ENTRY_PATH,
  RIGHT_RAMP_EXIT_PATH,
  RIGHT_RAMP_GATE,
  SAFE_SHIELD_BAR,
  SHOOTER_BALL_X,
  SHOOTER_LANE_LEFT,
  SHOOTER_REST_Y,
  SPRAY_CAN_POS,
  SUBWAY_LEFT_ENTRY,
  SUBWAY_LEFT_PATH,
  SUBWAY_RIGHT_ENTRY,
  SUBWAY_RIGHT_PATH,
  TABLE_H,
  TOWER_VAULT_POS,
  UPPER_SECRET_POS,
  createFlippers,
  createPopBumpers,
  createRolloverLanes,
  createTargets,
  createWalls,
} from './tableLayout';
import { Ball, BallHoldZone, Flipper, PopBumper, RolloverLane, StandupTarget, WallSegment, WallTrapdoorSpec } from './types';

export interface PhysicsEvents {
  onBumperHit: (bumper: PopBumper, ball: Ball) => void;
  onSlingshotHit: (side: 'left' | 'right', x: number, y: number) => void;
  onTargetHit: (target: StandupTarget, ball: Ball) => void;
  onSprayCanHit: (ball: Ball) => void;
  onPortalEnter: (ball: Ball) => void;
  onRampEnter?: (side: 'left' | 'right', ball: Ball) => void;
  onRampWallWarp: (side: 'left' | 'right', ball: Ball) => void;
  onRampComplete: (side: 'left' | 'right', ball: Ball) => void;
  onSubwayEnter?: (side: 'left' | 'right', ball: Ball) => void;
  onSubwayExit?: (side: 'left' | 'right', destination: 'inlane' | 'orbit', ball: Ball) => void;
  onRollover: (lane: RolloverLane, ball: Ball) => void;
  onOrbitPass: (side: 'left' | 'right', ball: Ball, speed: number) => void;
  onSpinnerTick: (speed: number) => void;
  onUpperSecretHit: (ball: Ball) => void;
  onTowerVaultEnter: (ball: Ball) => void;
  onWallTrapdoorEnter?: (trapdoor: WallTrapdoorSpec, ball: Ball) => void;
  onBallHoldStart: (zone: BallHoldZone, ball: Ball) => void;
  onBallHoldRelease: (zone: BallHoldZone, ball: Ball) => void;
  onKickbackFire: (ball: Ball) => void;
  onShieldBounce: (ball: Ball) => void;
  onBallDrain: (ball: Ball) => void;
  onLaunch: (power: number, inSweetSpot: boolean) => void;
  onFlipperHit?: (
    side: 'left' | 'right',
    x: number,
    y: number,
    strength: number,
    isSwingingUp: boolean,
  ) => void;
}

export const SKILLSHOT_POWER_MIN = 0.56;
export const SKILLSHOT_POWER_MAX = 0.74;
export const SKILLSHOT_TARGET_LANE_ID = 'lane_o';
export const BALL_HOLD_DURATION = 2.0;

// Dialed-back gravity & speed cap for clearer, less frantic pinball pacing + ultra-crisp solenoid flippers
const GRAVITY = 690;
const MAX_SPEED = 1180;
const SUBSTEPS = 8;
const FLIPPER_UP_SPEED = 31;
const FLIPPER_DOWN_SPEED = 18;
const PLAYFIELD_CENTER_X = 244;
const ANTI_STUCK_SPEED = 28;
const ANTI_STUCK_TIMEOUT = 1.6;

export class PinballPhysics {
  public balls: Ball[] = [];
  public flippers: Flipper[] = createFlippers();
  public bumpers: PopBumper[] = createPopBumpers();
  public targets: StandupTarget[] = createTargets();
  public rollovers: RolloverLane[] = createRolloverLanes();
  public walls: WallSegment[] = createWalls();

  public shieldActiveTimer = 0;
  public kickbackLit = false;
  public kickbackFlashTimer = 0;
  public sprayCanSpin = 0;
  public sprayCanCooldown = 0;
  public portalCooldown = 0;
  public vaultCooldown = 0;
  public vaultFlashTimer = 0;
  public fridgeCooldown = 0;
  public fridgeFlashTimer = 0;
  public upperSecretCooldown = 0;
  public upperSecretFlashTimer = 0;
  public leftOrbitCooldown = 0;
  public rightOrbitCooldown = 0;
  public rampPortalFlashLeft = 0;
  public rampPortalFlashRight = 0;
  public subwayCooldownLeft = 0;
  public flipperHitCooldownLeft = 0;
  public flipperHitCooldownRight = 0;
  public subwayCooldownRight = 0;
  public subwayFlashLeft = 0;
  public subwayFlashRight = 0;
  public spinnerAngle = 0;
  public spinnerVelocity = 0;
  private spinnerTickAccum = 0;
  public slingFlashLeft = 0;
  public slingFlashRight = 0;
  public plungerCharge = 0;
  public plungerCharging = false;
  public plungerDir: 1 | -1 = 1;
  public skillshotArmedTimer = 0;
  public skillshotSweetSpotLaunch = false;
  public lastLaunchPower = 0;
  public tilted = false;

  // City-specific playfield variation state
  public activeCityId = 'oakland';
  public graffitiClock = 0;
  public bumperImpulseBoost = 0;
  public activeWallTrapdoor: WallTrapdoorSpec | null = null;
  public wallTrapdoorCooldown = 0;
  public wallTrapdoorFlashTimer = 0;

  // Reusable scratch objects to eliminate per-substep GC allocations
  private readonly tmpTargetSeg: WallSegment = { x1: 0, y1: 0, x2: 0, y2: 0, restitution: 0.78, kind: 'rail' };
  private readonly tmpShieldSeg: WallSegment = {
    x1: SAFE_SHIELD_BAR.x1,
    y1: SAFE_SHIELD_BAR.y1,
    x2: SAFE_SHIELD_BAR.x2,
    y2: SAFE_SHIELD_BAR.y2,
    restitution: 1.15,
    kind: 'rail',
  };
  private readonly tmpSampledPos = { x: 0, y: 0, z: 0 };

  private nextBallId = 1;
  private events: PhysicsEvents;

  constructor(events: PhysicsEvents) {
    this.events = events;
    this.applyCityGraffitiLayout('oakland');
  }

  public applyCityGraffitiLayout(cityId: string): void {
    this.activeCityId = cityId;
    const layout: CityGraffitiLayout = CITY_GRAFFITI_LAYOUTS[cityId] ?? CITY_GRAFFITI_LAYOUTS.oakland;
    for (const t of this.targets) {
      if (t.id === 'mural_1') {
        t.x = layout.mural_1.x;
        t.y = layout.mural_1.y;
        t.nx = layout.mural_1.nx;
        t.ny = layout.mural_1.ny;
      } else if (t.id === 'mural_2') {
        t.x = layout.mural_2.x;
        t.y = layout.mural_2.y;
        t.nx = layout.mural_2.nx;
        t.ny = layout.mural_2.ny;
      } else if (t.id === 'writer_tag') {
        t.x = layout.writer_tag.x;
        t.y = layout.writer_tag.y;
        t.nx = layout.writer_tag.nx;
        t.ny = layout.writer_tag.ny;
      }
    }
  }

  public resetTable(): void {
    this.balls = [];
    this.flippers = createFlippers();
    this.bumpers = createPopBumpers();
    this.targets = createTargets();
    this.rollovers = createRolloverLanes();
    this.shieldActiveTimer = 0;
    this.kickbackLit = false;
    this.kickbackFlashTimer = 0;
    this.sprayCanSpin = 0;
    this.sprayCanCooldown = 0;
    this.portalCooldown = 0;
    this.vaultCooldown = 0;
    this.vaultFlashTimer = 0;
    this.fridgeCooldown = 0;
    this.fridgeFlashTimer = 0;
    this.upperSecretCooldown = 0;
    this.upperSecretFlashTimer = 0;
    this.leftOrbitCooldown = 0;
    this.rightOrbitCooldown = 0;
    this.rampPortalFlashLeft = 0;
    this.flipperHitCooldownLeft = 0;
    this.flipperHitCooldownRight = 0;
    this.rampPortalFlashRight = 0;
    this.subwayCooldownLeft = 0;
    this.subwayCooldownRight = 0;
    this.subwayFlashLeft = 0;
    this.subwayFlashRight = 0;
    this.spinnerAngle = 0;
    this.spinnerVelocity = 0;
    this.spinnerTickAccum = 0;
    this.slingFlashLeft = 0;
    this.slingFlashRight = 0;
    this.plungerCharge = 0;
    this.plungerCharging = false;
    this.plungerDir = 1;
    this.skillshotArmedTimer = 0;
    this.skillshotSweetSpotLaunch = false;
    this.lastLaunchPower = 0;
    this.tilted = false;
  }

  public enterSubway(side: 'left' | 'right', targetBall?: Ball): boolean {
    const ball =
      targetBall ??
      this.balls.find((b) => !b.onRamp && !b.holdZone && !b.inSubway);
    if (!ball) return false;
    const entry = side === 'left' ? SUBWAY_LEFT_ENTRY : SUBWAY_RIGHT_ENTRY;
    ball.inShooterLane = false;
    ball.inSubway = side;
    ball.subwayT = 0;
    ball.x = entry.x;
    ball.y = entry.y;
    ball.z = -0.04;
    ball.vx = 0;
    ball.vy = 0;
    ball.stuckTimer = 0;
    ball.trail.length = 0;
    if (side === 'left') {
      this.subwayCooldownLeft = 2.4;
      this.subwayFlashLeft = 1.0;
    } else {
      this.subwayCooldownRight = 2.4;
      this.subwayFlashRight = 1.0;
    }
    this.events.onSubwayEnter?.(side, ball);
    return true;
  }

  public isPlungerInSweetSpot(): boolean {
    return this.plungerCharge >= SKILLSHOT_POWER_MIN && this.plungerCharge <= SKILLSHOT_POWER_MAX;
  }

  public getHeldBall(): Ball | null {
    return this.balls.find((b) => b.holdZone !== null) ?? null;
  }

  public isZoneHoldingBall(zone: BallHoldZone): boolean {
    return this.balls.some((b) => b.holdZone === zone);
  }

  public cycleRollovers(dir: -1 | 1): void {
    const n = this.rollovers.length;
    if (n < 2) return;
    const prev = this.rollovers.map((r) => r.lit);
    for (let i = 0; i < n; i++) {
      const fromIdx = (i - dir + n) % n;
      this.rollovers[i].lit = prev[fromIdx];
    }
  }

  private createBall(x: number, y: number, vx: number, vy: number, inShooterLane: boolean): Ball {
    return {
      id: this.nextBallId++,
      x,
      y,
      z: 0,
      vx,
      vy,
      radius: BALL_RADIUS,
      inShooterLane,
      onRamp: null,
      rampT: 0,
      rampWarped: false,
      inSubway: null,
      subwayT: 0,
      holdZone: null,
      holdTimer: 0,
      holdDuration: BALL_HOLD_DURATION,
      holdX: x,
      holdY: y,
      trail: [],
      stuckTimer: 0,
      lastCheckX: x,
      lastCheckY: y,
    };
  }

  public spawnBallInShooter(): Ball {
    const ball = this.createBall(SHOOTER_BALL_X, SHOOTER_REST_Y, 0, 0, true);
    this.balls.push(ball);
    this.plungerCharge = 0;
    this.plungerDir = 1;
    this.skillshotArmedTimer = 0;
    this.skillshotSweetSpotLaunch = false;
    return ball;
  }

  public spawnBallFromVault(): Ball {
    const angle = Math.PI * 0.68 + (Math.random() - 0.5) * 0.35;
    const speed = 410 + Math.random() * 90;
    const ball = this.createBall(
      TOWER_VAULT_POS.x - 14,
      TOWER_VAULT_POS.y + 18,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      false,
    );
    this.balls.push(ball);
    return ball;
  }

  public spawnMultiballFromPortal(): Ball {
    const angle = Math.PI * 0.65 + (Math.random() - 0.5) * 0.5;
    const speed = 410 + Math.random() * 100;
    const ball = this.createBall(
      PORTAL_POS.x - 16,
      PORTAL_POS.y + 18,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      false,
    );
    this.balls.push(ball);
    return ball;
  }

  public hasBallInShooter(): boolean {
    return this.balls.some((b) => b.inShooterLane && b.y > 760 && Math.abs(b.vy) < 80);
  }

  public setFlipper(side: 'left' | 'right', pressed: boolean): boolean {
    const flipper = this.flippers.find((f) => f.side === side);
    if (!flipper) return false;
    const effective = this.tilted ? false : pressed;
    const changed = flipper.pressed !== effective;
    flipper.pressed = effective;
    return changed;
  }

  public releasePlunger(overridePower?: number): void {
    if (!this.plungerCharging && overridePower === undefined) return;
    const rawPower = overridePower !== undefined ? overridePower : this.plungerCharge;
    const power = Math.max(0.28, Math.min(1, rawPower));
    const inSweetSpot = power >= SKILLSHOT_POWER_MIN && power <= SKILLSHOT_POWER_MAX;
    this.plungerCharging = false;
    this.plungerCharge = 0;
    this.plungerDir = 1;
    this.lastLaunchPower = power;

    let launched = false;
    for (const ball of this.balls) {
      if (ball.inShooterLane && ball.y > 740) {
        // Recalibrated for gentler GRAVITY=690 so sweet spot still drops into the pulsing 'O' lane
        const launchSpeed = inSweetSpot
          ? 1105 + (power - 0.65) * 195 + (Math.random() * 6 - 3)
          : 875 + power * 405 + (Math.random() * 20 - 10);
        ball.vy = -launchSpeed;
        ball.vx = 0;
        launched = true;
      }
    }
    if (launched) {
      this.skillshotArmedTimer = 5.4;
      this.skillshotSweetSpotLaunch = inSweetSpot;
      this.events.onLaunch(power, inSweetSpot);
    }
  }

  public applyNudge(dirX: number, dirY: number): void {
    for (const ball of this.balls) {
      if (ball.inShooterLane || ball.onRamp || ball.holdZone || ball.inSubway) continue;
      ball.vx += dirX * 145;
      ball.vy += dirY * 125;
    }
  }

  private captureBallInHold(ball: Ball, zone: BallHoldZone, x: number, y: number): void {
    ball.holdZone = zone;
    ball.holdTimer = BALL_HOLD_DURATION;
    ball.holdDuration = BALL_HOLD_DURATION;
    ball.holdX = x;
    ball.holdY = y;
    ball.x = x;
    ball.y = y;
    ball.vx = 0;
    ball.vy = 0;
    ball.stuckTimer = 0;
    this.events.onBallHoldStart(zone, ball);
  }

  public step(dt: number): void {
    const clampedDt = Math.min(dt, 0.033);

    if (this.plungerCharging) {
      this.plungerCharge += this.plungerDir * clampedDt * 0.72;
      if (this.plungerCharge >= 1) {
        this.plungerCharge = 1;
        this.plungerDir = -1;
      } else if (this.plungerCharge <= 0.12) {
        this.plungerCharge = 0.12;
        this.plungerDir = 1;
      }
    }

    if (this.skillshotArmedTimer > 0) {
      this.skillshotArmedTimer = Math.max(0, this.skillshotArmedTimer - clampedDt);
      if (this.skillshotArmedTimer <= 0) {
        this.skillshotSweetSpotLaunch = false;
      }
    }

    if (this.shieldActiveTimer > 0) this.shieldActiveTimer = Math.max(0, this.shieldActiveTimer - clampedDt);
    if (this.kickbackFlashTimer > 0) this.kickbackFlashTimer = Math.max(0, this.kickbackFlashTimer - clampedDt);
    if (this.sprayCanSpin > 0) this.sprayCanSpin = Math.max(0, this.sprayCanSpin - clampedDt * 6);
    if (this.sprayCanCooldown > 0) this.sprayCanCooldown = Math.max(0, this.sprayCanCooldown - clampedDt);
    if (this.portalCooldown > 0) this.portalCooldown = Math.max(0, this.portalCooldown - clampedDt);
    if (this.vaultCooldown > 0) this.vaultCooldown = Math.max(0, this.vaultCooldown - clampedDt);
    if (this.vaultFlashTimer > 0) this.vaultFlashTimer = Math.max(0, this.vaultFlashTimer - clampedDt);
    if (this.fridgeCooldown > 0) this.fridgeCooldown = Math.max(0, this.fridgeCooldown - clampedDt);
    if (this.fridgeFlashTimer > 0) this.fridgeFlashTimer = Math.max(0, this.fridgeFlashTimer - clampedDt);
    if (this.upperSecretCooldown > 0) this.upperSecretCooldown = Math.max(0, this.upperSecretCooldown - clampedDt);
    if (this.upperSecretFlashTimer > 0) this.upperSecretFlashTimer = Math.max(0, this.upperSecretFlashTimer - clampedDt);
    if (this.leftOrbitCooldown > 0) this.leftOrbitCooldown = Math.max(0, this.leftOrbitCooldown - clampedDt);
    if (this.flipperHitCooldownLeft > 0) this.flipperHitCooldownLeft = Math.max(0, this.flipperHitCooldownLeft - clampedDt);
    if (this.flipperHitCooldownRight > 0) this.flipperHitCooldownRight = Math.max(0, this.flipperHitCooldownRight - clampedDt);
    if (this.rightOrbitCooldown > 0) this.rightOrbitCooldown = Math.max(0, this.rightOrbitCooldown - clampedDt);
    if (this.rampPortalFlashLeft > 0) this.rampPortalFlashLeft = Math.max(0, this.rampPortalFlashLeft - clampedDt);
    if (this.rampPortalFlashRight > 0) this.rampPortalFlashRight = Math.max(0, this.rampPortalFlashRight - clampedDt);
    if (this.subwayCooldownLeft > 0) this.subwayCooldownLeft = Math.max(0, this.subwayCooldownLeft - clampedDt);
    if (this.subwayCooldownRight > 0) this.subwayCooldownRight = Math.max(0, this.subwayCooldownRight - clampedDt);
    if (this.subwayFlashLeft > 0) this.subwayFlashLeft = Math.max(0, this.subwayFlashLeft - clampedDt);
    if (this.subwayFlashRight > 0) this.subwayFlashRight = Math.max(0, this.subwayFlashRight - clampedDt);
    if (this.slingFlashLeft > 0) this.slingFlashLeft = Math.max(0, this.slingFlashLeft - clampedDt);
    if (this.slingFlashRight > 0) this.slingFlashRight = Math.max(0, this.slingFlashRight - clampedDt);
    if (this.wallTrapdoorCooldown > 0) this.wallTrapdoorCooldown = Math.max(0, this.wallTrapdoorCooldown - clampedDt);
    if (this.wallTrapdoorFlashTimer > 0) this.wallTrapdoorFlashTimer = Math.max(0, this.wallTrapdoorFlashTimer - clampedDt);

    // Move city graffiti targets smoothly along their per-city rail tracks!
    this.graffitiClock += clampedDt;
    const layout = CITY_GRAFFITI_LAYOUTS[this.activeCityId] ?? CITY_GRAFFITI_LAYOUTS.oakland;
    for (const t of this.targets) {
      if (t.id === 'mural_1' || t.id === 'mural_2') {
        const spec = t.id === 'mural_1' ? layout.mural_1 : layout.mural_2;
        const range = spec.slideRange ?? 22;
        const speed = spec.slideSpeed ?? 1.25;
        const phase = t.id === 'mural_1' ? 0 : Math.PI;
        const offset = Math.sin(this.graffitiClock * speed + phase) * range;
        t.x = spec.x + (spec.slideAxisX ?? 0) * offset;
        t.y = spec.y + (spec.slideAxisY ?? -1) * offset;
      }
    }

    // Spinner rotation & tick awards (triggers DJ scratches & points per half-spin!)
    if (this.spinnerVelocity > 0.2) {
      const dAngle = this.spinnerVelocity * clampedDt;
      this.spinnerAngle += dAngle;
      this.spinnerTickAccum += dAngle;
      if (this.spinnerTickAccum >= Math.PI) {
        this.spinnerTickAccum -= Math.PI;
        this.events.onSpinnerTick(this.spinnerVelocity);
      }
      this.spinnerVelocity *= Math.pow(0.28, clampedDt);
      if (this.spinnerVelocity < 0.25) {
        this.spinnerVelocity = 0;
        this.spinnerTickAccum = 0;
      }
    }

    for (const b of this.bumpers) {
      if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - clampedDt);
    }
    for (const t of this.targets) {
      if (t.flashTimer > 0) t.flashTimer = Math.max(0, t.flashTimer - clampedDt);
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - clampedDt);
    }
    for (const r of this.rollovers) {
      if (r.cooldown > 0) r.cooldown = Math.max(0, r.cooldown - clampedDt);
    }

    const subDt = clampedDt / SUBSTEPS;

    for (let s = 0; s < SUBSTEPS; s++) {
      this.updateFlippers(subDt);
      this.updateBalls(subDt);
      this.resolveBallBallCollisions();
    }

    const drained: Ball[] = [];
    for (const ball of this.balls) {
      // Only record trail when ball is visible (not mid-wall-warp or underground in subway)
      const inWallWarp = ball.onRamp !== null && ball.rampT >= 0.44 && ball.rampT <= 0.56;
      if (!inWallWarp && !ball.inSubway) {
        ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
        if (ball.trail.length > 10) ball.trail.shift();
      } else {
        ball.trail.length = 0;
      }

      if (!ball.inShooterLane && !ball.onRamp && !ball.holdZone && !ball.inSubway) {
        const speed = Math.hypot(ball.vx, ball.vy);
        const moved = Math.hypot(ball.x - ball.lastCheckX, ball.y - ball.lastCheckY);
        if (speed < ANTI_STUCK_SPEED || moved < 3.5) {
          ball.stuckTimer += clampedDt;
          if (ball.stuckTimer >= ANTI_STUCK_TIMEOUT) {
            const inwardDir = ball.x < PLAYFIELD_CENTER_X ? 1 : -1;
            ball.vx += inwardDir * (140 + Math.random() * 50);
            ball.vy += 175 + Math.random() * 50;
            ball.stuckTimer = 0;
            ball.lastCheckX = ball.x;
            ball.lastCheckY = ball.y;
          }
        } else {
          ball.stuckTimer = 0;
          ball.lastCheckX = ball.x;
          ball.lastCheckY = ball.y;
        }
      }

      if (ball.y > TABLE_H + 26) {
        drained.push(ball);
      }
    }

    for (const ball of drained) {
      const idx = this.balls.indexOf(ball);
      if (idx !== -1) {
        this.balls.splice(idx, 1);
        this.events.onBallDrain(ball);
      }
    }
  }

  private updateFlippers(dt: number): void {
    for (const f of this.flippers) {
      f.prevAngle = f.angle;
      const target = f.pressed && !this.tilted ? f.activeAngle : f.restAngle;
      const diff = target - f.angle;
      const speed = f.pressed && !this.tilted ? FLIPPER_UP_SPEED : FLIPPER_DOWN_SPEED;
      const maxDelta = speed * dt;
      if (Math.abs(diff) <= maxDelta) {
        f.angle = target;
      } else {
        f.angle += Math.sign(diff) * maxDelta;
      }
      f.angularVelocity = (f.angle - f.prevAngle) / dt;
    }
  }

  private samplePath(path: Array<{ x: number; y: number; z: number }>, t: number): { x: number; y: number; z: number } {
    const clamped = Math.max(0, Math.min(1, t));
    const segCount = path.length - 1;
    const scaled = clamped * segCount;
    const idx = Math.min(segCount - 1, Math.floor(scaled));
    const frac = scaled - idx;
    const p0 = path[idx];
    const p1 = path[idx + 1];
    this.tmpSampledPos.x = p0.x + (p1.x - p0.x) * frac;
    this.tmpSampledPos.y = p0.y + (p1.y - p0.y) * frac;
    this.tmpSampledPos.z = p0.z + (p1.z - p0.z) * frac;
    return this.tmpSampledPos;
  }

  private updateBalls(dt: number): void {
    for (const ball of this.balls) {
      // 0. Hidden Subway Underground Getaway Tunnel
      if (ball.inSubway) {
        const side = ball.inSubway;
        const path = side === 'left' ? SUBWAY_LEFT_PATH : SUBWAY_RIGHT_PATH;
        ball.subwayT += dt * 1.55; // Crisp ~0.64s underground getaway!
        if (ball.subwayT >= 1) {
          const end = path[path.length - 1];
          ball.x = end.x;
          ball.y = end.y;
          ball.z = 0;
          ball.inSubway = null;
          ball.subwayT = 0;
          if (side === 'left') {
            // Left Subway ejects cleanly onto the Left Inlane for a controlled flipper combo
            ball.vx = 12;
            ball.vy = 215;
            this.events.onSubwayExit?.('left', 'inlane', ball);
          } else {
            // Right Subway ejects cleanly into the Upper Left Orbit for a high-speed getaway
            ball.vx = 24;
            ball.vy = -590;
            this.events.onSubwayExit?.('right', 'orbit', ball);
          }
        } else {
          const pos = this.samplePath(path, ball.subwayT);
          ball.x = pos.x;
          ball.y = pos.y;
          ball.z = pos.z;
          ball.vx = 0;
          ball.vy = 0;
        }
        continue;
      }

      // 1. 2-Second Goal Area Ball Hold (Tower Vault, Community Fridge, Brick Portal Lock)
      if (ball.holdZone) {
        ball.holdTimer -= dt;
        const holdProgress = 1 - Math.max(0, ball.holdTimer) / Math.max(0.01, ball.holdDuration);
        ball.x = ball.holdX;
        ball.y = ball.holdY;
        ball.z = 0.08 + Math.sin(holdProgress * Math.PI) * 0.14;
        ball.vx = 0;
        ball.vy = 0;

        if (ball.holdTimer <= 0) {
          const releasedZone = ball.holdZone;
          ball.holdZone = null;
          ball.holdTimer = 0;
          ball.z = 0;

          if (releasedZone === 'vault') {
            this.vaultCooldown = 1.4;
            this.vaultFlashTimer = 0.7;
            ball.x = TOWER_VAULT_POS.x - 16;
            ball.y = TOWER_VAULT_POS.y + 20;
            ball.vx = -195 - Math.random() * 75;
            ball.vy = 265 + Math.random() * 80;
          } else if (releasedZone === 'fridge') {
            this.fridgeCooldown = 1.5;
            this.fridgeFlashTimer = 0.7;
            ball.x = COMMUNITY_FRIDGE_POS.x + 22;
            ball.y = COMMUNITY_FRIDGE_POS.y + 18;
            ball.vx = 185 + Math.random() * 70;
            ball.vy = 235 + Math.random() * 70;
          } else if (releasedZone === 'portal') {
            this.portalCooldown = 1.4;
            ball.x = PORTAL_POS.x - 18;
            ball.y = PORTAL_POS.y + 20;
            ball.vx = -225 - Math.random() * 90;
            ball.vy = 220 + Math.random() * 80;
          }
          this.events.onBallHoldRelease(releasedZone, ball);
        }
        continue;
      }

      // 2. Elevated Back Ramp with Brick-Wall Entry Portal -> Wall Warp -> Cross-Table Exit Portal
      if (ball.onRamp) {
        const entryPath = ball.onRamp === 'left' ? LEFT_RAMP_ENTRY_PATH : RIGHT_RAMP_ENTRY_PATH;
        const exitPath = ball.onRamp === 'left' ? LEFT_RAMP_EXIT_PATH : RIGHT_RAMP_EXIT_PATH;
        ball.rampT += dt * 0.88; // Deliberate, clearly readable ramp & wall-portal travel!

        if (ball.rampT >= 1) {
          const end = exitPath[exitPath.length - 1];
          const side = ball.onRamp;
          ball.x = end.x;
          ball.y = end.y;
          ball.z = 0;
          // Left ramp exits on RIGHT wall -> right inlane; Right ramp exits on LEFT wall -> left inlane
          ball.vx = side === 'left' ? -60 : 60;
          ball.vy = 195;
          ball.onRamp = null;
          ball.rampT = 0;
          ball.rampWarped = false;
          this.events.onRampComplete(side, ball);
        } else if (ball.rampT < 0.44) {
          // Climbing up the back ramp into the brick-wall entry portal
          const localT = ball.rampT / 0.44;
          const pos = this.samplePath(entryPath, localT);
          ball.x = pos.x;
          ball.y = pos.y;
          ball.z = pos.z;
          ball.vx = 0;
          ball.vy = 0;
        } else if (ball.rampT <= 0.56) {
          // Inside the wall-portal tunnel! Trigger warp flash once on entry
          if (!ball.rampWarped) {
            ball.rampWarped = true;
            if (ball.onRamp === 'left') this.rampPortalFlashLeft = 0.85;
            else this.rampPortalFlashRight = 0.85;
            this.events.onRampWallWarp(ball.onRamp, ball);
          }
          const exitStart = exitPath[0];
          ball.x = exitStart.x;
          ball.y = exitStart.y;
          ball.z = exitStart.z;
          ball.vx = 0;
          ball.vy = 0;
        } else {
          // Emerging from the matching side-wall exit portal onto the wireform return!
          const localT = (ball.rampT - 0.56) / 0.44;
          const pos = this.samplePath(exitPath, localT);
          ball.x = pos.x;
          ball.y = pos.y;
          ball.z = pos.z;
          ball.vx = 0;
          ball.vy = 0;
        }
        continue;
      }

      ball.z = 0;
      ball.vy += GRAVITY * dt;
      const drag = Math.pow(0.999, dt * 60);
      ball.vx *= drag;
      ball.vy *= drag;

      const spd = Math.hypot(ball.vx, ball.vy);
      if (spd > MAX_SPEED) {
        const s = MAX_SPEED / spd;
        ball.vx *= s;
        ball.vy *= s;
      }

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      if (ball.inShooterLane && ball.x < SHOOTER_LANE_LEFT - 8) {
        ball.inShooterLane = false;
      }

      if (ball.inShooterLane) {
        const plungerY = SHOOTER_REST_Y + this.plungerCharge * 34;
        if (ball.y > plungerY) {
          ball.y = plungerY;
          if (ball.vy > 0) ball.vy = -ball.vy * 0.15;
        }
      }

      for (const wall of this.walls) {
        this.collideBallSegment(ball, wall);
      }

      if (this.shieldActiveTimer > 0) {
        const hitShield = this.collideBallSegment(ball, this.tmpShieldSeg);
        if (hitShield) {
          ball.vy = Math.min(ball.vy, -510);
          ball.vx += (Math.random() - 0.5) * 115;
          this.events.onShieldBounce(ball);
        }
      }

      // Left Outlane Kickback (lit by The Dancer perk!)
      if (!ball.inShooterLane && this.kickbackLit && ball.vy > 40) {
        const distKb = Math.hypot(ball.x - LEFT_KICKBACK_POS.x, ball.y - LEFT_KICKBACK_POS.y);
        if (distKb < LEFT_KICKBACK_POS.radius) {
          ball.vy = -860;
          ball.vx = 18;
          this.kickbackLit = false;
          this.kickbackFlashTimer = 0.6;
          this.events.onKickbackFire(ball);
        }
      }

      for (const flipper of this.flippers) {
        this.collideBallFlipper(ball, flipper);
      }

      for (const bumper of this.bumpers) {
        const dx = ball.x - bumper.x;
        const dy = ball.y - bumper.y;
        const dist = Math.hypot(dx, dy);
        const minDist = ball.radius + bumper.radius;
        if (dist < minDist && dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x = bumper.x + nx * minDist;
          ball.y = bumper.y + ny * minDist;
          const currentOut = ball.vx * nx + ball.vy * ny;
          const kick = Math.max(bumper.impulse + this.bumperImpulseBoost, -currentOut * 0.78 + 250 + this.bumperImpulseBoost * 0.6);
          ball.vx = nx * kick + (Math.random() - 0.5) * 32;
          ball.vy = ny * kick + (Math.random() - 0.5) * 32;
          bumper.flashTimer = 0.22;
          this.events.onBumperHit(bumper, ball);
        }
      }

      // City-specific Wall Trapdoor / Side-Wall Portal (only active in cities with a trapdoor!)
      if (!ball.inShooterLane && this.activeWallTrapdoor && this.wallTrapdoorCooldown <= 0) {
        const td = this.activeWallTrapdoor;
        const distTd = Math.hypot(ball.x - td.x, ball.y - td.y);
        if (distTd < 24 + ball.radius * 0.5) {
          this.wallTrapdoorCooldown = 1.6;
          this.wallTrapdoorFlashTimer = 0.95;
          ball.x = td.exitX;
          ball.y = td.exitY;
          ball.vx = td.side === 'left' ? 210 : -210;
          ball.vy = 240;
          this.events.onWallTrapdoorEnter?.(td, ball);
          continue;
        }
      }

      for (const target of this.targets) {
        // Rallied crimson-hooded pop-up targets retract flush until the next crowdsourcing wave!
        if (target.category === 'rally' && target.lit) {
          continue;
        }
        // Community Fridge acts as a 2-second ball-hold goal pocket when hit!
        if (target.category === 'fridge') {
          const distFridge = Math.hypot(ball.x - COMMUNITY_FRIDGE_POS.x, ball.y - COMMUNITY_FRIDGE_POS.y);
          if (
            !ball.inShooterLane &&
            distFridge < COMMUNITY_FRIDGE_POS.radius + ball.radius * 0.55 &&
            this.fridgeCooldown <= 0 &&
            !this.isZoneHoldingBall('fridge')
          ) {
            target.cooldown = 0.5;
            target.flashTimer = 0.65;
            this.fridgeFlashTimer = 2.0;
            this.captureBallInHold(ball, 'fridge', COMMUNITY_FRIDGE_POS.x + 12, COMMUNITY_FRIDGE_POS.y + 8);
            this.events.onTargetHit(target, ball);
            break;
          }
        }

        const tx = -target.ny;
        const ty = target.nx;
        this.tmpTargetSeg.x1 = target.x - tx * target.halfW;
        this.tmpTargetSeg.y1 = target.y - ty * target.halfW;
        this.tmpTargetSeg.x2 = target.x + tx * target.halfW;
        this.tmpTargetSeg.y2 = target.y + ty * target.halfW;
        const hit = this.collideBallSegment(ball, this.tmpTargetSeg);
        if (hit && target.cooldown <= 0) {
          target.cooldown = 0.24;
          target.flashTimer = 0.35;
          this.events.onTargetHit(target, ball);
        }
      }
      if (ball.holdZone) continue;

      // Left Orbit Spinner Sensor (smooth pass-through, zero sticking!)
      if (!ball.inShooterLane && this.leftOrbitCooldown <= 0) {
        const dist = Math.hypot(ball.x - LEFT_ORBIT_SPINNER.x, ball.y - LEFT_ORBIT_SPINNER.y);
        if (dist < LEFT_ORBIT_SPINNER.radius) {
          const speed = Math.hypot(ball.vx, ball.vy);
          this.leftOrbitCooldown = 0.6;
          this.spinnerVelocity = Math.min(42, this.spinnerVelocity + Math.max(14, speed * 0.04));
          if (ball.vy < -150) {
            ball.vy = Math.min(ball.vy * 1.12, -620);
          }
          this.events.onOrbitPass('left', ball, speed);
        }
      }

      // Right Orbit Sensor (smooth pass-through!)
      if (!ball.inShooterLane && this.rightOrbitCooldown <= 0) {
        const dist = Math.hypot(ball.x - RIGHT_ORBIT_GATE.x, ball.y - RIGHT_ORBIT_GATE.y);
        if (dist < RIGHT_ORBIT_GATE.radius) {
          const speed = Math.hypot(ball.vx, ball.vy);
          this.rightOrbitCooldown = 0.6;
          if (ball.vy < -150) {
            ball.vy = Math.min(ball.vy * 1.12, -620);
          }
          this.events.onOrbitPass('right', ball, speed);
        }
      }

      // Upper Arch Secret Shot Sensor (top apex of the curved orbit arch!)
      if (!ball.inShooterLane && this.upperSecretCooldown <= 0) {
        const dist = Math.hypot(ball.x - UPPER_SECRET_POS.x, ball.y - UPPER_SECRET_POS.y);
        if (dist < UPPER_SECRET_POS.radius) {
          this.upperSecretCooldown = 0.9;
          this.upperSecretFlashTimer = 0.65;
          this.events.onUpperSecretHit(ball);
        }
      }

      // Tower Vault Lock Scoop (2-second physical ball hold!)
      if (!ball.inShooterLane && this.vaultCooldown <= 0 && !this.isZoneHoldingBall('vault')) {
        const dist = Math.hypot(ball.x - TOWER_VAULT_POS.x, ball.y - TOWER_VAULT_POS.y);
        if (dist < TOWER_VAULT_POS.radius) {
          this.vaultFlashTimer = 2.0;
          this.captureBallInHold(ball, 'vault', TOWER_VAULT_POS.x, TOWER_VAULT_POS.y);
          this.events.onTowerVaultEnter(ball);
          continue;
        }
      }

      if (!ball.inShooterLane && this.sprayCanCooldown <= 0) {
        const dx = ball.x - SPRAY_CAN_POS.x;
        const dy = ball.y - SPRAY_CAN_POS.y;
        const dist = Math.hypot(dx, dy);
        const minDist = ball.radius + SPRAY_CAN_POS.radius;
        if (dist < minDist && dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x = SPRAY_CAN_POS.x + nx * minDist;
          ball.y = SPRAY_CAN_POS.y + ny * minDist;
          const kick = 385;
          ball.vx = nx * kick;
          ball.vy = ny * kick;
          this.sprayCanSpin = Math.min(18, this.sprayCanSpin + 10);
          this.sprayCanCooldown = 0.22;
          this.events.onSprayCanHit(ball);
        }
      }

      // Brick Portal Lock Scoop (2-second physical ball hold!)
      if (!ball.inShooterLane && this.portalCooldown <= 0 && !this.isZoneHoldingBall('portal')) {
        const dist = Math.hypot(ball.x - PORTAL_POS.x, ball.y - PORTAL_POS.y);
        if (dist < PORTAL_POS.radius - 2) {
          this.captureBallInHold(ball, 'portal', PORTAL_POS.x, PORTAL_POS.y);
          this.events.onPortalEnter(ball);
          continue;
        }
      }

      if (!ball.inShooterLane && ball.vy < -190) {
        if (Math.hypot(ball.x - LEFT_RAMP_GATE.x, ball.y - LEFT_RAMP_GATE.y) < LEFT_RAMP_GATE.radius) {
          ball.onRamp = 'left';
          ball.rampT = 0;
          ball.rampWarped = false;
          this.events.onRampEnter?.('left', ball);
          continue;
        }
        if (Math.hypot(ball.x - RIGHT_RAMP_GATE.x, ball.y - RIGHT_RAMP_GATE.y) < RIGHT_RAMP_GATE.radius) {
          ball.onRamp = 'right';
          ball.rampT = 0;
          ball.rampWarped = false;
          this.events.onRampEnter?.('right', ball);
          continue;
        }
      }

      // Hidden Subway Ramp Entrances (mid-upper playfield recessed grates -> quick underground getaway!)
      if (!ball.inShooterLane && (ball.vx * ball.vx + ball.vy * ball.vy) > 14400) {
        if (
          this.subwayCooldownLeft <= 0 &&
          Math.hypot(ball.x - SUBWAY_LEFT_ENTRY.x, ball.y - SUBWAY_LEFT_ENTRY.y) < SUBWAY_LEFT_ENTRY.radius
        ) {
          this.enterSubway('left', ball);
          continue;
        }
        if (
          this.subwayCooldownRight <= 0 &&
          Math.hypot(ball.x - SUBWAY_RIGHT_ENTRY.x, ball.y - SUBWAY_RIGHT_ENTRY.y) < SUBWAY_RIGHT_ENTRY.radius
        ) {
          this.enterSubway('right', ball);
          continue;
        }
      }

      for (const lane of this.rollovers) {
        if (lane.cooldown <= 0 && Math.hypot(ball.x - lane.x, ball.y - lane.y) < lane.radius + ball.radius * 0.5) {
          lane.cooldown = 0.5;
          this.events.onRollover(lane, ball);
        }
      }
    }
  }

  private collideBallSegment(ball: Ball, seg: WallSegment): boolean {
    const abx = seg.x2 - seg.x1;
    const aby = seg.y2 - seg.y1;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 0.0001) return false;

    const t = Math.max(0, Math.min(1, ((ball.x - seg.x1) * abx + (ball.y - seg.y1) * aby) / lenSq));
    const cx = seg.x1 + abx * t;
    const cy = seg.y1 + aby * t;
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const distSq = dx * dx + dy * dy;
    const r = ball.radius;

    if (distSq >= r * r || distSq < 0.000001) return false;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;

    if (seg.oneWayNormal) {
      const sideDot = nx * seg.oneWayNormal.x + ny * seg.oneWayNormal.y;
      if (sideDot < 0) {
        return false;
      }
    }

    const pen = r - dist;
    ball.x += nx * pen;
    ball.y += ny * pen;

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      const rest = seg.restitution ?? 0.5;
      if (seg.kind === 'slingshot' && Math.abs(vn) > 75) {
        const kick = Math.max(410, -vn * rest);
        ball.vx += (kick - vn) * nx;
        ball.vy += (kick - vn) * ny;
        if (seg.slingSide === 'left') this.slingFlashLeft = 0.18;
        if (seg.slingSide === 'right') this.slingFlashRight = 0.18;
        this.events.onSlingshotHit(seg.slingSide ?? 'left', cx, cy);
      } else {
        ball.vx -= (1 + rest) * vn * nx;
        ball.vy -= (1 + rest) * vn * ny;
        if (seg.kind === 'guide' && aby > 0) {
          const len = Math.sqrt(lenSq);
          const tx = abx / len;
          const ty = aby / len;
          const vt = ball.vx * tx + ball.vy * ty;
          const minRollSpeed = 200;
          if (vt < minRollSpeed) {
            const boost = (minRollSpeed - vt) * 0.32;
            ball.vx += tx * boost;
            ball.vy += ty * boost;
          }
        }
      }
      return true;
    }
    return false;
  }

  private collideBallFlipper(ball: Ball, f: Flipper): void {
    const tipX = f.pivotX + Math.cos(f.angle) * f.length;
    const tipY = f.pivotY + Math.sin(f.angle) * f.length;

    const abx = tipX - f.pivotX;
    const aby = tipY - f.pivotY;
    const lenSq = abx * abx + aby * aby;
    const t = Math.max(0, Math.min(1, ((ball.x - f.pivotX) * abx + (ball.y - f.pivotY) * aby) / lenSq));

    const cx = f.pivotX + abx * t;
    const cy = f.pivotY + aby * t;
    const localRadius = f.baseRadius + (f.tipRadius - f.baseRadius) * t;
    const minDist = ball.radius + localRadius;

    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const distSq = dx * dx + dy * dy;

    if (distSq >= minDist * minDist || distSq < 0.000001) return;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;

    ball.x = cx + nx * minDist;
    ball.y = cy + ny * minDist;

    const rx = cx - f.pivotX;
    const ry = cy - f.pivotY;
    const surfVx = -f.angularVelocity * ry;
    const surfVy = f.angularVelocity * rx;

    const relVx = ball.vx - surfVx;
    const relVy = ball.vy - surfVy;
    const relVn = relVx * nx + relVy * ny;

    if (relVn < 0) {
      const isSwingingUp =
        (f.side === 'left' && f.angularVelocity < -1.0) ||
        (f.side === 'right' && f.angularVelocity > 1.0);
      const rest = isSwingingUp ? 0.56 : 0.25;
      ball.vx -= (1 + rest) * relVn * nx;
      ball.vy -= (1 + rest) * relVn * ny;

      if (isSwingingUp) {
        const leverage = 0.68 + t * 0.62;
        ball.vx += surfVx * 0.22 * leverage;
        ball.vy += surfVy * 0.27 * leverage;
      }

      const impactStrength = Math.abs(relVn) + (isSwingingUp ? 120 : 0);
      const cd = f.side === 'left' ? this.flipperHitCooldownLeft : this.flipperHitCooldownRight;
      if (cd <= 0 && (isSwingingUp || impactStrength > 105)) {
        if (f.side === 'left') {
          this.flipperHitCooldownLeft = 0.14;
        } else {
          this.flipperHitCooldownRight = 0.14;
        }
        this.events.onFlipperHit?.(f.side, cx, cy, impactStrength, isSwingingUp);
      }
    }
  }

  private resolveBallBallCollisions(): void {
    const n = this.balls.length;
    for (let i = 0; i < n; i++) {
      const a = this.balls[i];
      if (a.onRamp || a.holdZone || a.inSubway) continue;
      for (let j = i + 1; j < n; j++) {
        const b = this.balls[j];
        if (b.onRamp || b.holdZone || b.inSubway) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const jImp = -(1 + 0.85) * velAlongNormal * 0.5;
            a.vx -= jImp * nx;
            a.vy -= jImp * ny;
            b.vx += jImp * nx;
            b.vy += jImp * ny;
          }
        }
      }
    }
  }
}
