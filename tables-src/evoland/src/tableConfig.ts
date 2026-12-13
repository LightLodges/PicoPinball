import {
  BumperDef,
  CoasterRampDef,
  DropTargetDef,
  EvoLetterDef,
  FlipperDef,
  ParkRideId,
  PlayfieldRideDef,
  ShopTargetDef,
  SkillShotZone,
  SpinnerDef,
  TrainTunnelDef,
  WallSegment,
} from './types';

// Wide-body 3D playfield dimensions (centered at X=0, Z=0)
// X: -8.0 (left wall) to +8.0 (right outer wall), plunger lane X: +6.85 to +8.0
// Z: -12.0 (top/back arch) to +12.0 (bottom/drain apron)
export const TABLE = {
  width: 16.0,
  length: 24.0,
  halfW: 8.0,
  halfL: 12.0,
  plungerX: 7.42,
  plungerDividerX: 6.82,
  plungerRestZ: 9.6,
  ballRadius: 0.34,
  drainZ: 12.6,
  gravityZ: 13.2, // smooth, readable playfield tilt pull (+Z)
  slopeAngle: 0.115, // ~6.6 degrees visual tilt
};

export function createInitialFlippers(): FlipperDef[] {
  // Playable X spans -8.00 to +6.82 (center X = -0.59).
  // Substantial tapered capsule radii match the visual rubber blades for crisp, reliable contact.
  return [
    {
      id: 'lowerLeft',
      side: 'left',
      pivotX: -3.64,
      pivotZ: 8.85,
      length: 2.52,
      radiusBase: 0.24,
      radiusTip: 0.17,
      restAngle: 0.42, // angled down-right
      activeAngle: -0.54, // swings up-right
      angle: 0.42,
      prevAngle: 0.42,
      angularVelocity: 0,
      hitFlash: 0,
      recoil: 0,
    },
    {
      id: 'lowerRight',
      side: 'right',
      pivotX: 2.46,
      pivotZ: 8.85,
      length: 2.52,
      radiusBase: 0.24,
      radiusTip: 0.17,
      restAngle: Math.PI - 0.42, // angled down-left
      activeAngle: Math.PI + 0.54, // swings up-left
      angle: Math.PI - 0.42,
      prevAngle: Math.PI - 0.42,
      angularVelocity: 0,
      hitFlash: 0,
      recoil: 0,
    },
    {
      id: 'upperLeft',
      side: 'left',
      pivotX: -6.85,
      pivotZ: 1.05,
      length: 2.20,
      radiusBase: 0.22,
      radiusTip: 0.16,
      restAngle: 0.46,
      activeAngle: -0.52,
      angle: 0.46,
      prevAngle: 0.46,
      angularVelocity: 0,
      hitFlash: 0,
      recoil: 0,
    },
    {
      id: 'upperRight',
      side: 'right',
      pivotX: 5.72,
      pivotZ: -0.25,
      length: 2.20,
      radiusBase: 0.22,
      radiusTip: 0.16,
      restAngle: Math.PI - 0.46,
      activeAngle: Math.PI + 0.52,
      angle: Math.PI - 0.46,
      prevAngle: Math.PI - 0.46,
      angularVelocity: 0,
      hitFlash: 0,
      recoil: 0,
    },
  ];
}

