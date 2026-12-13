import type {
  BallEntity,
  Bumper,
  DropTarget,
  FlipperState,
  HideawayScoop,
  LodgeFurnitureTarget,
  RampId,
  RolloverLane,
  StandupTarget,
} from './types';

export interface WallSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  restitution?: number;
  isSlingshot?: boolean;
  slingshotKick?: number;
  isOneWayGate?: boolean;
  isDinerExitOnly?: boolean;
  isBookshelfDoor?: boolean;
  shooterOnly?: boolean;
  playOnly?: boolean;
  hideMesh?: boolean;
}

export interface RampPoint {
  x: number;
  y: number;
  z: number;
}

export interface PhysicsCallbacks {
  onBumperHit: (bumper: Bumper, ball: BallEntity) => void;
  onSlingshotHit: (ball: BallEntity) => void;
  onDropTargetHit: (target: DropTarget, ball: BallEntity) => void;
  onStandupTargetHit: (target: StandupTarget, ball: BallEntity) => void;
  onLodgeFurnitureHit: (target: LodgeFurnitureTarget, ball: BallEntity) => void;
  onRolloverHit: (lane: RolloverLane, ball: BallEntity) => void;
  onHideawayEnter: (scoop: HideawayScoop, ball: BallEntity) => void;
  onHideawayKickout: (scoop: HideawayScoop, ball: BallEntity) => void;
  onPortalEnter: (ball: BallEntity) => void;
  onCoffeeTargetHit: (ball: BallEntity) => void;
  onMysteryTargetHit: (ball: BallEntity) => void;
  onGoldenPearlHit: (ball: BallEntity) => void;
  onCeilingFanHazard: (ball: BallEntity) => void;
  onAngelBallSave: (ball: BallEntity) => void;
  onLockerEject: (ball: BallEntity) => void;
  onLockerHomeDoorTrap: (ball: BallEntity) => void;
  onStoplightHit: (ball: BallEntity) => void;
  onRampEnter: (rampId: RampId, ball: BallEntity) => void;
  onRampComplete: (rampId: RampId, ball: BallEntity) => void;
  onDinerReturnToShooter: (ball: BallEntity) => void;
  onSoftLaunchToDiner?: (ball: BallEntity) => void;
  onPortalRescue: (ball: BallEntity, fromX: number, fromZ: number) => void;
  onOutlanePostHit?: (side: 'left' | 'right', x: number, z: number, ball: BallEntity) => void;
  onBallDrain: (ball: BallEntity) => void;
}

export const TABLE_BOUNDS = {
  minX: -7.2,
  maxX: 7.2,
  shooterDividerX: 5.9,
  minZ: -16.6,
  maxZ: 12.8,
  ballRadius: 0.36,
};

export const PORTAL_POS = { x: -1.3, z: 1.8, radius: 0.72 };
export const GOLDEN_PEARL_POS = { x: -1.3, z: 3.45, radius: 0.74 };
// Coffee Cup positioned cleanly in upper-center pocket (clear of Owl Cave & Sheriff Ramp!)
export const COFFEE_TARGET_POS = { x: -1.45, z: -11.35, radius: 0.54 };
export const MYSTERY_TARGET_POS = { x: -1.25, z: -2.15, radius: 0.66 };
export const BONUS_BELL_POS = { x: 0.85, z: -3.55 };
// Center playfield hanging stoplight over the ramp area & "Gotta Light?" lighter target
export const STOPLIGHT_POS = { x: -0.55, z: -3.65, radius: 0.60 };
export const GOTTA_LIGHT_POS = { x: 1.55, z: -1.45 };
export const LOCKER_EJECT_POS = { x: -6.62, z: 4.15, radius: 0.78 };
export const LOCKER_DOOR_POS = { x: -6.88, z: 2.85, radius: 0.72 };
export const OWL_CAVE_POS = { x: -3.75, z: -13.65, radius: 0.56 };
export const RAILCAR_TARGET_POS = { x: 9.10, z: -6.95 };
export const MEALS_EDGE_POS = { x: 5.56, z: 5.95 };
// 777 Slot Machine in the expanded Left Casino Room
export const SLOT_MACHINE_POS = { x: -9.75, z: -4.25 };
export const SLOT_LANE_ENTRY_POS = { x: -7.2, z: -4.25 };
// Rotating Bookshelf & Secret Back-Left Timber Study Cabin
export const BOOKSHELF_POS = { x: -7.2, z: -9.4 };
export const BOOKSHELF_SWITCH_POS = { x: -6.55, z: -6.75 };
export const CEDAR_LOG_POS = { x: -5.55, z: -10.05 };
export const DIARY_POS = { x: -3.75, z: -10.65 };
// Donut cleanly spaced in the lower-left Pinecrest Diner (clear of archway, percolator & jukebox)
export const DONUT_POS = { x: 8.20, z: 3.15 };
// Ceiling Fan moved to far-left outlane/drain to occasionally block the left drain as a ball save!
export const CEILING_FAN_POS = { x: -6.68, z: 8.15, radius: 0.96 };
// Guardian Angel appears occasionally at the center drain / BALL SAVE lane to save falling balls!
export const CENTER_ANGEL_POS = { x: -0.71, z: 11.25, radius: 1.02 };
export const ROADHOUSE_BOOTH_POS = { x: -3.15, z: -12.05 };
// Symmetrical upper-flank extra-ball skill targets
export const TRACKER_POS = { x: 4.95, z: -8.15 };
export const WHISPERER_POS = { x: -5.45, z: -6.45 };
export const WELCOME_SIGN_POS = { x: -4.95, z: -11.55 };
// Percolator cleanly spaced in the lower-right Pinecrest Diner (zero overlap with diner booth or targets)
export const PERCOLATOR_POS = { x: 10.55, z: 2.75 };
export const WHITE_HORSE_POS = { x: 5.05, z: -11.95 };
export const FOOTBALL_POS = { x: 3.35, z: -13.45 };
export const BORDER_POS = { x: 4.35, z: -12.65 };
export const DINER_DOOR_POS = { x: 6.55, z: -4.05 };
export const DINER_ROOM_DOOR_POS = { x: 9.2, z: 1.45 };
export const RAMP_ENTRY_POS = { x: -3.8, z: -3.65, radius: 1.08 };
export const TIMBERLINE_RAMP_ENTRY_POS = { x: 2.25, z: -2.95, radius: 1.12 };
// Third skill ramp aimed from upper-left / lower-right flippers up to the Roadhouse Stage
export const ROADHOUSE_RAMP_ENTRY_POS = { x: -6.55, z: -2.55, radius: 0.94 };

// Elevated Sheriff's Station & Waterfall Loop spline (Left Ramp — lower tier, clean right return feeding upper-right flipper)
export const RAMP_SPLINE: RampPoint[] = [
  { x: -3.8, y: 0.12, z: -3.65 },
  { x: -4.2, y: 0.64, z: -7.2 },
  { x: -4.05, y: 1.24, z: -11.4 },
  { x: -2.2, y: 1.50, z: -14.2 },
  { x: 0.4, y: 1.54, z: -14.8 },
  { x: 3.1, y: 1.40, z: -13.2 },
  { x: 5.05, y: 1.12, z: -9.6 },
  { x: 5.30, y: 0.82, z: -4.9 },
  { x: 5.30, y: 0.22, z: 0.25 },
];

// Second Elevated Ramp: Cedar Ridge Lodge Log-Cabin Ramp (Right Ramp -> High Upper Lodge -> Left Return, cleanly above Sheriff Ramp & electric_left box!)
export const TIMBERLINE_RAMP_SPLINE: RampPoint[] = [
  { x: 2.25, y: 0.14, z: -2.95 },
  { x: 3.35, y: 0.96, z: -6.85 },
  { x: 4.25, y: 1.78, z: -10.85 },
  { x: 4.35, y: 2.22, z: -13.65 },
  { x: 2.35, y: 2.26, z: -14.35 },
  { x: -0.45, y: 2.16, z: -13.15 },
  { x: -3.25, y: 1.98, z: -10.05 },
  { x: -5.45, y: 2.12, z: -5.4 },
  { x: -5.65, y: 2.10, z: -2.2 },
  { x: -5.25, y: 0.24, z: 0.05 },
];

// Third Elevated Ramp: Clear path up to the Elevated Velvet Stage + visible outer-left return chute into the LEFT INLANE feeding the lower-left flipper!
export const ROADHOUSE_RAMP_SPLINE: RampPoint[] = [
  { x: -6.55, y: 0.16, z: -2.55 },
  { x: -7.55, y: 1.52, z: -5.15 },
  { x: -8.45, y: 2.62, z: -8.65 },
  { x: -9.10, y: 2.86, z: -11.75 },
  { x: -9.65, y: 2.62, z: -14.15 },
  { x: -10.35, y: 2.42, z: -12.40 },
  { x: -10.45, y: 2.12, z: -8.35 },
  { x: -9.25, y: 1.78, z: -3.65 },
  { x: -7.15, y: 1.38, z: 0.45 },
  { x: -6.05, y: 0.78, z: 3.35 },
  { x: -5.80, y: 0.22, z: 5.75 },
];

export class PinballPhysics {
  public balls: BallEntity[] = [];
  public flippers: FlipperState[] = [];
  public walls: WallSegment[] = [];
  public bumpers: Bumper[] = [];
  public dropTargets: DropTarget[] = [];
  public standupTargets: StandupTarget[] = [];
  public lodgeFurniture: LodgeFurnitureTarget[] = [];
  public rolloverLanes: RolloverLane[] = [];
  public hideaways: HideawayScoop[] = [];

  private nextBallId = 1;
  private gravity = 31.5; // Readable, controllable pinball slope acceleration along +Z
  private maxSpeed = 48.0;
  private coffeeCooldown = 0;
  private mysteryCooldown = 0;
  private splineScratch: RampPoint = { x: 0, y: 0, z: 0 };

  constructor() {
    this.buildTableGeometry();
  }

  public resetTable(): void {
    this.balls = [];
    this.coffeeCooldown = 0;
    this.mysteryCooldown = 0;
    for (const f of this.flippers) {
      f.pressed = false;
      f.angle = f.restAngle;
      f.prevAngle = f.restAngle;
      f.angularVelocity = 0;
      f.kickWindow = 0;
    }
    for (const dt of this.dropTargets) {
      dt.down = Boolean(dt.popupOnly);
      dt.hitFlash = 0;
    }
    for (const st of this.standupTargets) {
      st.lit = false;
      st.down = false;
      st.hitFlash = 0;
    }
    for (const lf of this.lodgeFurniture) {
      lf.hit = false;
      lf.hitFlash = 0;
    }
    for (const rl of this.rolloverLanes) {
      rl.lit = false;
      rl.hitFlash = 0;
      rl.cooldown = 0;
    }
    for (const hw of this.hideaways) {
      hw.cooldown = 0;
      hw.hitFlash = 0;
    }
    for (const b of this.bumpers) {
      b.hitFlash = 0;
    }
  }

  public resetLodgeFurniture(): void {
    for (const lf of this.lodgeFurniture) {
      lf.hit = false;
      lf.hitFlash = 0;
    }
  }

  public resetDropTargets(zone: DropTarget['zone']): void {
    for (const dt of this.dropTargets) {
      if (dt.zone === zone && !dt.popupOnly) {
        dt.down = false;
        dt.hitFlash = 0.6;
      }
    }
  }

  public hidePopupLodgeCurtains(): void {
    for (const dt of this.dropTargets) {
      if (dt.popupOnly) {
        dt.down = true;
        dt.hitFlash = 0;
      }
    }
  }

  public popUpNextLodgeCurtain(count = 1): DropTarget[] {
    const candidates = this.dropTargets.filter((dt) => {
      if (!dt.popupOnly || !dt.down) return false;
      // Avoid popping up directly on top of an active ball
      for (const b of this.balls) {
        if (b.pendingRemoval) continue;
        const dx = b.x - dt.x;
        const dz = b.z - dt.z;
        if (dx * dx + dz * dz < 1.15 * 1.15) return false;
      }
      return true;
    });
    const popped: DropTarget[] = [];
    while (popped.length < count && candidates.length > 0) {
      const idx = Math.floor(Math.random() * candidates.length);
      const chosen = candidates.splice(idx, 1)[0];
      chosen.down = false;
      chosen.hitFlash = 1.0;
      popped.push(chosen);
    }
    return popped;
  }

  public resetStandupTargets(zone: StandupTarget['zone']): void {
    for (const st of this.standupTargets) {
      if (st.zone === zone) {
        st.down = false;
        st.lit = false;
        st.hitFlash = 0.6;
      }
    }
  }

  public resetTownSignLanes(): void {
    for (const rl of this.rolloverLanes) {
      if (rl.zone === 'town_sign') {
        rl.lit = false;
        rl.hitFlash = 0.7;
      }
    }
  }

  public resetOncePerBallTargets(): void {
    for (const st of this.standupTargets) {
      if (st.disappearsOnHit) {
        st.down = false;
        st.lit = false;
        st.hitFlash = 0.5;
      }
    }
    for (const rl of this.rolloverLanes) {
      if (rl.oncePerBall) {
        rl.lit = false;
        rl.hitFlash = 0.5;
        rl.cooldown = 0;
      }
    }
  }

  public spawnBallInShooter(): BallEntity {
    const ball: BallEntity = {
      id: this.nextBallId++,
      x: 6.55,
      z: 11.45,
      y: TABLE_BOUNDS.ballRadius,
      vx: 0,
      vz: 0,
      radius: TABLE_BOUNDS.ballRadius,
      inShooterLane: true,
      touchedFlipper: false,
      onRamp: false,
      rampId: null,
      rampT: 0,
      lastCompletedRamp: null,
      rampRollback: false,
      rampPeakT: 0,
      rampVelT: 0,
      rampCooldown: 0,
      scoopId: null,
      scoopTimer: 0,
      portalCooldown: 0,
      launchGraceTimer: 0,
      trail: [],
    };
    this.balls.push(ball);
    return ball;
  }

  public spawnExtraBall(x: number, z: number, vx: number, vz: number): BallEntity {
    const ball: BallEntity = {
      id: this.nextBallId++,
      x,
      z,
      y: TABLE_BOUNDS.ballRadius,
      vx,
      vz,
      radius: TABLE_BOUNDS.ballRadius,
      inShooterLane: false,
      touchedFlipper: true,
      onRamp: false,
      rampId: null,
      rampT: 0,
      lastCompletedRamp: null,
      rampRollback: false,
      rampPeakT: 0,
      rampVelT: 0,
      rampCooldown: 0,
      scoopId: null,
      scoopTimer: 0,
      portalCooldown: 2.6,
      launchGraceTimer: 0,
      trail: [],
    };
    this.balls.push(ball);
    return ball;
  }

  public outlanePostsActive: [boolean, boolean] = [false, false];
  public outlanePostRadius = 0.24;

  public removeBall(ball: BallEntity): void {
    ball.pendingRemoval = true;
    ball.vx = 0;
    ball.vz = 0;
  }

  public getActiveBallCount(): number {
    let count = 0;
    for (const b of this.balls) {
      if (!b.pendingRemoval) count++;
    }
    return count;
  }

  public hasBallInShooter(): boolean {
    return this.balls.some((b) => !b.pendingRemoval && b.inShooterLane);
  }

  public launchShooterBalls(charge: number): boolean {
    let launched = false;
    // Calibrated skill-shot plunger curve for gravity = 31.5:
    // - Soft plunges (charge < 0.40) climb smoothly into the upper shooter lane and deflect cleanly into Pinecrest Diner
    // - Medium-to-full plunges (charge >= 0.40) arc cleanly around the top arch into P-I-E / Coffee / Owl Cave
    const clamped = Math.max(0.15, Math.min(1, charge));
    const speed =
      clamped < 0.4
        ? 29.5 + ((clamped - 0.15) / 0.25) * 5.8
        : 40.5 + ((clamped - 0.4) / 0.6) * 14.5;
    for (const b of this.balls) {
      if (!b.pendingRemoval && b.inShooterLane && b.z > 8.5) {
        b.vz = -speed;
        b.vx = (Math.random() - 0.5) * 0.24;
        launched = true;
      }
    }
    return launched;
  }

  public setFlippers(side: 'left' | 'right', pressed: boolean): boolean {
    let changed = false;
    for (const f of this.flippers) {
      if (f.side === side && f.pressed !== pressed) {
        f.pressed = pressed;
        if (pressed) {
          f.kickWindow = 0.058;
        }
        changed = true;
      }
    }
    return changed;
  }

  public nudge(dx: number, dz: number): void {
    for (const b of this.balls) {
      if (!b.pendingRemoval && !b.inShooterLane && !b.onRamp && !b.scoopId) {
        b.vx += dx * 8.2;
        b.vz += dz * 7.2;
      }
    }
  }