export function createTableWalls(): WallSegment[] {
  const walls: WallSegment[] = [];

  // Left outer wall
  walls.push({ x1: -8.0, z1: -8.2, x2: -8.0, z2: 11.4, restitution: 0.65 });
  // Right outer wall (plunger outer side)
  walls.push({ x1: 8.0, z1: -8.2, x2: 8.0, z2: 11.4, restitution: 0.65 });
  // Plunger bottom wall (generous clearance below full pullback z=10.55)
  walls.push({ x1: 6.82, z1: 11.2, x2: 8.0, z2: 11.2, restitution: 0.4 });
  // Plunger inner divider wall (stops at z=-7.5 so ball exits smoothly around top arch)
  walls.push({ x1: 6.82, z1: -7.5, x2: 6.82, z2: 11.2, restitution: 0.6 });
  // One-way gate at top of plunger lane (blocks re-entry from left, allows launch up-left)
  walls.push({
    x1: 6.82,
    z1: -7.5,
    x2: 7.95,
    z2: -9.4,
    restitution: 0.5,
    oneWayNormal: { x: -0.82, z: -0.57 },
  });

  // Smooth curved top arch from (-8.0, -8.2) over (0, -12.0) to (+8.0, -8.2)
  const archSegs = 20;
  for (let i = 0; i < archSegs; i++) {
    const a0 = Math.PI + (i / archSegs) * Math.PI;
    const a1 = Math.PI + ((i + 1) / archSegs) * Math.PI;
    const x1 = Math.cos(a0) * 8.0;
    const z1 = -8.2 + Math.sin(a0) * 3.8;
    const x2 = Math.cos(a1) * 8.0;
    const z2 = -8.2 + Math.sin(a1) * 3.8;
    walls.push({ x1, z1, x2, z2, restitution: 0.7 });
  }

  // Left drain apron & generously widened outlane/inlane guides (all channels >= 1.48 wide center-to-center)
  walls.push({ x1: -8.0, z1: 8.35, x2: -4.2, z2: 10.65, restitution: 0.5 });
  walls.push({ x1: -4.2, z1: 10.65, x2: -2.0, z2: 12.15, restitution: 0.4 });
  // Left inlane divider & rail feeding smoothly onto lower-left flipper pivot (-3.64, 8.85)
  walls.push({ x1: -6.52, z1: 5.1, x2: -6.52, z2: 7.2, restitution: 0.6 });
  walls.push({ x1: -6.52, z1: 7.2, x2: -3.84, z2: 8.65, restitution: 0.5 });

  // Right drain apron & generously widened outlane/inlane guides (symmetric around X=-0.59 inside plunger divider 6.82)
  walls.push({ x1: 6.82, z1: 8.35, x2: 3.02, z2: 10.65, restitution: 0.5 });
  walls.push({ x1: 3.02, z1: 10.65, x2: 0.82, z2: 12.15, restitution: 0.4 });
  // Right inlane divider & rail feeding smoothly onto lower-right flipper pivot (2.46, 8.85)
  walls.push({ x1: 5.34, z1: 5.1, x2: 5.34, z2: 7.2, restitution: 0.6 });
  walls.push({ x1: 5.34, z1: 7.2, x2: 2.66, z2: 8.65, restitution: 0.5 });

  // Left Slingshot triangle (1.48 vertical inlane channel, 1.58 perpendicular clearance to angled inlane rail)
  walls.push({ x1: -5.04, z1: 4.35, x2: -5.04, z2: 6.2, restitution: 0.7 });
  walls.push({ x1: -5.04, z1: 6.2, x2: -3.65, z2: 6.95, restitution: 0.7 });
  walls.push({ x1: -5.04, z1: 4.35, x2: -3.65, z2: 6.95, restitution: 1.15, isSlingshot: 'left' });

  // Right Slingshot triangle (exact mirror: 1.48 vertical inlane channel, 1.58 perpendicular clearance)
  walls.push({ x1: 3.86, z1: 4.35, x2: 3.86, z2: 6.2, restitution: 0.7 });
  walls.push({ x1: 3.86, z1: 6.2, x2: 2.47, z2: 6.95, restitution: 0.7 });
  walls.push({ x1: 3.86, z1: 4.35, x2: 2.47, z2: 6.95, restitution: 1.15, isSlingshot: 'right' });

  // Upper-left flipper guide rail
  walls.push({ x1: -8.0, z1: -0.55, x2: -7.1, z2: 0.85, restitution: 0.6 });

  // Upper-right flipper guide rail
  walls.push({ x1: 6.82, z1: -1.9, x2: 5.95, z2: -0.45, restitution: 0.6 });

  // Haunted Manor side walls (wide 2.0-unit entrance pocket around (-4.65, -8.15))
  walls.push({ x1: -6.25, z1: -8.8, x2: -5.65, z2: -7.65, restitution: 0.75 });
  walls.push({ x1: -3.05, z1: -8.8, x2: -3.65, z2: -7.65, restitution: 0.75 });

  // Three distinct upper E-V-O rollover lanes with 4 physical divider walls framing E (-1.45), V (-0.20), O (+1.05)
  walls.push({ x1: -2.075, z1: -9.55, x2: -2.075, z2: -8.1, restitution: 0.72 });
  walls.push({ x1: -0.825, z1: -9.55, x2: -0.825, z2: -8.1, restitution: 0.72 });
  walls.push({ x1: 0.425, z1: -9.55, x2: 0.425, z2: -8.1, restitution: 0.72 });
  walls.push({ x1: 1.675, z1: -9.55, x2: 1.675, z2: -8.1, restitution: 0.72 });

  return walls;
}