  private buildTableGeometry(): void {
    this.walls = [];
    const { minX, maxX, shooterDividerX, maxZ } = TABLE_BOUNDS;

    // --- SHOOTER LANE WALLS (only active while ball is launching in shooter lane) ---
    this.walls.push({ x1: shooterDividerX, z1: -9.4, x2: shooterDividerX, z2: maxZ, restitution: 0.58, shooterOnly: true, hideMesh: true });
    this.walls.push({ x1: maxX, z1: -9.4, x2: maxX, z2: maxZ, restitution: 0.68, shooterOnly: true, hideMesh: true });
    this.walls.push({ x1: shooterDividerX, z1: 12.15, x2: maxX, z2: 12.15, restitution: 0.25 });

    // One-way gate at top of shooter lane (seals cleanly to top arch at z=-13.53 so active balls exit onto table and never re-enter shooter lane)
    this.walls.push({ x1: shooterDividerX, z1: -13.55, x2: shooterDividerX, z2: -9.4, isOneWayGate: true, restitution: 0.45 });

    // --- OUTER LEFT WALL + EXPANDED WESTERN WING (TIMBER STUDY + 777 CASINO ROOM) ---
    // Back-left Rotating Bookshelf doorway (z = -9.4 to -7.5): swings open for direct upper-playfield access into Timber Study!
    this.walls.push({ x1: minX, z1: -9.4, x2: minX, z2: -7.5, restitution: 0.65, isBookshelfDoor: true, hideMesh: true });
    // Continuous outer western perimeter framing Timber Study & expanded 777 Casino Room
    this.walls.push({ x1: minX, z1: -9.4, x2: -10.35, z2: -11.45, restitution: 0.64, playOnly: true });
    this.walls.push({ x1: -10.35, z1: -11.45, x2: -10.95, z2: -10.75, restitution: 0.68, playOnly: true });
    this.walls.push({ x1: -10.95, z1: -10.75, x2: -10.95, z2: -2.55, restitution: 0.68, playOnly: true });
    this.walls.push({ x1: -10.95, z1: -2.55, x2: -9.85, z2: -1.95, restitution: 0.56, playOnly: true });
    this.walls.push({ x1: -9.85, z1: -1.95, x2: minX, z2: -1.65, restitution: 0.48, playOnly: true }); // sloped return to upper-left flipper
    // Lower left outer wall (z = -1.65 to 9.6; hideMesh since leftRailLower forms the clean cabinet rail)
    this.walls.push({ x1: minX, z1: -1.65, x2: minX, z2: 9.6, restitution: 0.68, hideMesh: true });
    // Locker pocket upper deflector (prevents balls wedging behind upper-left flipper) & bottom spring bounceback!
    this.walls.push({ x1: minX, z1: 1.35, x2: -6.68, z2: 1.85, restitution: 0.84, playOnly: true });
    this.walls.push({ x1: minX, z1: 4.75, x2: -6.28, z2: 5.45, isSlingshot: true, slingshotKick: 20.0, restitution: 0.92, playOnly: true });

    // --- RIGHT MAIN WALL: 4 WIDE OPEN BIDIRECTIONAL DINER DOORS/GATES ---
    // Upper right playfield divider above Door 0 (Door 0: z = -5.45..-2.65)
    this.walls.push({ x1: shooterDividerX, z1: -9.4, x2: shooterDividerX, z2: -5.45, restitution: 0.62, playOnly: true });
    // Thin door jamb pillars separating the 4 open two-way Diner doorways (no blocking one-way walls!)
    // Door 1: z = -2.45..-0.25 | Door 2: z = 0.25..2.95 | Door 3: z = 3.45..5.65
    this.walls.push({ x1: shooterDividerX, z1: -2.65, x2: shooterDividerX, z2: -2.45, restitution: 0.62, playOnly: true });
    this.walls.push({ x1: shooterDividerX, z1: -0.25, x2: shooterDividerX, z2: 0.25, restitution: 0.62, playOnly: true });
    this.walls.push({ x1: shooterDividerX, z1: 2.95, x2: shooterDividerX, z2: 3.45, restitution: 0.62, playOnly: true });
    // Lower right divider (below Lower Diner Gate down to drain)
    this.walls.push({ x1: shooterDividerX, z1: 5.65, x2: shooterDividerX, z2: maxZ, restitution: 0.58, playOnly: true });
    // Active-play threshold seal at z = 5.65 across the shooter corridor so balls passing through Door 3 stay between main playfield & Diner instead of dropping into the lower shooter lane
    this.walls.push({ x1: shooterDividerX, z1: 5.65, x2: 7.38, z2: 5.65, restitution: 0.66, playOnly: true, hideMesh: true });
    // Outer right cabinet rail below & above the Diner Side Area (hideMesh where rightRailLower/Upper already render)
    this.walls.push({ x1: maxX, z1: 5.65, x2: maxX, z2: maxZ, restitution: 0.66, playOnly: true, hideMesh: true });
    this.walls.push({ x1: maxX, z1: -9.4, x2: maxX, z2: -6.9, restitution: 0.66, playOnly: true, hideMesh: true });

    // --- SECRET DINER SIDE PLAYFIELD (STRAIGHT RECTANGULAR PERIMETER FLUSH WITH DINER FLOOR: x in [7.38, 11.82], z in [-7.50, 10.60]) ---
    // Clean entry funnel from Diner Doorway into the straight rectangular Diner room
    this.walls.push({ x1: shooterDividerX, z1: -5.45, x2: 7.38, z2: -7.50, restitution: 0.64, playOnly: true });
    // Straight top Diner wall flush with top edge of checkered floor (rendered by custom retro diner wall)
    this.walls.push({ x1: 7.38, z1: -7.50, x2: 11.82, z2: -7.50, restitution: 0.68, playOnly: true, hideMesh: true });
    // Straight far-right Diner outer wall flush with outer edge of checkered floor (clean rebound back toward exits)
    this.walls.push({ x1: 11.82, z1: -7.50, x2: 11.82, z2: 10.60, restitution: 0.76, playOnly: true, hideMesh: true });
    // Straight bottom Diner wall flush with bottom edge of checkered floor
    this.walls.push({ x1: 11.82, z1: 10.60, x2: 7.38, z2: 10.60, restitution: 0.68, playOnly: true, hideMesh: true });
    // Left guide wall along shooter lane below the lower return chute (hideMesh to avoid double-wall seam with rightRailLower)
    this.walls.push({ x1: 7.38, z1: 10.60, x2: 7.38, z2: 5.65, restitution: 0.56, playOnly: true, hideMesh: true });

    // Curved top arch (semicircle center (0, -9.4), radius 7.2 -> extends to z = -16.6!)
    const archSegs = 26;
    const cx = 0;
    const cz = -9.4;
    const rad = 7.2;
    for (let i = 0; i < archSegs; i++) {
      const a1 = Math.PI + (i / archSegs) * Math.PI;
      const a2 = Math.PI + ((i + 1) / archSegs) * Math.PI;
      this.walls.push({
        x1: cx + Math.cos(a1) * rad,
        z1: cz + Math.sin(a1) * rad,
        x2: cx + Math.cos(a2) * rad,
        z2: cz + Math.sin(a2) * rad,
        restitution: 0.70,
      });
    }

    // Owl Cave rocky flanking guides (tucked along upper-left arch, completely clear of P-I-E lanes!)
    this.walls.push({ x1: -4.45, z1: -13.05, x2: -4.30, z2: -14.20, restitution: 0.62 });
    this.walls.push({ x1: -3.05, z1: -13.05, x2: -3.20, z2: -14.20, restitution: 0.62 });

    // Bottom drain apron (widened center drain matching shorter, more challenging bottom flippers)
    this.walls.push({ x1: minX, z1: 9.6, x2: -3.80, z2: 11.45, restitution: 0.38 });
    this.walls.push({ x1: -3.80, z1: 11.45, x2: -2.05, z2: 12.6, restitution: 0.32 });
    this.walls.push({ x1: shooterDividerX, z1: 9.5, x2: 2.38, z2: 11.45, restitution: 0.38 });
    this.walls.push({ x1: 2.38, z1: 11.45, x2: 0.65, z2: 12.6, restitution: 0.32 });

    // Left & Right Inlane guides feeding lower flippers cleanly (right guide shifted slightly right + beveled cap to reduce cheap right-outlane drains)
    this.walls.push({ x1: -6.25, z1: 5.5, x2: -6.25, z2: 8.05, restitution: 0.38 });
    this.walls.push({ x1: -6.25, z1: 8.05, x2: -3.84, z2: 9.56, restitution: 0.36 });
    this.walls.push({ x1: 5.26, z1: 5.32, x2: 5.14, z2: 5.52, restitution: 0.72 });
    this.walls.push({ x1: 5.14, z1: 5.52, x2: 5.14, z2: 7.95, restitution: 0.38 });
    this.walls.push({ x1: 5.14, z1: 7.95, x2: 2.42, z2: 9.56, restitution: 0.36 });

    // Left Slingshot triangle (controlled solenoid kick)
    this.walls.push({ x1: -5.35, z1: 5.45, x2: -3.82, z2: 8.2, isSlingshot: true, slingshotKick: 21.5, restitution: 0.94 });
    this.walls.push({ x1: -5.35, z1: 5.45, x2: -5.35, z2: 7.55, restitution: 0.58 });
    this.walls.push({ x1: -5.35, z1: 7.55, x2: -3.82, z2: 8.2, restitution: 0.58 });

    // Right Slingshot triangle (controlled solenoid kick)
    this.walls.push({ x1: 4.05, z1: 5.45, x2: 2.52, z2: 8.1, isSlingshot: true, slingshotKick: 21.5, restitution: 0.94 });
    this.walls.push({ x1: 4.05, z1: 5.45, x2: 4.05, z2: 7.5, restitution: 0.58 });
    this.walls.push({ x1: 4.05, z1: 7.5, x2: 2.52, z2: 8.1, restitution: 0.58 });

    // Upper Flipper back-guide rails (right guide trimmed so Diner doors 1 & 2 stay wide open both ways!)
    this.walls.push({ x1: -7.15, z1: -1.0, x2: -6.02, z2: 0.85, restitution: 0.34 });
    this.walls.push({ x1: 5.48, z1: 0.18, x2: 4.86, z2: 1.05, restitution: 0.32 });

    // Sheriff Ramp guide walls (widened funnel for clean, reliable ramp entry)
    this.walls.push({ x1: -5.15, z1: -1.9, x2: -4.75, z2: -4.2, restitution: 0.60 });
    this.walls.push({ x1: -2.45, z1: -1.9, x2: -2.85, z2: -4.2, restitution: 0.60 });

    // Top rollover P-I-E lane dividers (clear of White Horse target)
    this.walls.push({ x1: -0.8, z1: -15.45, x2: -0.8, z2: -14.25, restitution: 0.58 });
    this.walls.push({ x1: 0.8, z1: -15.45, x2: 0.8, z2: -14.25, restitution: 0.58 });

    // Four Flippers (right flippers tuned to aim cleanly into the main playfield & Diner doors rather than over-swinging into the right outlane)
    this.flippers = [
      {
        id: 'lower_left',
        side: 'left',
        pivotX: -3.80,
        pivotZ: 9.65,
        length: 2.38,
        radiusBase: 0.24,
        radiusTip: 0.14,
        restAngle: 0.44,
        activeAngle: -0.62,
        angle: 0.44,
        prevAngle: 0.44,
        angularVelocity: 0,
        pressed: false,
        kickWindow: 0,
      },
      {
        id: 'lower_right',
        side: 'right',
        pivotX: 2.38,
        pivotZ: 9.65,
        length: 2.38,
        radiusBase: 0.24,
        radiusTip: 0.14,
        restAngle: Math.PI - 0.44,
        activeAngle: Math.PI + 0.54,
        angle: Math.PI - 0.44,
        prevAngle: Math.PI - 0.44,
        angularVelocity: 0,
        pressed: false,
        kickWindow: 0,
      },
      {
        id: 'upper_left',
        side: 'left',
        pivotX: -5.95,
        pivotZ: 0.9,
        length: 1.90,
        radiusBase: 0.27,
        radiusTip: 0.17,
        restAngle: 0.46,
        activeAngle: -0.56,
        angle: 0.46,
        prevAngle: 0.46,
        angularVelocity: 0,
        pressed: false,
        kickWindow: 0,
      },
      {
        id: 'upper_right',
        side: 'right',
        pivotX: 4.82,
        pivotZ: 1.15,
        length: 2.02,
        radiusBase: 0.27,
        radiusTip: 0.17,
        restAngle: Math.PI - 0.44,
        activeAngle: Math.PI + 0.54,
        angle: Math.PI - 0.44,
        prevAngle: Math.PI - 0.44,
        angularVelocity: 0,
        pressed: false,
        kickWindow: 0,
      },
    ];

    // 9 Pop Bumpers (crisp, readable solenoid kicks)
    this.bumpers = [
      { id: 'forest_b1', zone: 'forest', x: -2.25, z: -8.35, radius: 0.64, kickSpeed: 19.5, hitFlash: 0, points: 1500, label: 'PINE' },
      { id: 'forest_b2', zone: 'forest', x: 0.15, z: -7.55, radius: 0.64, kickSpeed: 19.5, hitFlash: 0, points: 1500, label: 'CEDAR' },
      { id: 'forest_b3', zone: 'forest', x: -1.15, z: -5.65, radius: 0.64, kickSpeed: 19.5, hitFlash: 0, points: 1500, label: 'STUMP' },
      { id: 'electric_left', zone: 'electric', x: -5.05, z: -2.35, radius: 0.44, kickSpeed: 17.5, hitFlash: 0, points: 2500, label: 'WEST COIL' },
      { id: 'electric_right', zone: 'electric', x: -2.55, z: -2.35, radius: 0.44, kickSpeed: 17.5, hitFlash: 0, points: 2500, label: 'EAST COIL' },
      // Secret Diner Side Playfield Bumpers (3-bumper cluster cleanly spaced on checkered Pinecrest Diner floor!)
      { id: 'diner_side_b1', zone: 'diner_side', x: 8.35, z: -5.15, radius: 0.46, kickSpeed: 18.5, hitFlash: 0, points: 3500, label: 'ESPRESSO' },
      { id: 'diner_pie_post', zone: 'diner_side', x: 9.65, z: -2.05, radius: 0.46, kickSpeed: 18.5, hitFlash: 0, points: 3500, label: 'BURGER' },
      { id: 'diner_side_b2', zone: 'diner_side', x: 8.45, z: -0.55, radius: 0.46, kickSpeed: 18.5, hitFlash: 0, points: 3500, label: 'BOOTH' },
      // Secret Back-Left Timber Study Bumper
      { id: 'forest_side_b1', zone: 'forest_side', x: -8.85, z: -9.25, radius: 0.46, kickSpeed: 17.5, hitFlash: 0, points: 3500, label: 'STUDY LAMP' },
    ];

    // 14 Drop Targets (Red Curtain Lodge x5 + x3 pop-up when Lodge opens, Pinecrest Diner x3, Owl Perch x3)
    this.dropTargets = [
      { id: 'lodge_l1', zone: 'lodge', x: -4.8, z: 2.75, width: 0.88, angle: Math.PI / 2 - 0.14, down: false, hitFlash: 0, label: 'CURTAIN' },
      { id: 'lodge_l2', zone: 'lodge', x: -4.55, z: 3.85, width: 0.88, angle: Math.PI / 2 - 0.18, down: false, hitFlash: 0, label: 'CURTAIN' },
      { id: 'lodge_l3', zone: 'lodge', x: -4.25, z: 4.95, width: 0.88, angle: Math.PI / 2 - 0.22, down: false, hitFlash: 0, label: 'CURTAIN' },
      { id: 'lodge_r1', zone: 'lodge', x: 1.9, z: 2.85, width: 0.88, angle: Math.PI / 2 + 0.15, down: false, hitFlash: 0, label: 'CURTAIN' },
      { id: 'lodge_r2', zone: 'lodge', x: 2.15, z: 4.05, width: 0.88, angle: Math.PI / 2 + 0.18, down: false, hitFlash: 0, label: 'CURTAIN' },
      // Pop-up Red Curtain targets around central Lodge perimeter/corners (ONLY rise when Red Lodge is opened!)
      { id: 'lodge_pop_bl', zone: 'lodge', x: -3.15, z: -0.55, width: 0.88, angle: 0.32, down: true, popupOnly: true, hitFlash: 0, label: 'CURTAIN' },
      { id: 'lodge_pop_br', zone: 'lodge', x: 0.45, z: -0.55, width: 0.88, angle: -0.32, down: true, popupOnly: true, hitFlash: 0, label: 'CURTAIN' },
      { id: 'lodge_pop_fr', zone: 'lodge', x: 1.75, z: 5.15, width: 0.88, angle: Math.PI / 2 + 0.30, down: true, popupOnly: true, hitFlash: 0, label: 'CURTAIN' },

      // Diner counter drop targets (spaced cleanly above & below the wide Diner Entrance so left flippers have a clear shot!)
      { id: 'diner_1', zone: 'diner', x: 4.55, z: -7.15, width: 0.90, angle: Math.PI / 2 + 0.14, down: false, hitFlash: 0, label: 'PIE' },
      { id: 'diner_2', zone: 'diner', x: 4.65, z: -5.95, width: 0.90, angle: Math.PI / 2 + 0.06, down: false, hitFlash: 0, label: 'TART' },
      { id: 'diner_3', zone: 'diner', x: 4.45, z: -0.55, width: 0.90, angle: Math.PI / 2 - 0.14, down: false, hitFlash: 0, label: 'SPECIAL' },

      // Forest Owl Perch plaques — positioned toward the BACK of the playfield & disappear when hit!
      { id: 'tree_1', zone: 'tree', x: -2.15, z: -12.35, width: 0.88, angle: 0.35, down: false, hitFlash: 0, label: 'OWL' },
      { id: 'tree_2', zone: 'tree', x: -0.35, z: -12.75, width: 0.88, angle: 0.0, down: false, hitFlash: 0, label: 'OWL' },
      { id: 'tree_3', zone: 'tree', x: 1.65, z: -12.05, width: 0.88, angle: -0.35, down: false, hitFlash: 0, label: 'OWL' },
    ];

    // Thematic Standup Targets (back-playfield & clue targets clear 1x per ball and reset on every new ball!)
    this.standupTargets = [
      // Sawmill blade target moved backward toward the back-left edge (1x per ball)
      { id: 'standup_sawmill', zone: 'sawmill', x: -5.35, z: -12.85, width: 0.96, angle: 0.58, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 5500, label: 'SAWMILL' },
      { id: 'standup_bookshelf', zone: 'bookshelf_switch', x: BOOKSHELF_SWITCH_POS.x, z: BOOKSHELF_SWITCH_POS.z, width: 0.88, angle: Math.PI / 2 + 0.12, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 6500, label: 'STUDY' },
      { id: 'standup_lodge_desk', zone: 'timberline', x: 4.55, z: -10.35, width: 0.90, angle: -0.72, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 6000, label: 'BELL' },
      { id: 'standup_jukebox', zone: 'jukebox', x: 8.85, z: 5.55, width: 1.15, angle: 0.0, lit: false, hitFlash: 0, points: 5000, label: 'JUKEBOX' },
      // Multi-hit wall target flush in front of the left steel lockers (disappears after 3 hits to reveal the Home trap door!)
      { id: 'standup_locker_wall', zone: 'school', x: -6.82, z: 2.85, width: 1.15, angle: Math.PI / 2, lit: false, down: false, disappearsOnHit: false, hitFlash: 0, points: 12000, label: 'LOCKERS' },
      // Midfield Combo Multiplier Bonus Bell target (1x per ball!)
      { id: 'standup_bonus_bell', zone: 'bonus_bell', x: BONUS_BELL_POS.x, z: BONUS_BELL_POS.z, width: 0.82, angle: -0.25, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 9000, label: 'COMBO' },
      // Center ramp area "Gotta Light?" target with lighter graphic & 3D lighter model (1x per ball!)
      { id: 'standup_gotta_light', zone: 'gotta_light', x: GOTTA_LIGHT_POS.x, z: GOTTA_LIGHT_POS.z, width: 1.05, angle: -0.35, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 12000, label: 'GOTTA LIGHT?' },
      // Storyline Back-Playfield Targets (clear 1x per ball & reset on every new ball!)
      { id: 'standup_welcome_sign', zone: 'welcome_sign', x: WELCOME_SIGN_POS.x, z: WELCOME_SIGN_POS.z, width: 0.95, angle: 0.42, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 7500, label: 'SIGN' },
      { id: 'standup_percolator', zone: 'percolator', x: PERCOLATOR_POS.x, z: PERCOLATOR_POS.z, width: 0.82, angle: Math.PI / 2, lit: false, hitFlash: 0, points: 8500, label: 'BREW' },
      { id: 'standup_white_horse', zone: 'white_horse', x: WHITE_HORSE_POS.x, z: WHITE_HORSE_POS.z, width: 0.94, angle: -0.45, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 15000, label: 'HORSE' },
      { id: 'standup_football', zone: 'football', x: FOOTBALL_POS.x, z: FOOTBALL_POS.z, width: 0.88, angle: -0.32, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 12000, label: 'SAWMILL RUN' },
      { id: 'standup_border', zone: 'border', x: BORDER_POS.x, z: BORDER_POS.z, width: 0.90, angle: -0.58, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 14000, label: 'WATERFALL' },
      // Upper Clue-Chain Props (clear 1x per ball and reset on new ball; Donut stays repeatable inside the Diner!)
      { id: 'standup_cedar_log', zone: 'cedar_log', x: CEDAR_LOG_POS.x, z: CEDAR_LOG_POS.z, width: 0.78, angle: 0.64, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 10000, label: 'LOG' },
      { id: 'standup_diary', zone: 'diary', x: DIARY_POS.x, z: DIARY_POS.z, width: 0.78, angle: 0.52, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 10000, label: 'NOTEBOOK' },
      { id: 'standup_donut', zone: 'donut', x: DONUT_POS.x, z: DONUT_POS.z, width: 0.78, angle: Math.PI / 2, lit: false, hitFlash: 0, points: 10000, label: 'DONUT' },
      { id: 'standup_letter', zone: 'letter', x: 2.35, z: -8.85, width: 0.88, angle: -0.45, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 5500, label: 'LETTER' },
      { id: 'standup_railcar', zone: 'railcar', x: RAILCAR_TARGET_POS.x, z: RAILCAR_TARGET_POS.z, width: 1.32, angle: -0.075, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 10000, label: 'RAILCAR' },
      { id: 'standup_meals_edge', zone: 'meals_edge', x: MEALS_EDGE_POS.x, z: MEALS_EDGE_POS.z, width: 0.62, angle: Math.PI / 2 - 0.12, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 12000, label: 'MEALS 2X' },
      // Left 777 Casino Room
      { id: 'standup_slot_machine', zone: 'slot_machine', x: SLOT_MACHINE_POS.x, z: SLOT_MACHINE_POS.z, width: 0.95, angle: Math.PI / 2, lit: false, hitFlash: 0, points: 8000, label: '777' },
      { id: 'standup_slot_clue_a', zone: 'slot_secret', x: -10.15, z: -5.65, width: 0.88, angle: Math.PI / 2 + 0.18, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 16000, label: 'LEDGER' },
      { id: 'standup_slot_clue_b', zone: 'slot_secret', x: -10.15, z: -2.85, width: 0.88, angle: Math.PI / 2 - 0.18, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 16000, label: 'TOKEN' },
      { id: 'standup_roadhouse_booth', zone: 'roadhouse_booth', x: ROADHOUSE_BOOTH_POS.x, z: ROADHOUSE_BOOTH_POS.z, width: 0.90, angle: 0.28, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 12000, label: 'BOOTH' },
      // Extra Ball Skill Targets (clearly marked EXTRA BALL targets on upper flanks!)
      { id: 'standup_tracker', zone: 'tracker', x: TRACKER_POS.x, z: TRACKER_POS.z, width: 0.58, angle: -1.15, lit: false, hitFlash: 0, points: 15000, label: 'EXTRA BALL' },
      { id: 'standup_whisperer', zone: 'whisperer', x: WHISPERER_POS.x, z: WHISPERER_POS.z, width: 0.58, angle: 1.15, lit: false, hitFlash: 0, points: 15000, label: 'EXTRA BALL' },
      // Secret Right-Side Diner Playfield Targets (evenly spaced across upper & lower Pinecrest Diner!)
      { id: 'standup_diner_ledger', zone: 'diner_secret', x: 10.95, z: -5.85, width: 0.90, angle: Math.PI / 2 + 0.18, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 16000, label: 'ORDER PAD' },
      { id: 'standup_diner_piesafe', zone: 'diner_secret', x: 8.30, z: -2.95, width: 0.90, angle: Math.PI / 2, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 16000, label: 'PIE SAFE' },
      { id: 'standup_diner_booth_clue', zone: 'diner_secret', x: 10.85, z: -0.95, width: 0.90, angle: Math.PI / 2 - 0.18, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 16000, label: 'ENVELOPE' },
      // Lower Diner Counter target (spaced cleanly below Percolator & beside the Counter)
      { id: 'standup_diner_lounge', zone: 'diner_lounge', x: 10.35, z: 4.55, width: 0.92, angle: Math.PI / 2 - 0.14, lit: false, hitFlash: 0, points: 14000, label: 'COUNTER' },
      // Retro Diner Outer Edge-Wall Food & Chair Targets (flush along x = 11.55..11.58 so wall strikes register cleanly!)
      { id: 'standup_diner_wall_menu', zone: 'diner_wall', x: 11.58, z: -6.70, width: 1.15, angle: Math.PI / 2, lit: false, hitFlash: 0, points: 8500, label: 'PIE MENU' },
      { id: 'standup_diner_wall_plate', zone: 'diner_wall', x: 11.56, z: -4.75, width: 1.10, angle: Math.PI / 2, lit: false, hitFlash: 0, points: 9000, label: 'BLUE PLATE' },
      { id: 'standup_diner_wall_stool_1', zone: 'diner_wall', x: 11.54, z: -2.20, width: 1.05, angle: Math.PI / 2, lit: false, hitFlash: 0, points: 8000, label: 'DINER STOOL' },
      { id: 'standup_diner_wall_sign', zone: 'diner_wall', x: 11.58, z: 0.55, width: 1.35, angle: Math.PI / 2, lit: false, hitFlash: 0, points: 9500, label: 'PIE & JOE' },
      { id: 'standup_diner_wall_phone', zone: 'phone_target', x: 11.56, z: 1.85, width: 0.88, angle: Math.PI / 2, lit: false, hitFlash: 0, points: 10000, label: 'PAYPHONE' },
      { id: 'standup_diner_wall_stool_2', zone: 'diner_wall', x: 11.54, z: 3.55, width: 1.05, angle: Math.PI / 2, lit: false, hitFlash: 0, points: 8000, label: 'COUNTER CHAIR' },
      // Secret Back-Left Timber Study Cabin Clue Targets (spaced cleanly clear of study characters)
      { id: 'standup_study_map', zone: 'timber_study', x: -10.25, z: -10.05, width: 0.88, angle: Math.PI / 2 + 0.22, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 20000, label: 'MAP' },
      { id: 'standup_study_key', zone: 'timber_study', x: -10.35, z: -8.85, width: 0.88, angle: Math.PI / 2, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 20000, label: 'KEY' },
      { id: 'standup_study_journal', zone: 'timber_study', x: -10.25, z: -7.65, width: 0.88, angle: Math.PI / 2 - 0.22, lit: false, down: false, disappearsOnHit: true, hitFlash: 0, points: 25000, label: 'FOLIO' },
    ];

    // 3 Pop-Up Lodge Furniture Targets in the central chevron Lodge
    this.lodgeFurniture = [
      { id: 'lodge_chair', x: -2.42, z: 2.38, radius: 0.34, hit: false, hitFlash: 0, label: 'CHAIR' },
      { id: 'lodge_lamp', x: -0.18, z: 1.52, radius: 0.30, hit: false, hitFlash: 0, label: 'LAMP' },
      { id: 'lodge_statue', x: -0.32, z: 3.18, radius: 0.30, hit: false, hitFlash: 0, label: 'STATUE' },
    ];

    // 5 Rollover / Orbit Switches (upper clue lane clears 1x per ball and resets on new ball!)
    this.rolloverLanes = [
      { id: 'lane_pie_p', zone: 'town_sign', x: -1.55, z: -14.75, radius: 0.56, lit: false, hitFlash: 0, cooldown: 0, label: 'P' },
      { id: 'lane_pie_i', zone: 'town_sign', x: 0.0, z: -14.85, radius: 0.56, lit: false, hitFlash: 0, cooldown: 0, label: 'I' },
      { id: 'lane_pie_e', zone: 'town_sign', x: 1.55, z: -14.75, radius: 0.56, lit: false, hitFlash: 0, cooldown: 0, label: 'E' },
      { id: 'orbit_sawmill', zone: 'sawmill_orbit', x: -5.95, z: -5.25, radius: 0.66, lit: false, hitFlash: 0, cooldown: 0, label: 'MILLRACE' },
      { id: 'lane_upper_clue', zone: 'upper_clue', x: -0.9, z: -9.35, radius: 0.62, lit: false, oncePerBall: true, hitFlash: 0, cooldown: 0, label: 'CLUE' },
    ];

    // 3 Hideaway Kickout Scoops (spaced cleanly clear of Diner drop targets & Sheriff ramp return)
    this.hideaways = [
      {
        id: 'hideaway_cellar',
        x: 3.65,
        z: -8.35,
        radius: 0.58,
        kickVx: -7.6,
        kickVz: 16.5,
        cooldown: 0,
        hitFlash: 0,
        label: 'CELLAR',
      },
      {
        id: 'hideaway_booth',
        x: 4.05,
        z: -1.85,
        radius: 0.58,
        kickVx: -10.2,
        kickVz: 12.6,
        cooldown: 0,
        hitFlash: 0,
        label: 'BOOTH',
      },
      {
        id: 'hideaway_owl_cave',
        x: OWL_CAVE_POS.x,
        z: OWL_CAVE_POS.z,
        radius: OWL_CAVE_POS.radius,
        kickVx: 4.6,
        kickVz: 18.0,
        cooldown: 0,
        hitFlash: 0,
        label: 'OWL CAVE',
      },
    ];
  }