export function createBumpers(): BumperDef[] {
  return [
    {
      id: 'bumper_azure',
      x: -0.35,
      z: -6.55,
      radius: 0.78,
      impulse: 12.6,
      points: 750,
      color: 0x2dd4bf, // Googie mint-cyan
      hitFlash: 0,
    },
    {
      id: 'bumper_cobalt',
      x: 1.75,
      z: -5.05,
      radius: 0.76,
      impulse: 12.6,
      points: 750,
      color: 0xff6b5b, // Warm 1950s Googie coral
      hitFlash: 0,
    },
    {
      id: 'bumper_sapphire',
      x: -2.15,
      z: -4.85,
      radius: 0.76,
      impulse: 12.6,
      points: 750,
      color: 0xfbbf24, // Warm sunburst gold
      hitFlash: 0,
    },
  ];
}

export function createShopTargets(): ShopTargetDef[] {
  return [
    {
      id: 'shop_souvenir',
      shopName: 'Souvenir Kiosk',
      itemName: 'Park Map',
      x: -6.15,
      z: -3.5,
      radius: 0.48,
      angle: 0.35,
      points: 1500,
      color: 0x2dd4bf, // Mint-cyan neon
      collected: false,
      hitFlash: 0,
    },
    {
      id: 'shop_cotton_candy',
      shopName: 'Cotton Candy Stall',
      itemName: 'Blue Spun Sugar',
      x: -6.05,
      z: 3.25,
      radius: 0.48,
      angle: 0.25,
      points: 1500,
      color: 0xff6b81, // Warm Googie coral-pink
      collected: false,
      hitFlash: 0,
    },
    {
      id: 'shop_arcade',
      shopName: 'Arcade Booth',
      itemName: 'Golden Token',
      x: 4.85,
      z: 2.75,
      radius: 0.48,
      angle: -0.3,
      points: 1500,
      color: 0xfbbf24, // Warm Googie gold
      collected: false,
      hitFlash: 0,
    },
    {
      id: 'shop_ice_cream',
      shopName: 'Glacier Cream Stand',
      itemName: 'Star Cone',
      x: 6.05,
      z: -5.25,
      radius: 0.44,
      angle: -0.35,
      points: 1500,
      color: 0x38e8ff, // Bright sky cerulean
      collected: false,
      hitFlash: 0,
    },
    {
      id: 'shop_photo',
      shopName: 'Photo Pavilion',
      itemName: 'Ride Snapshot',
      x: 0.70,
      z: 0.85,
      radius: 0.50,
      angle: -0.18,
      points: 2000,
      color: 0xfb923c, // Warm Googie tangerine-coral
      collected: false,
      hitFlash: 0,
    },
  ];
}