  private goldenPearlCooldown = 0;
  private ceilingFanCooldown = 0;
  private angelSaveCooldown = 0;
  private lockerEjectCooldown = 0;
  private lockerDoorCooldown = 0;
  private stoplightCooldown = 0;
  private itMistPhase = 0;
  private ballSnapshot: BallEntity[] = [];
  private drainedBuf: BallEntity[] = [];
  private static readonly OUTLANE_POSTS = [
    { x: -6.72, z: 7.35, side: 'left' as const },
    { x: 5.52, z: 7.35, side: 'right' as const },
  ];

  public stepFlippersOnly(dt: number): void {
    const substeps = 6;
    const subDt = dt / substeps;
    for (let s = 0; s < substeps; s++) {
      this.stepFlippers(subDt);
    }
  }

  public step(
    dt: number,
    cb: PhysicsCallbacks,
    itSpiritActive = false,
    goldenPearlAvailable = false,
    ballTimeScale = 1.0,
    lodgeFurnitureActive = false,
    bookshelfOpen = false,
    ceilingFanSaveActive = false,
    angelSaveActive = false,
    noirFreezeActive = false,
    lockerDoorRevealed = false
  ): void {
    const clampedDt = Math.max(0, Math.min(0.025, dt));
    const substeps = 6; // 6x inside 120Hz = 720Hz effective physics: zero tunneling at Stern speeds
    const subDt = clampedDt / substeps;
    const ballSubDt = subDt * Math.max(0.25, Math.min(1.5, ballTimeScale));

    this.coffeeCooldown = Math.max(0, this.coffeeCooldown - clampedDt);
    this.mysteryCooldown = Math.max(0, this.mysteryCooldown - clampedDt);
    this.goldenPearlCooldown = Math.max(0, this.goldenPearlCooldown - clampedDt);
    this.ceilingFanCooldown = Math.max(0, this.ceilingFanCooldown - clampedDt);
    this.angelSaveCooldown = Math.max(0, this.angelSaveCooldown - clampedDt);
    this.lockerEjectCooldown = Math.max(0, this.lockerEjectCooldown - clampedDt);
    this.lockerDoorCooldown = Math.max(0, this.lockerDoorCooldown - clampedDt);
    this.stoplightCooldown = Math.max(0, this.stoplightCooldown - clampedDt);
    this.itMistPhase += clampedDt * 2.2;

    for (const b of this.bumpers) {
      b.hitFlash = Math.max(0, b.hitFlash - clampedDt * 4.4);
    }
    for (const t of this.dropTargets) {
      t.hitFlash = Math.max(0, t.hitFlash - clampedDt * 4.0);
    }
    for (const st of this.standupTargets) {
      st.hitFlash = Math.max(0, st.hitFlash - clampedDt * 4.0);
    }
    for (const lf of this.lodgeFurniture) {
      lf.hitFlash = Math.max(0, lf.hitFlash - clampedDt * 4.0);
    }
    for (const rl of this.rolloverLanes) {
      rl.hitFlash = Math.max(0, rl.hitFlash - clampedDt * 3.5);
      rl.cooldown = Math.max(0, rl.cooldown - clampedDt);
    }
    for (const hw of this.hideaways) {
      hw.hitFlash = Math.max(0, hw.hitFlash - clampedDt * 3.0);
      hw.cooldown = Math.max(0, hw.cooldown - clampedDt);
    }

    if (noirFreezeActive) {
      // Flippers remain fully responsive even while the scene & balls are frozen in midair!
      for (let s = 0; s < substeps; s++) {
        this.stepFlippers(subDt);
      }
      // Balls freeze in place and float eerily above the chevron floor
      for (const ball of this.balls) {
        if (ball.pendingRemoval || ball.inShooterLane) continue;
        const targetY = 1.45 + Math.sin(this.itMistPhase * 1.9 + ball.id * 1.4) * 0.16;
        ball.y += (targetY - ball.y) * Math.min(1, clampedDt * 6.5);
      }
      return;
    }

    for (let s = 0; s < substeps; s++) {
      this.stepFlippers(subDt);
      this.stepBalls(
        ballSubDt,
        cb,
        itSpiritActive,
        goldenPearlAvailable,
        lodgeFurnitureActive,
        bookshelfOpen,
        ceilingFanSaveActive,
        angelSaveActive,
        lockerDoorRevealed
      );
    }
  }

  private stepFlippers(dt: number): void {
    // Ultra-crisp solenoid snap: full stroke completes in ~7.5ms with fast return for cradles & tap passes
    const upSpeed = 145.0;
    const downSpeed = 68.0;
    for (const f of this.flippers) {
      f.prevAngle = f.angle;
      const target = f.pressed ? f.activeAngle : f.restAngle;
      const diff = target - f.angle;
      const maxDelta = (f.pressed ? upSpeed : downSpeed) * dt;
      if (Math.abs(diff) <= maxDelta) {
        f.angle = target;
      } else {
        f.angle += Math.sign(diff) * maxDelta;
      }
      f.angularVelocity = (f.angle - f.prevAngle) / dt;
      const swingingUp = f.side === 'left' ? f.angularVelocity < -2.0 : f.angularVelocity > 2.0;
      if (swingingUp) {
        f.kickWindow = 0.058;
      } else {
        f.kickWindow = Math.max(0, (f.kickWindow ?? 0) - dt);
      }
    }
  }

  private isBallCradledOnFlipper(b: BallEntity): boolean {
    for (let i = 0; i < this.flippers.length; i++) {
      const f = this.flippers[i];
      if (!f.pressed) continue;
      const dx = b.x - f.pivotX;
      const dz = b.z - f.pivotZ;
      if (dx * dx + dz * dz < (f.length + b.radius + 0.5) ** 2) {
        return true;
      }
    }
    return false;
  }