export function createSpinners(): SpinnerDef[] {
  return [
    {
      id: 'carousel',
      name: 'Grand Carousel',
      x: -6.2,
      z: -5.4,
      width: 1.45,
      spinAngle: 0,
      spinVel: 1.2, // gentle idle rotation
      pointsPerRev: 600,
      lastTriggerTime: 0,
    },
    {
      id: 'whirlwind',
      name: 'Whirlwind Star',
      x: 4.9,
      z: -6.2,
      width: 1.45,
      spinAngle: 0,
      spinVel: 1.4,
      pointsPerRev: 600,
      lastTriggerTime: 0,
    },
  ];
}

export function createCoasterRamps(): CoasterRampDef[] {
  return [
    {
      id: 'wing',
      name: 'Sky-Wing Coaster',
      subtitle: 'WING COASTER',
      entryX: -5.25,
      entryZ: -1.6,
      entryRadius: 0.92,
      minSpeed: 5.5,
      dirX: -0.22,
      dirZ: -0.97,
      points: 5000,
      color: 0x38e8ff, // Sunlit cerulean-cyan
      exitVx: 0.15,
      exitVz: 7.2,
      controlPoints: [
        [-5.25, 0.42, -1.6],
        [-6.85, 1.65, -5.8],
        [-7.35, 2.75, -9.8],
        [-3.4, 3.25, -11.1],
        [-7.45, 2.35, -7.2],
        [-7.45, 1.75, -1.2],
        [-6.65, 1.38, 3.55],
        [-5.78, 0.4, 5.45],
      ],
      hitFlash: 0,
      completions: 0,
      stuntName: 'ZERO-G CORKSCREW',
      stuntKind: 'corkscrew',
      stuntT: 0.56,
      stuntMultiplier: 1.5,
      stuntCapital: 25,
      stuntFlash: 0,
    },
    {
      id: 'water',
      name: 'Leviathan Rapids',
      subtitle: 'WATER COASTER',
      entryX: 3.8,
      entryZ: -2.4,
      entryRadius: 0.82,
      minSpeed: 5.5,
      dirX: 0.22,
      dirZ: -0.97,
      points: 5500,
      color: 0x14b8a6, // Vibrant teal water coaster
      exitVx: -0.15,
      exitVz: 7.2,
      controlPoints: [
        [3.8, 0.42, -2.4],
        [5.35, 1.7, -5.8],
        [6.15, 2.7, -9.0],
        [5.1, 2.35, -4.4],
        [6.25, 1.85, 0.8],
        [5.45, 1.38, 3.6],
        [4.6, 0.4, 5.45],
      ],
      hitFlash: 0,
      completions: 0,
      stuntName: 'TIDAL SPLASH LOOP',
      stuntKind: 'loop',
      stuntT: 0.52,
      stuntMultiplier: 1.6,
      stuntCapital: 30,
      stuntFlash: 0,
    },
    {
      id: 'suspended',
      name: 'Cloudburst Flyer',
      subtitle: 'SUSPENDED COASTER',
      entryX: -2.6,
      entryZ: -2.75,
      entryRadius: 0.92,
      minSpeed: 6.0,
      dirX: -0.1,
      dirZ: -0.99,
      points: 6500,
      color: 0xff6b5b, // Warm 1950s Googie coral
      exitVx: -2.2,
      exitVz: 5.8,
      controlPoints: [
        [-2.6, 0.42, -2.75],
        [-2.9, 1.95, -6.8],
        [-1.0, 3.6, -9.6],
        [2.2, 3.85, -7.2],
        [4.1, 3.25, -3.5],
        [5.05, 1.75, -1.95],
        [4.75, 0.4, -0.85],
      ],
      hitFlash: 0,
      completions: 0,
      stuntName: 'SKY BARREL CORKSCREW',
      stuntKind: 'corkscrew',
      stuntT: 0.5,
      stuntMultiplier: 1.75,
      stuntCapital: 35,
      stuntFlash: 0,
    },
    {
      id: 'hyper',
      name: 'Hyper-Horizon Loop',
      subtitle: 'HYPER COASTER',
      entryX: 1.45,
      entryZ: -3.15,
      entryRadius: 0.92,
      minSpeed: 6.0,
      dirX: 0.05,
      dirZ: -0.99,
      points: 7500,
      color: 0xfbbf24, // Warm Googie sunburst gold
      exitVx: 2.2,
      exitVz: 5.5,
      controlPoints: [
        [1.45, 0.42, -3.15],
        [1.75, 1.95, -7.2],
        [0.4, 4.1, -10.8],
        [-2.6, 3.6, -10.2],
        [-4.9, 2.5, -6.4],
        [-6.25, 1.65, -2.0],
        [-6.05, 0.4, 0.2],
      ],
      hitFlash: 0,
      completions: 0,
      stuntName: '360° LOOP-THE-LOOP',
      stuntKind: 'loop',
      stuntT: 0.48,
      stuntMultiplier: 2.0,
      stuntCapital: 45,
      stuntFlash: 0,
    },
  ];
}

// Signature attraction positions
export const ATTRACTIONS = {
  manor: {
    x: -4.65,
    z: -8.9,
    scoopX: -4.65,
    scoopZ: -8.15,
    scoopRadius: 0.65,
    pendulumPivotX: -4.65,
    pendulumPivotZ: -7.15,
    pendulumAmplitude: 1.05,
    pendulumRadius: 0.42,
  },
  funhouse: {
    x: -0.55,
    z: -1.15,
    radius: 0.68,
  },
  carRide: {
    triggerX: 3.7,
    triggerZ: -8.2,
    triggerRadius: 1.12,
  },
  dropTower: {
    x: -4.35,
    z: -4.65,
    towerZ: -5.12,
    catchRadius: 0.68,
    maxHeight: 2.75,
  },
};

export const SKILL_SHOT = {
  windowSeconds: 4.5,
  goodMin: 0.38,
  sweetSpotMin: 0.56,
  sweetSpotMax: 0.76,
  goodMax: 0.88,
  perfectPoints: 10000,
  goodPoints: 4000,
  points: 10000,
};

export function getSkillShotZone(charge: number): SkillShotZone {
  if (charge < SKILL_SHOT.goodMin) return 'under';
  if (charge >= SKILL_SHOT.sweetSpotMin && charge <= SKILL_SHOT.sweetSpotMax) return 'perfect';
  if (charge <= SKILL_SHOT.goodMax) return 'good';
  return 'over';
}

// Outdoor high-thrill rides that close temporarily during a Thunderstorm (indoor/covered rides stay OPEN with 2x Storm Bonus!)
export const OUTDOOR_RIDE_IDS = new Set<ParkRideId>([
  'wing',
  'water',
  'suspended',
  'hyper',
  'whirlwind',
  'carRide',
  'dropTower',
  'ferrisWheel',
  'logFlume',
  'monorail',
  'swingShip',
  'cometScrambler',
  'auroraTower',
]);