  private stepBalls(
    dt: number,
    cb: PhysicsCallbacks,
    itSpiritActive: boolean,
    goldenPearlAvailable: boolean,
    lodgeFurnitureActive: boolean,
    bookshelfOpen: boolean,
    ceilingFanSaveActive: boolean,
    angelSaveActive: boolean,
    lockerDoorRevealed: boolean
  ): void {
    const drained = this.drainedBuf;
    drained.length = 0;
    const snapshot = this.ballSnapshot;
    snapshot.length = this.balls.length;
    let anyBallInStudy = false;
    for (let i = 0; i < this.balls.length; i++) {
      const ball = this.balls[i];
      snapshot[i] = ball;
      if (!ball.pendingRemoval && ball.x < -7.1 && ball.z < -6.8) {
        anyBallInStudy = true;
      }
    }

    for (const b of snapshot) {
      if (b.pendingRemoval) continue;
      if (b.portalCooldown > 0) b.portalCooldown = Math.max(0, b.portalCooldown - dt);
      if (b.launchGraceTimer > 0) b.launchGraceTimer = Math.max(0, b.launchGraceTimer - dt);
      if ((b.rampCooldown ?? 0) > 0) b.rampCooldown = Math.max(0, (b.rampCooldown ?? 0) - dt);

      // Handle Hideaway Scoop hold & kickout
      if (b.scoopId) {
        b.scoopTimer -= dt;
        let scoop: HideawayScoop | undefined;
        for (let hi = 0; hi < this.hideaways.length; hi++) {
          if (this.hideaways[hi].id === b.scoopId) {
            scoop = this.hideaways[hi];
            break;
          }
        }
        if (scoop) {
          b.x = scoop.x;
          b.z = scoop.z;
          b.y = b.radius * 0.55;
        }
        if (b.scoopTimer <= 0) {
          b.scoopId = null;
          b.y = b.radius;
          if (scoop) {
            scoop.cooldown = 1.45;
            scoop.hitFlash = 1.0;
            b.vx = scoop.kickVx + (Math.random() - 0.5) * 2.0;
            b.vz = scoop.kickVz + (Math.random() - 0.5) * 1.8;
            cb.onHideawayKickout(scoop, b);
          }
        }
        continue;
      }

      // Handle elevated ramp rides (Sheriff Ramp, Cedar Ridge Ramp, OR Velvet Stage Ramp)
      if (b.onRamp && b.rampId) {
        const rampId = b.rampId;
        const spline =
          rampId === 'timberline'
            ? TIMBERLINE_RAMP_SPLINE
            : rampId === 'roadhouse'
              ? ROADHOUSE_RAMP_SPLINE
              : RAMP_SPLINE;

        if (b.rampRollback) {
          // Weak shot climbs partway up the ramp, stalls under gravity, and rolls visibly back down onto the playfield
          const rampDecel = rampId === 'roadhouse' ? 1.05 : 1.55;
          b.rampVelT = (b.rampVelT ?? 0) - rampDecel * dt;
          b.rampT += b.rampVelT * dt;
          if (b.rampT <= 0) {
            const start = spline[0];
            b.onRamp = false;
            b.rampId = null;
            b.rampRollback = false;
            b.rampT = 0;
            b.rampCooldown = 0.55;
            b.x = start.x;
            b.z = start.z + 0.55;
            b.y = b.radius;
            const rollbackSpeed = 8.8 + (b.rampPeakT ?? 0.2) * 14.0;
            b.vx = rampId === 'roadhouse' ? 2.6 : rampId === 'timberline' ? -1.4 : 0.6;
            b.vz = rollbackSpeed;
            b.trail.length = 0;
          } else {
            const p = this.sampleSpline(spline, b.rampT);
            b.x = p.x;
            b.y = p.y + b.radius;
            b.z = p.z;
          }
          continue;
        }

        b.rampT += dt * (rampId === 'roadhouse' ? 0.60 : rampId === 'timberline' ? 0.95 : 0.98);
        if (b.rampT >= 1) {
          b.onRamp = false;
          b.rampId = null;
          b.rampRollback = false;
          b.lastCompletedRamp = rampId;
          b.rampCooldown = 0.35;
          const end = spline[spline.length - 1];
          b.x = end.x;
          b.z = end.z;
          b.y = b.radius;
          if (rampId === 'roadhouse') {
            // Exits visible outer-left return chute straight into the LEFT INLANE feeding the lower-left flipper
            b.vx = 0.0;
            b.vz = 7.8;
            b.trail.length = 0;
          } else if (rampId === 'timberline') {
            b.vx = 1.4;
            b.vz = 9.4;
          } else {
            b.vx = -1.3;
            b.vz = 9.6;
          }
          cb.onRampComplete(rampId, b);
        } else {
          const p = this.sampleSpline(spline, b.rampT);
          b.x = p.x;
          b.y = p.y + b.radius;
          b.z = p.z;
        }
        continue;
      }

      // Gravity & smooth rolling friction for readable, controllable pinball flow
      b.vz += this.gravity * dt;
      if (itSpiritActive && !b.inShooterLane && b.z < 1.5) {
        // Creeping mountain pass darkness ("IT") creates a subtle eerie cross-wind in the mist
        b.vx += Math.sin(this.itMistPhase + b.z * 0.45) * 4.0 * dt;
      }
      // Gentle raised-area Diner return slope + Diner bottom -> Launch Lane return + Anti-stuck / Out-of-reach Portal Rescue
      if (!b.inShooterLane && b.x > 7.05) {
        b.dinerDwellTimer = (b.dinerDwellTimer ?? 0) + dt;
        // If ball reaches the bottom of the cohesive diner floor (past the jukebox), return it cleanly to the launch lane!
        if (b.x > 7.1 && b.z > 7.15) {
          b.x = 6.55;
          b.z = 11.45;
          b.y = b.radius;
          b.vx = 0;
          b.vz = 0;
          b.inShooterLane = true;
          b.lastCompletedRamp = null;
          b.dinerDwellTimer = 0;
          b.sideDwellTimer = 0;
          b.stuckTimer = 0;
          b.trail.length = 0;
          cb.onDinerReturnToShooter(b);
          continue;
        }
        // Raised adjacent Diner floor gently slopes back toward the 4 open Diner doors without rejecting incoming shots!
        if (b.z > -5.5 && b.z < 5.7) {
          b.vx -= 7.2 * dt;
        } else if (b.z <= -5.5 && b.vx * b.vx + b.vz * b.vz < 28.0) {
          b.vx -= 8.8 * dt;
          b.vz += 6.5 * dt;
        }
        // Anti-stall Diner Return Kicker if ball lingers in diner > 3.0s
        if (b.dinerDwellTimer > 3.0 && b.vx > -7.5) {
          b.vx = -17.0;
          b.vz = b.z > 2.0 ? -2.8 : 2.8;
          b.dinerDwellTimer = 1.0;
        }
      } else {
        b.dinerDwellTimer = 0;
        // Lockers area anti-trap: briskly feed slow balls in the left locker pocket straight to the Locker Bounceback Kicker!
        if (!b.inShooterLane && b.x < -5.75 && b.z > 1.35 && b.z < 5.45) {
          const spSq = b.vx * b.vx + b.vz * b.vz;
          if (spSq < 40.0) {
            const toEjectX = LOCKER_EJECT_POS.x - b.x;
            const toEjectZ = LOCKER_EJECT_POS.z - b.z;
            const d = Math.hypot(toEjectX, toEjectZ) || 1;
            b.vx += (toEjectX / d) * 20.0 * dt;
            b.vz += (toEjectZ / d) * 20.0 * dt;
          }
        }
        if (!b.inShooterLane && b.x < -7.2) {
          b.sideDwellTimer = (b.sideDwellTimer ?? 0) + dt;
          if (b.z > -2.5 || b.vx * b.vx + b.vz * b.vz < 14.0) {
            b.vx += 14.0 * dt;
            b.vz += 4.8 * dt;
          }
        } else {
          b.sideDwellTimer = 0;
        }
      }

      // Smart Two-Stage Anti-Hangup & Out-of-Reach Safeguard (respects intentional flipper cradling!)
      if (!b.inShooterLane) {
        const outOfReach =
          b.x < -11.3 ||
          b.x > 11.7 ||
          b.z < -17.0 ||
          (b.x < -7.4 && b.z > -1.45) ||
          (b.x > 7.35 && b.z < -7.5) ||
          (b.x > 7.35 && b.z > 8.45);

        if (b.anchorX === undefined || b.anchorZ === undefined) {
          b.anchorX = b.x;
          b.anchorZ = b.z;
          b.stuckTimer = 0;
        } else {
          const movedSq = (b.x - b.anchorX) ** 2 + (b.z - b.anchorZ) ** 2;
          if (movedSq < 0.28) {
            if (!this.isBallCradledOnFlipper(b)) {
              const prevStuck = b.stuckTimer ?? 0;
              const nextStuck = prevStuck + dt;
              b.stuckTimer = nextStuck;
              // Stage 1 (1.0s): subtle unstick impulse frees geometry wedges seamlessly without jarring teleport
              if (prevStuck < 1.0 && nextStuck >= 1.0) {
                b.vx += (b.x > 0 ? -6.5 : 6.5) + (Math.random() - 0.5) * 2.5;
                b.vz += 7.0;
              }
            } else {
              b.stuckTimer = 0;
            }
          } else {
            b.anchorX = b.x;
            b.anchorZ = b.z;
            b.stuckTimer = 0;
          }
        }

        const stalledTooLong = (b.stuckTimer ?? 0) > 2.2 || (b.sideDwellTimer ?? 0) > 5.0 || (b.dinerDwellTimer ?? 0) > 6.5;
        if (outOfReach || stalledTooLong) {
          const fromX = b.x;
          const fromZ = b.z;
          b.x = PORTAL_POS.x + (Math.random() - 0.5) * 0.35;
          b.z = PORTAL_POS.z - 0.55;
          b.y = b.radius;
          b.vx = (Math.random() - 0.5) * 5.0;
          b.vz = 9.5;
          b.portalCooldown = 2.2;
          b.lastCompletedRamp = null;
          b.stuckTimer = 0;
          b.sideDwellTimer = 0;
          b.dinerDwellTimer = 0;
          b.anchorX = b.x;
          b.anchorZ = b.z;
          b.trail.length = 0;
          cb.onPortalRescue(b, fromX, fromZ);
          continue;
        }
      }
      b.vx *= 1 - 0.022 * dt;
      b.vz *= 1 - 0.022 * dt;

      // Clamp speed
      const speedSq = b.vx * b.vx + b.vz * b.vz;
      if (speedSq > this.maxSpeed * this.maxSpeed) {
        const inv = this.maxSpeed / Math.sqrt(speedSq);
        b.vx *= inv;
        b.vz *= inv;
      }

      b.x += b.vx * dt;
      b.z += b.vz * dt;
      // Smoothly elevate ball onto the slightly raised adjacent Diner terrace (x > 6.85)
      const dinerLift = !b.inShooterLane && b.x > 6.85 ? 0.07 * Math.min(1, (b.x - 6.85) / 0.55) : 0;
      b.y = b.radius + dinerLift;

      // Soft-launch Diner diverter: any launched ball that loses upward momentum in the shooter lane
      // without clearing the top arch deflects cleanly RIGHT and DOWN into Pinecrest Diner instead
      // of rolling back down to the plunger!
      if (b.inShooterLane && b.z <= 4.5 && b.z >= -10.2 && b.vz > -2.5) {
        b.inShooterLane = false;
        b.launchGraceTimer = 1.6;
        b.x = Math.max(b.x, TABLE_BOUNDS.maxX + 0.22);
        b.z = Math.max(-5.8, Math.min(-2.4, b.z));
        b.vx = 10.6 + Math.random() * 1.6;
        b.vz = 2.0 + Math.random() * 1.4;
        b.dinerDwellTimer = 0;
        cb.onSoftLaunchToDiner?.(b);
      } else if (b.inShooterLane && (b.z < -10.1 || b.x < TABLE_BOUNDS.shooterDividerX - 0.1)) {
        // Leave shooter lane once ball clears top divider into the lengthened upper arch
        b.inShooterLane = false;
        b.launchGraceTimer = 1.6;
        // Subtle exit leftward nudge so medium plunges reach right-upper targets while full plunges whip around the arch
        if (b.vx > -1.2) b.vx -= 1.4;
      } else if (
        // Fallback Diner deflector: if a light launch barely crossed z=-10.1 but failed to clear the top arch
        // and starts falling back down along the right-side shooter corridor, bounce it cleanly into the Diner
        !b.inShooterLane &&
        b.launchGraceTimer > 0 &&
        b.x >= TABLE_BOUNDS.shooterDividerX - 0.1 &&
        b.x <= TABLE_BOUNDS.maxX + 0.05 &&
        b.z >= -11.5 &&
        b.z <= -4.5 &&
        b.vz > 1.0
      ) {
        b.x = TABLE_BOUNDS.maxX + 0.22;
        b.z = Math.max(-5.8, Math.min(-2.8, b.z));
        b.vx = 10.6 + Math.random() * 1.6;
        b.vz = 2.0 + Math.random() * 1.4;
        b.dinerDwellTimer = 0;
        b.launchGraceTimer = 0;
        cb.onSoftLaunchToDiner?.(b);
      }

      // Wall & slingshot collisions (respecting shooterOnly / playOnly / rotating bookshelf door / one-way Diner exits)
      for (const w of this.walls) {
        if (w.shooterOnly && !b.inShooterLane) continue;
        if (w.playOnly && b.inShooterLane) continue;
        if (w.isBookshelfDoor && (bookshelfOpen || anyBallInStudy)) continue;
        if (w.isOneWayGate) {
          if (b.inShooterLane || b.vx <= 0) continue;
        }
        if (w.isDinerExitOnly) {
          // Swings open for balls bouncing LEFT out of the Diner into the main playfield; blocks accidental rightward entry!
          if (b.vx < 0 || b.x > TABLE_BOUNDS.shooterDividerX + 0.08) continue;
        }
        this.collideBallWall(b, w, cb);
      }

      // Flipper collisions
      for (const f of this.flippers) {
        this.collideBallFlipper(b, f);
      }

      // Temporary Outlane Saver Posts (only appear occasionally and disappear immediately after 1 hit!)
      if (!b.inShooterLane && (this.outlanePostsActive[0] || this.outlanePostsActive[1])) {
        const posts = PinballPhysics.OUTLANE_POSTS;
        for (let i = 0; i < posts.length; i++) {
          if (!this.outlanePostsActive[i]) continue;
          const post = posts[i];
          const pdx = b.x - post.x;
          const pdz = b.z - post.z;
          const pDistSq = pdx * pdx + pdz * pdz;
          const pMin = b.radius + this.outlanePostRadius;
          if (pDistSq < pMin * pMin && pDistSq > 1e-8) {
            const pDist = Math.sqrt(pDistSq);
            const pnx = pdx / pDist;
            const pnz = pdz / pDist;
            b.x = post.x + pnx * pMin;
            b.z = post.z + pnz * pMin;
            const pvn = b.vx * pnx + b.vz * pnz;
            if (pvn < 0) {
              b.vx -= 1.85 * pvn * pnx;
              b.vz -= 1.85 * pvn * pnz;
            }
            // Kick ball back upward & inward out of the outlane, then immediately drop the post!
            b.vx += post.x < 0 ? 5.2 : -5.2;
            b.vz = Math.min(b.vz - 7.0, -18.5);
            this.outlanePostsActive[i] = false;
            cb.onOutlanePostHit?.(post.side, post.x, post.z, b);
          }
        }
      }

      // Bumper collisions
      for (const bmp of this.bumpers) {
        const dx = b.x - bmp.x;
        const dz = b.z - bmp.z;
        const distSq = dx * dx + dz * dz;
        const minDist = b.radius + bmp.radius;
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          let nx = dx / dist;
          let nz = dz / dist;
          b.x = bmp.x + nx * minDist;
          b.z = bmp.z + nz * minDist;
          // Bias Diner side bumpers leftward toward the wide open Diner exit doors
          if (bmp.zone === 'diner_side') {
            nx = nx - 0.52;
            const nLen = Math.hypot(nx, nz) || 1;
            nx /= nLen;
            nz /= nLen;
          }
          b.vx = nx * bmp.kickSpeed + (Math.random() - 0.5) * 1.6;
          b.vz = nz * bmp.kickSpeed + (Math.random() - 0.5) * 1.6;
          bmp.hitFlash = 1.0;
          cb.onBumperHit(bmp, b);
        }
      }

      // Sensor: Lockers Area Ball Bounceback Kicker (reliably kicks balls out of the left lockers pocket back into active play!)
      if (!b.inShooterLane && this.lockerEjectCooldown <= 0) {
        const dx = b.x - LOCKER_EJECT_POS.x;
        const dz = b.z - LOCKER_EJECT_POS.z;
        if (dx * dx + dz * dz < LOCKER_EJECT_POS.radius * LOCKER_EJECT_POS.radius) {
          this.lockerEjectCooldown = 0.55;
          b.vx = 20.5 + Math.random() * 3.0;
          b.vz = -(16.0 + Math.random() * 3.0);
          b.stuckTimer = 0;
          cb.onLockerEject(b);
        }
      }

      // Drop target collisions
      for (const dtgt of this.dropTargets) {
        if (b.pendingRemoval) break;
        if (dtgt.down) continue;
        const half = dtgt.width * 0.5;
        const cx = Math.cos(dtgt.angle) * half;
        const cz = Math.sin(dtgt.angle) * half;
        const hit = this.collideBallSegment(
          b,
          dtgt.x - cx,
          dtgt.z - cz,
          dtgt.x + cx,
          dtgt.z + cz,
          0.82,
          12.5
        );
        if (hit) {
          dtgt.hitFlash = 1.0;
          cb.onDropTargetHit(dtgt, b);
        }
      }
      if (b.pendingRemoval) continue;

      // Standup target collisions (skip disappearing side targets once hit/down)
      for (const stgt of this.standupTargets) {
        if (stgt.down) continue;
        const half = stgt.width * 0.5;
        const cx = Math.cos(stgt.angle) * half;
        const cz = Math.sin(stgt.angle) * half;
        const hit = this.collideBallSegment(
          b,
          stgt.x - cx,
          stgt.z - cz,
          stgt.x + cx,
          stgt.z + cz,
          0.80,
          12.0
        );
        if (hit) {
          stgt.hitFlash = 1.0;
          stgt.lit = true;
          if (stgt.disappearsOnHit) {
            stgt.down = true;
          }
          cb.onStandupTargetHit(stgt, b);
        }
      }

      // Pop-Up Lodge Furniture collisions (ONLY active when popped up during Lodge / special modes)
      if (lodgeFurnitureActive && !b.inShooterLane) {
        for (const lf of this.lodgeFurniture) {
          const dx = b.x - lf.x;
          const dz = b.z - lf.z;
          const distSq = dx * dx + dz * dz;
          const minDist = b.radius + lf.radius;
          if (distSq < minDist * minDist && distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const nz = dz / dist;
            b.x = lf.x + nx * minDist;
            b.z = lf.z + nz * minDist;
            b.vx = nx * 15.5 + (Math.random() - 0.5) * 1.2;
            b.vz = nz * 15.5 + (Math.random() - 0.5) * 1.2;
            if (lf.hitFlash < 0.35) {
              lf.hitFlash = 1.0;
              lf.hit = true;
              cb.onLodgeFurnitureHit(lf, b);
            }
          }
        }
      }

      // Rollover lanes & orbit switches
      if (!b.inShooterLane) {
        for (const rl of this.rolloverLanes) {
          if (rl.cooldown > 0) continue;
          if (rl.oncePerBall && rl.lit) continue;
          const dx = b.x - rl.x;
          const dz = b.z - rl.z;
          if (dx * dx + dz * dz < rl.radius * rl.radius) {
            rl.cooldown = 0.65;
            rl.hitFlash = 1.0;
            rl.lit = true;
            cb.onRolloverHit(rl, b);
          }
        }
      }

      // Hideaway Kickout Scoops (skip during brief launch grace period so fresh plunges enter play cleanly)
      if (!b.inShooterLane && b.launchGraceTimer <= 0) {
        let enteredScoop = false;
        for (const hw of this.hideaways) {
          if (hw.cooldown > 0) continue;
          const dx = b.x - hw.x;
          const dz = b.z - hw.z;
          if (dx * dx + dz * dz < hw.radius * hw.radius) {
            b.scoopId = hw.id;
            b.scoopTimer = 0.56;
            b.vx = 0;
            b.vz = 0;
            hw.hitFlash = 1.0;
            cb.onHideawayEnter(hw, b);
            enteredScoop = true;
            break;
          }
        }
        if (enteredScoop) continue;
      }

      // Sensor: Left Ramp (Sheriff's Station & Waterfall Loop)
      // Requires a clean, firm flipper shot to summit; weak shots climb partway and roll visibly back down!
      if (!b.inShooterLane && (b.rampCooldown ?? 0) <= 0 && b.lastCompletedRamp !== 'sheriff' && (b.vz < -2.6 || (b.vx < -2.4 && b.vz < -1.4))) {
        const dx = b.x - RAMP_ENTRY_POS.x;
        const dz = b.z - RAMP_ENTRY_POS.z;
        if (dx * dx + dz * dz < RAMP_ENTRY_POS.radius * RAMP_ENTRY_POS.radius) {
          const speed = Math.hypot(b.vx, b.vz);
          const isFirmShot = speed >= 16.0 && (b.vz <= -10.0 || (b.vx <= -4.0 && b.vz <= -7.5));
          if (isFirmShot) {
            b.onRamp = true;
            b.rampId = 'sheriff';
            b.rampT = 0;
            b.rampRollback = false;
            cb.onRampEnter('sheriff', b);
            continue;
          } else if (speed >= 4.2) {
            const peakT = Math.max(0.11, Math.min(0.32, 0.09 + (speed / 16.0) * 0.22));
            b.onRamp = true;
            b.rampId = 'sheriff';
            b.rampT = 0.01;
            b.rampRollback = true;
            b.rampPeakT = peakT;
            b.rampVelT = Math.sqrt(2 * 1.55 * peakT);
            continue;
          }
        }
      }

      // Sensor: Second Elevated Ramp (Cedar Ridge Lodge Log-Cabin Ramp)
      // Requires a clean, firm flipper shot to summit; weak shots climb partway and roll visibly back down!
      if (!b.inShooterLane && (b.rampCooldown ?? 0) <= 0 && b.lastCompletedRamp !== 'timberline' && (b.vz < -2.6 || (b.vx > 2.4 && b.vz < -1.4))) {
        const dx = b.x - TIMBERLINE_RAMP_ENTRY_POS.x;
        const dz = b.z - TIMBERLINE_RAMP_ENTRY_POS.z;
        if (dx * dx + dz * dz < TIMBERLINE_RAMP_ENTRY_POS.radius * TIMBERLINE_RAMP_ENTRY_POS.radius) {
          const speed = Math.hypot(b.vx, b.vz);
          const isFirmShot = speed >= 16.0 && (b.vz <= -10.0 || (b.vx >= 4.0 && b.vz <= -7.5));
          if (isFirmShot) {
            b.onRamp = true;
            b.rampId = 'timberline';
            b.rampT = 0;
            b.rampRollback = false;
            cb.onRampEnter('timberline', b);
            continue;
          } else if (speed >= 4.2) {
            const peakT = Math.max(0.11, Math.min(0.32, 0.09 + (speed / 16.0) * 0.22));
            b.onRamp = true;
            b.rampId = 'timberline';
            b.rampT = 0.01;
            b.rampRollback = true;
            b.rampPeakT = peakT;
            b.rampVelT = Math.sqrt(2 * 1.55 * peakT);
            continue;
          }
        }
      }

      // Sensor: Third Elevated Ramp up to the Velvet Stage (requires firm shot; weak shots climb partway & roll back!)
      if (!b.inShooterLane && (b.rampCooldown ?? 0) <= 0 && b.lastCompletedRamp !== 'roadhouse' && (b.vz < -2.6 || (b.vx < -2.8 && b.vz < -1.4))) {
        const dx = b.x - ROADHOUSE_RAMP_ENTRY_POS.x;
        const dz = b.z - ROADHOUSE_RAMP_ENTRY_POS.z;
        if (dx * dx + dz * dz < ROADHOUSE_RAMP_ENTRY_POS.radius * ROADHOUSE_RAMP_ENTRY_POS.radius) {
          const speed = Math.hypot(b.vx, b.vz);
          const isFirmShot = speed >= 16.0 && (b.vz <= -9.5 || (b.vx <= -4.5 && b.vz <= -7.2));
          if (isFirmShot) {
            b.onRamp = true;
            b.rampId = 'roadhouse';
            b.rampT = 0;
            b.rampRollback = false;
            cb.onRampEnter('roadhouse', b);
            continue;
          } else if (speed >= 4.2) {
            // Spline is ~2x longer due to return chute, so 0.07..0.21 reaches partway up the entry climb
            const peakT = Math.max(0.07, Math.min(0.21, 0.06 + (speed / 16.0) * 0.14));
            b.onRamp = true;
            b.rampId = 'roadhouse';
            b.rampT = 0.01;
            b.rampRollback = true;
            b.rampPeakT = peakT;
            b.rampVelT = Math.sqrt(2 * 1.05 * peakT);
            continue;
          }
        }
      }

      // Sensor: Mirror-Ball Portal (Red Curtain Lodge)
      if (!b.inShooterLane && b.portalCooldown <= 0) {
        const dx = b.x - PORTAL_POS.x;
        const dz = b.z - PORTAL_POS.z;
        if (dx * dx + dz * dz < PORTAL_POS.radius * PORTAL_POS.radius) {
          b.portalCooldown = 3.6;
          const outAngle = -Math.PI * 0.35 + (Math.random() - 0.5) * 0.7;
          b.vx = Math.cos(outAngle) * 17.5;
          b.vz = Math.sin(outAngle) * 17.5;
          cb.onPortalEnter(b);
          if (b.pendingRemoval) continue;
        }
      }

      // Sensor: Coffee Skill Shot / Coffee Cup Target
      if (!b.inShooterLane && this.coffeeCooldown <= 0) {
        const dx = b.x - COFFEE_TARGET_POS.x;
        const dz = b.z - COFFEE_TARGET_POS.z;
        if (dx * dx + dz * dz < COFFEE_TARGET_POS.radius * COFFEE_TARGET_POS.radius) {
          this.coffeeCooldown = 0.65;
          b.vx = (b.vx || -3.6) * 0.75 - 2.0;
          b.vz = Math.abs(b.vz) * 0.65 + 7.5;
          cb.onCoffeeTargetHit(b);
        }
      }

      // Sensor: Hanging Stoplight over the center ramp area (swaying overhead target!)
      if (!b.inShooterLane && this.stoplightCooldown <= 0) {
        const dx = b.x - STOPLIGHT_POS.x;
        const dz = b.z - STOPLIGHT_POS.z;
        if (dx * dx + dz * dz < STOPLIGHT_POS.radius * STOPLIGHT_POS.radius) {
          this.stoplightCooldown = 0.85;
          b.vx += (Math.random() - 0.5) * 4.2;
          b.vz += 2.2;
          cb.onStoplightHit(b);
        }
      }

      // Sensor: Revealed Home Door Trap behind the disappearing Lockers on the left!
      if (lockerDoorRevealed && !b.inShooterLane && this.lockerDoorCooldown <= 0) {
        const dx = b.x - LOCKER_DOOR_POS.x;
        const dz = b.z - LOCKER_DOOR_POS.z;
        if (dx * dx + dz * dz < LOCKER_DOOR_POS.radius * LOCKER_DOOR_POS.radius) {
          this.lockerDoorCooldown = 2.0;
          b.x = 6.55;
          b.z = 11.45;
          b.y = b.radius;
          b.vx = 0;
          b.vz = 0;
          b.inShooterLane = true;
          b.lastCompletedRamp = null;
          b.stuckTimer = 0;
          b.sideDwellTimer = 0;
          b.dinerDwellTimer = 0;
          b.trail.length = 0;
          cb.onLockerHomeDoorTrap(b);
          continue;
        }
      }

      // Sensor: Ultimate Mystery Jackpot Center Target
      if (!b.inShooterLane && this.mysteryCooldown <= 0) {
        const dx = b.x - MYSTERY_TARGET_POS.x;
        const dz = b.z - MYSTERY_TARGET_POS.z;
        if (dx * dx + dz * dz < MYSTERY_TARGET_POS.radius * MYSTERY_TARGET_POS.radius) {
          this.mysteryCooldown = 0.75;
          b.vx = (Math.random() - 0.5) * 9.5;
          b.vz = 14.5;
          cb.onMysteryTargetHit(b);
        }
      }

      // Sensor: Golden Pearl Treasure in the Lodge (active during Multiball)
      if (goldenPearlAvailable && !b.inShooterLane && this.goldenPearlCooldown <= 0) {
        const dx = b.x - GOLDEN_PEARL_POS.x;
        const dz = b.z - GOLDEN_PEARL_POS.z;
        if (dx * dx + dz * dz < GOLDEN_PEARL_POS.radius * GOLDEN_PEARL_POS.radius) {
          this.goldenPearlCooldown = 2.0;
          b.vx = (Math.random() - 0.5) * 9.5;
          b.vz = -14.5;
          cb.onGoldenPearlHit(b);
        }
      }

      // Sensor: Far-Left Ceiling Fan Occasional Ball Save (blocks far-left drain & kicks ball back into play!)
      if (ceilingFanSaveActive && !b.inShooterLane && this.ceilingFanCooldown <= 0) {
        const dx = b.x - CEILING_FAN_POS.x;
        const dz = b.z - CEILING_FAN_POS.z;
        if (dx * dx + dz * dz < CEILING_FAN_POS.radius * CEILING_FAN_POS.radius) {
          this.ceilingFanCooldown = 1.2;
          b.vx = 7.5 + Math.random() * 2.5;
          b.vz = -(19.5 + Math.random() * 2.5);
          cb.onCeilingFanHazard(b);
        }
      }

      // Sensor: Center Drain Guardian Angel Occasional Ball Save (catches ball falling through center lane!)
      if (angelSaveActive && !b.inShooterLane && this.angelSaveCooldown <= 0 && b.vz > -1.0) {
        const dx = b.x - CENTER_ANGEL_POS.x;
        const dz = b.z - CENTER_ANGEL_POS.z;
        if (dx * dx + dz * dz < CENTER_ANGEL_POS.radius * CENTER_ANGEL_POS.radius) {
          this.angelSaveCooldown = 1.6;
          b.vx = (Math.random() - 0.5) * 4.5;
          b.vz = -(23.5 + Math.random() * 2.5);
          cb.onAngelBallSave(b);
        }
      }

      // Drain check
      if (!b.inShooterLane && b.z > TABLE_BOUNDS.maxZ + 0.35) {
        drained.push(b);
      }
    }