export const PARK_RIDES: Array<{ id: ParkRideId; label: string; short: string; outdoor: boolean }> = [
  { id: 'wing', label: 'Sky-Wing Coaster', short: 'SKY-WING', outdoor: true },
  { id: 'water', label: 'Leviathan Rapids', short: 'LEVIATHAN', outdoor: true },
  { id: 'suspended', label: 'Cloudburst Flyer', short: 'CLOUDBURST', outdoor: true },
  { id: 'hyper', label: 'Hyper-Horizon Loop', short: 'HYPER', outdoor: true },
  { id: 'carousel', label: 'Grand Carousel', short: 'CAROUSEL', outdoor: false },
  { id: 'whirlwind', label: 'Whirlwind Star', short: 'WHIRLWIND', outdoor: true },
  { id: 'manor', label: 'Phantom Crest Manor', short: 'MANOR', outdoor: false },
  { id: 'funhouse', label: 'Mirage Funhouse', short: 'FUNHOUSE', outdoor: false },
  { id: 'carRide', label: 'Grand Blvd Car Ride', short: 'CAR RIDE', outdoor: true },
  { id: 'dropTower', label: 'Sky-Plunge Drop Tower', short: 'SKY-PLUNGE', outdoor: true },
  // 8 New Theme Park Rides!
  { id: 'ferrisWheel', label: 'Starlight Ferris Wheel', short: 'FERRIS WHEEL', outdoor: true },
  { id: 'logFlume', label: "Neptune's Log Flume", short: 'LOG FLUME', outdoor: true },
  { id: 'bumperCars', label: 'Astro-Spinner Bumper Cars', short: 'BUMPER CARS', outdoor: false },
  { id: 'monorail', label: 'Treetop Monorail', short: 'MONORAIL', outdoor: true },
  { id: 'swingShip', label: 'Lagoon Swing Ship', short: 'SWING SHIP', outdoor: true },
  { id: 'cometScrambler', label: 'Comet Scrambler', short: 'SCRAMBLER', outdoor: true },
  { id: 'safariCruise', label: 'Safari Boat Cruise', short: 'SAFARI BOAT', outdoor: false },
  { id: 'auroraTower', label: 'Aurora Fireworks Tower', short: 'AURORA TOWER', outdoor: true },
];

export function createPlayfieldRides(): PlayfieldRideDef[] {
  return [
    {
      id: 'ferrisWheel',
      name: 'Starlight Ferris Wheel',
      short: 'FERRIS WHEEL',
      subtitle: 'ROTATING ORBIT',
      x: -6.95,
      z: -6.95,
      radius: 0.54,
      points: 4500,
      color: 0x38e8ff,
      accentHex: '#38e8ff',
      outdoor: true,
      kind: 'orbit',
      kickVx: 3.4,
      kickVz: -11.5, // sweeps ball up around top arch toward E-V-O lanes!
      hitFlash: 0,
      cooldown: 0,
      animPhase: 0,
      animSpeed: 0.7,
      hits: 0,
    },
    {
      id: 'logFlume',
      name: "Neptune's Log Flume",
      short: 'LOG FLUME',
      subtitle: 'SPLASH SAUCER',
      x: 5.45,
      z: -7.65,
      radius: 0.54,
      points: 5000,
      color: 0x06b6d4,
      accentHex: '#22d3ee',
      outdoor: true,
      kind: 'saucer',
      kickVx: -8.2,
      kickVz: -4.5, // splashes ball across Grand Blvd Car Ride toward Aurora Tower & E-V-O lanes!
      hitFlash: 0,
      cooldown: 0,
      animPhase: 0,
      animSpeed: 1.0,
      hits: 0,
    },
    {
      id: 'bumperCars',
      name: 'Astro-Spinner Bumper Cars',
      short: 'BUMPER CARS',
      subtitle: 'INDOOR ARENA',
      x: -1.25,
      z: 2.75,
      radius: 0.40,
      points: 3000,
      color: 0xf472b6,
      accentHex: '#f472b6',
      outdoor: false, // Indoor Googie dome — stays OPEN during storms for 2x bonus!
      kind: 'bumper',
      kickVx: 0,
      kickVz: 0,
      hitFlash: 0,
      cooldown: 0,
      animPhase: 0,
      animSpeed: 1.5,
      hits: 0,
    },
    {
      id: 'monorail',
      name: 'Treetop Monorail',
      short: 'MONORAIL',
      subtitle: 'SIDE RAIL ORBIT',
      x: 5.95,
      z: 1.45,
      radius: 0.48,
      points: 4500,
      color: 0x34d399,
      accentHex: '#34d399',
      outdoor: true,
      kind: 'orbit',
      kickVx: -2.2,
      kickVz: -13.5, // propels ball briskly up the right side toward upper playfield
      hitFlash: 0,
      cooldown: 0,
      animPhase: 0,
      animSpeed: 0.45,
      hits: 0,
    },
    {
      id: 'swingShip',
      name: 'Lagoon Swing Ship',
      short: 'SWING SHIP',
      subtitle: 'PENDULUM TARGET',
      x: -3.65,
      z: -0.25,
      radius: 0.48,
      points: 4000,
      color: 0xfb923c,
      accentHex: '#fb923c',
      outdoor: true,
      kind: 'pendulum',
      kickVx: 3.8,
      kickVz: -8.5,
      hitFlash: 0,
      cooldown: 0,
      animPhase: 0,
      animSpeed: 1.6,
      hits: 0,
    },
    {
      id: 'cometScrambler',
      name: 'Comet Scrambler',
      short: 'SCRAMBLER',
      subtitle: 'STAR CLUSTER',
      x: 2.45,
      z: -0.85,
      radius: 0.46,
      points: 3500,
      color: 0xc084fc,
      accentHex: '#c084fc',
      outdoor: true,
      kind: 'spinner',
      kickVx: 0,
      kickVz: 0,
      hitFlash: 0,
      cooldown: 0,
      animPhase: 0,
      animSpeed: 1.8,
      hits: 0,
    },
    {
      id: 'safariCruise',
      name: 'Safari Boat Cruise',
      short: 'SAFARI BOAT',
      subtitle: 'COVERED GROTTO',
      x: 3.3,
      z: -6.0,
      radius: 0.48,
      points: 4800,
      color: 0x2dd4bf,
      accentHex: '#2dd4bf',
      outdoor: false, // Covered jungle grotto — stays OPEN during storms for 2x bonus!
      kind: 'saucer',
      kickVx: -6.5,
      kickVz: -5.8, // kicks smoothly toward E-V-O & bumpers
      hitFlash: 0,
      cooldown: 0,
      animPhase: 0,
      animSpeed: 1.2,
      hits: 0,
    },
    {
      id: 'auroraTower',
      name: 'Aurora Fireworks Tower',
      short: 'AURORA TOWER',
      subtitle: 'MULTIPLIER SPIRE',
      x: 2.55,
      z: -9.85,
      radius: 0.52,
      points: 6000,
      color: 0xfde047,
      accentHex: '#fde047',
      outdoor: true,
      kind: 'tower',
      kickVx: -6.8,
      kickVz: 2.4, // kicks cleanly left straight into the E-V-O rollover lanes!
      hitFlash: 0,
      cooldown: 0,
      animPhase: 0,
      animSpeed: 1.1,
      hits: 0,
    },
  ];
}