    // Remove balls locked into multiball cradles
    if (this.balls.some((b) => b.pendingRemoval)) {
      this.balls = this.balls.filter((b) => !b.pendingRemoval);
    }

    // Ball-to-ball collisions (Multiball!)
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i];
        const b = this.balls[j];
        if (a.onRamp || b.onRamp || a.scoopId || b.scoopId) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distSq = dx * dx + dz * dz;
        const minDist = a.radius + b.radius;
        if (distSq < minDist * minDist && distSq > 1e-6) {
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
            const imp = -velAlongNormal * 0.90;
            a.vx -= imp * nx;
            a.vz -= imp * nz;
            b.vx += imp * nx;
            b.vz += imp * nz;
          }
        }
      }
    }

    if (drained.length > 0) {
      for (const d of drained) {
        const idx = this.balls.indexOf(d);
        if (idx >= 0) this.balls.splice(idx, 1);
        cb.onBallDrain(d);
      }
    }
  }

  private collideBallWall(b: BallEntity, w: WallSegment, cb: PhysicsCallbacks): void {
    const hit = this.collideBallSegment(
      b,
      w.x1,
      w.z1,
      w.x2,
      w.z2,
      w.restitution ?? 0.60,
      w.isSlingshot ? w.slingshotKick ?? 21.5 : 0
    );
    if (hit && w.isSlingshot) {
      cb.onSlingshotHit(b);
    }
  }

  private collideBallSegment(
    b: BallEntity,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    restitution: number,
    minKick: number
  ): boolean {
    const sx = x2 - x1;
    const sz = z2 - z1;
    const lenSq = sx * sx + sz * sz;
    if (lenSq < 1e-6) return false;
    let t = ((b.x - x1) * sx + (b.z - z1) * sz) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * sx;
    const cz = z1 + t * sz;
    const dx = b.x - cx;
    const dz = b.z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq >= b.radius * b.radius || distSq < 1e-9) return false;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;
    b.x = cx + nx * b.radius;
    b.z = cz + nz * b.radius;

    const vn = b.vx * nx + b.vz * nz;
    if (vn < 0) {
      const bounce = -(1 + restitution) * vn;
      b.vx += nx * bounce;
      b.vz += nz * bounce;
      if (minKick > 0) {
        const outVn = b.vx * nx + b.vz * nz;
        if (outVn < minKick) {
          b.vx += nx * (minKick - outVn);
          b.vz += nz * (minKick - outVn);
        }
      }
      return true;
    }
    return false;
  }

  private collideBallFlipper(b: BallEntity, f: FlipperState): void {
    const cos = Math.cos(f.angle);
    const sin = Math.sin(f.angle);
    const sx = cos * f.length;
    const sz = sin * f.length;
    const lenSq = f.length * f.length;

    const relX = b.x - f.pivotX;
    const relZ = b.z - f.pivotZ;
    let t = (relX * sx + relZ * sz) / lenSq;
    t = Math.max(0, Math.min(1, t));

    const cx = f.pivotX + t * sx;
    const cz = f.pivotZ + t * sz;
    const flipperRadius = f.radiusBase + (f.radiusTip - f.radiusBase) * t;
    const minDist = b.radius + flipperRadius;

    let dx = b.x - cx;
    let dz = b.z - cz;
    let distSq = dx * dx + dz * dz;

    const activelySwingingUp = f.side === 'left' ? f.angularVelocity < -2.0 : f.angularVelocity > 2.0;

    // Swept anti-tunneling check during high-torque upward swings:
    // If the fast-moving flipper swept past the ball in this substep, catch it cleanly on the upper face!
    let sweptCatch = false;
    if (activelySwingingUp && t > 0.04 && t < 0.99) {
      const upNx = f.side === 'left' ? sin : -sin;
      const upNz = f.side === 'left' ? -cos : cos;
      const pCos = Math.cos(f.prevAngle);
      const pSin = Math.sin(f.prevAngle);
      const prevUpNx = f.side === 'left' ? pSin : -pSin;
      const prevUpNz = f.side === 'left' ? -pCos : pCos;
      const prevSigned = relX * prevUpNx + relZ * prevUpNz;
      const currSigned = relX * upNx + relZ * upNz;
      if (prevSigned >= -minDist * 0.45 && currSigned <= minDist) {
        sweptCatch = true;
        dx = upNx;
        dz = upNz;
        distSq = 1.0;
      }
    }

    if (!sweptCatch && (distSq >= minDist * minDist || distSq < 1e-9)) return;

    const dist = sweptCatch ? 1.0 : Math.sqrt(distSq);
    const nx = dx / dist;
    const nz = dz / dist;

    b.touchedFlipper = true;
    if (f.id === 'lower_left' || f.id === 'lower_right') {
      b.lastCompletedRamp = null;
    }
    b.x = cx + nx * minDist;
    b.z = cz + nz * minDist;

    const rx = cx - f.pivotX;
    const rz = cz - f.pivotZ;
    const inKickWindow = !activelySwingingUp && f.pressed && (f.kickWindow ?? 0) > 0;
    const effAngVel = inKickWindow ? (f.side === 'left' ? -44.0 : 44.0) : f.angularVelocity;
    const fvx = -effAngVel * rz;
    const fvz = effAngVel * rx;

    const relVx = b.vx - fvx;
    const relVz = b.vz - fvz;
    const relVn = relVx * nx + relVz * nz;

    const isSwingingUp = activelySwingingUp || inKickWindow;

    if (relVn < 0 || sweptCatch) {
      // Stationary flippers absorb bounce (0.22) for crisp live-catches, cradles & post-passes;
      // Swinging flippers deliver crisp, controllable solenoid snap (0.84)!
      const restitution = isSwingingUp ? 0.84 : 0.22;
      const effectiveRelVn = Math.min(relVn, sweptCatch ? -4.0 : relVn);
      const j = -(1 + restitution) * effectiveRelVn;
      b.vx += nx * j;
      b.vz += nz * j;

      if (!isSwingingUp && f.pressed) {
        // Gentle cradle friction along held-up flipper so balls trap cleanly for aimed shots
        const tx = -nz;
        const tz = nx;
        const vt = b.vx * tx + b.vz * tz;
        b.vx -= tx * vt * 0.08;
        b.vz -= tz * vt * 0.08;
      }

      if (isSwingingUp) {
        const isUpper = f.id === 'upper_left' || f.id === 'upper_right';
        const tipFactor = 0.72 + 0.62 * t;
        b.vx += fvx * 0.50 * tipFactor;
        b.vz += fvz * 0.50 * tipFactor;

        // Keep right-flipper shots aimed cleanly into the main playfield or open Diner doors rather than skimming sideways into the right far drain lane
        if (f.id === 'lower_right') {
          if (b.vz > -10.0) {
            b.vz = Math.min(b.vz - 13.0, -17.5);
          }
          const maxRightVx = Math.abs(b.vz) * 0.52;
          if (b.vx > maxRightVx) {
            const spd = Math.hypot(b.vx, b.vz);
            const scale = spd / Math.hypot(maxRightVx, b.vz);
            b.vx = maxRightVx * scale;
            b.vz = b.vz * scale;
          }
        }

        // Ensure clean mid-to-tip shots carry enough authority to climb all three ramps and reach side rooms smoothly
        const outSpeed = Math.hypot(b.vx, b.vz);
        const minShotSpeed = (isUpper ? 31.5 : 37.0) * (0.68 + 0.52 * t);
        if (outSpeed > 1.0 && outSpeed < minShotSpeed && b.vz < -1.0) {
          const boost = minShotSpeed / outSpeed;
          b.vx *= boost;
          b.vz *= boost;
        }
      }
    }
  }

  public sampleSpline(spline: RampPoint[], t: number): RampPoint {
    const n = spline.length - 1;
    const scaled = Math.max(0, Math.min(1, t)) * n;
    const i = Math.min(n - 1, Math.floor(scaled));
    const localT = scaled - i;
    const a = spline[i];
    const b = spline[i + 1];
    this.splineScratch.x = a.x + (b.x - a.x) * localT;
    this.splineScratch.y = a.y + (b.y - a.y) * localT;
    this.splineScratch.z = a.z + (b.z - a.z) * localT;
    return this.splineScratch;
  }
}