// Hidden Underground Train Tunnel Ramps — whisk the ball swiftly across the park playfield!
export function createTrainTunnels(): TrainTunnelDef[] {
  return [
    {
      id: 'canyonExpress',
      name: 'Canyon Express Tunnel',
      short: 'TRAIN TUNNEL E→W',
      entryX: 5.9,
      entryZ: 3.85,
      entryRadius: 0.58,
      exitX: -5.78,
      exitZ: 4.55,
      exitVx: 0.2,
      exitVz: 6.0, // feeds cleanly right down the left inlane onto the lower-left flipper!
      points: 5500,
      color: 0xf59e0b,
      accentHex: '#fbbf24',
      controlPoints: [
        [5.9, 0.25, 3.85],
        [4.2, -0.35, 4.45],
        [-0.6, -0.45, 4.25],
        [-4.2, -0.35, 4.4],
        [-5.78, 0.28, 4.55],
      ],
      hitFlash: 0,
      uses: 0,
    },
    {
      id: 'summitExpress',
      name: 'Summit Starlight Tunnel',
      short: 'TRAIN TUNNEL W→TOP',
      entryX: -7.05,
      entryZ: 2.55,
      entryRadius: 0.58,
      exitX: -1.35,
      exitZ: -10.55,
      exitVx: 1.2,
      exitVz: 6.2, // pops out cleanly at top arch straight into the E-V-O lanes & center bumpers!
      points: 6500,
      color: 0x38e8ff,
      accentHex: '#38e8ff',
      controlPoints: [
        [-7.05, 0.25, 2.55],
        [-7.45, -0.38, -2.2],
        [-7.25, -0.42, -7.8],
        [-4.6, -0.35, -10.9],
        [-1.35, 0.28, -10.55],
      ],
      hitFlash: 0,
      uses: 0,
    },
  ];
}

export function createEvoLetters(): EvoLetterDef[] {
  // Three distinct upper-back rollover lanes framed by 4 physical divider walls (-2.075, -0.825, +0.425, +1.675),
  // cleanly nestled above the pop bumpers with generous ball clearance.
  return [
    {
      id: 'E',
      letter: 'E',
      x: -1.45,
      z: -8.75,
      radius: 0.48,
      color: 0x5eead4, // Googie mint-cyan
      lit: false,
      hitFlash: 0,
      cooldown: 0,
    },
    {
      id: 'V',
      letter: 'V',
      x: -0.2,
      z: -8.75,
      radius: 0.48,
      color: 0xfde047, // Sunburst gold
      lit: false,
      hitFlash: 0,
      cooldown: 0,
    },
    {
      id: 'O',
      letter: 'O',
      x: 1.05,
      z: -8.75,
      radius: 0.48,
      color: 0xff8a75, // Googie coral
      lit: false,
      hitFlash: 0,
      cooldown: 0,
    },
  ];
}

export function createDropTargets(): DropTargetDef[] {
  return [
    // Left Bank: Sweet Treats (diagonal bank shootable from lower-right flipper)
    {
      id: 'drop_lollipop',
      bankId: 'treats',
      bankName: 'SWEET TREATS',
      itemType: 'lollipop',
      label: 'Giant Lollipop',
      x: -3.65,
      z: 1.25,
      radius: 0.36,
      points: 1200,
      color: 0xff6b81,
      dropped: false,
      dropAnim: 0,
      hitFlash: 0,
    },
    {
      id: 'drop_popcorn',
      bankId: 'treats',
      bankName: 'SWEET TREATS',
      itemType: 'popcorn',
      label: 'Popcorn Bucket',
      x: -3.35,
      z: 2.15,
      radius: 0.36,
      points: 1200,
      color: 0xfbbf24,
      dropped: false,
      dropAnim: 0,
      hitFlash: 0,
    },
    {
      id: 'drop_balloon',
      bankId: 'treats',
      bankName: 'SWEET TREATS',
      itemType: 'balloon',
      label: 'Balloon Cluster',
      x: -3.05,
      z: 3.05,
      radius: 0.36,
      points: 1200,
      color: 0x38e8ff,
      dropped: false,
      dropAnim: 0,
      hitFlash: 0,
    },
    // Right Bank: Prize Pavilion (diagonal bank shootable from lower-left flipper)
    {
      id: 'drop_ticket',
      bankId: 'prizes',
      bankName: 'PRIZE PAVILION',
      itemType: 'ticket',
      label: 'Golden Ticket',
      x: 2.45,
      z: 0.85,
      radius: 0.36,
      points: 1200,
      color: 0xfacc15,
      dropped: false,
      dropAnim: 0,
      hitFlash: 0,
    },
    {
      id: 'drop_plushie',
      bankId: 'prizes',
      bankName: 'PRIZE PAVILION',
      itemType: 'plushie',
      label: 'Prize Plushie',
      x: 2.15,
      z: 1.75,
      radius: 0.36,
      points: 1200,
      color: 0x2dd4bf,
      dropped: false,
      dropAnim: 0,
      hitFlash: 0,
    },
    {
      id: 'drop_icecream',
      bankId: 'prizes',
      bankName: 'PRIZE PAVILION',
      itemType: 'icecream',
      label: 'Swirl Cone',
      x: 1.85,
      z: 2.65,
      radius: 0.36,
      points: 1200,
      color: 0xf472b6,
      dropped: false,
      dropAnim: 0,
      hitFlash: 0,
    },
  ];
}
