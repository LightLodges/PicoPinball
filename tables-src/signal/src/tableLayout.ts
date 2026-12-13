import { Flipper, PopBumper, RolloverLane, StandupTarget, WallSegment } from './types';

export const TABLE_W = 540;
export const TABLE_H = 920;
export const BALL_RADIUS = 11.5;

export const PLAYFIELD_LEFT = 24;
export const PLAYFIELD_RIGHT = 464;
export const SHOOTER_LANE_LEFT = 468;
export const SHOOTER_LANE_RIGHT = 516;
export const SHOOTER_BALL_X = 492;
export const SHOOTER_REST_Y = 824;

export const SPRAY_CAN_POS = { x: 132, y: 360, radius: 24 };
export const PORTAL_POS = { x: 358, y: 360, radius: 28 };

// Stern-style expanded flow features in the annotated orbit & upper-arch zones
export const LEFT_ORBIT_SPINNER = { x: 46, y: 264, radius: 22 };
export const RIGHT_ORBIT_GATE = { x: 440, y: 264, radius: 22 };
export const UPPER_SECRET_POS = { x: 245, y: 58, radius: 22 };
export const TOWER_VAULT_POS = { x: 374, y: 186, radius: 24 };
export const COMMUNITY_FRIDGE_POS = { x: 112, y: 468, radius: 22 };
export const WRITER_TAG_POS = { x: 422, y: 492, radius: 20 };
export const LEFT_KICKBACK_POS = { x: 44, y: 718, radius: 20 };

export const LEFT_RAMP_GATE = { x: 96, y: 268, radius: 25 };
export const RIGHT_RAMP_GATE = { x: 394, y: 268, radius: 25 };

// Hidden Subway Ramp Entrances (recessed grates in mid-upper playfield for quick underground getaways!)
export const SUBWAY_LEFT_ENTRY = { x: 162, y: 296, radius: 19 };
export const SUBWAY_RIGHT_ENTRY = { x: 328, y: 296, radius: 19 };

// Left Subway dives underground and ejects cleanly onto the Left Inlane for a controlled flipper combo
export const SUBWAY_LEFT_PATH: Array<{ x: number; y: number; z: number }> = [
  { x: 162, y: 296, z: -0.04 },
  { x: 146, y: 390, z: -0.45 },
  { x: 112, y: 540, z: -0.45 },
  { x: 86, y: 650, z: -0.22 },
  { x: 82, y: 688, z: 0.0 },
];

// Right Subway dives underground and ejects cleanly into the Upper Left Orbit for a high-speed getaway
export const SUBWAY_RIGHT_PATH: Array<{ x: number; y: number; z: number }> = [
  { x: 328, y: 296, z: -0.04 },
  { x: 260, y: 268, z: -0.45 },
  { x: 142, y: 242, z: -0.45 },
  { x: 64, y: 232, z: -0.22 },
  { x: 52, y: 218, z: 0.0 },
];

export interface MovingShotSpot {
  id: string;
  label: string;
  x: number;
  y: number;
}

export const DISAPPEARING_WALL_SPOTS: MovingShotSpot[] = [
  { id: 'left_orbit', label: 'LEFT ORBIT', x: LEFT_ORBIT_SPINNER.x, y: LEFT_ORBIT_SPINNER.y },
  { id: 'upper_secret', label: 'UPPER ARCH', x: UPPER_SECRET_POS.x, y: UPPER_SECRET_POS.y },
  { id: 'tower_vault', label: 'TOWER VAULT', x: TOWER_VAULT_POS.x, y: TOWER_VAULT_POS.y },
  { id: 'community_fridge', label: 'FRIDGE BANK', x: COMMUNITY_FRIDGE_POS.x, y: COMMUNITY_FRIDGE_POS.y },
  { id: 'portal', label: 'BRICK PORTAL', x: PORTAL_POS.x, y: PORTAL_POS.y },
];

export interface RallyOrganizerSpec {
  id: string;
  name: string;
  role: string;
  portraitPath: string;
  x: number;
  y: number;
  nx: number;
  ny: number;
  halfW: number;
}

// 5 distinct Crimson-Hooded Rally Organizers placed in open sightlines that never block lanes, ramps, or flippers
export const RALLY_ORGANIZERS: RallyOrganizerSpec[] = [
  {
    id: 'rally_zara',
    name: 'ZARA',
    role: 'Mural Lead',
    portraitPath: 'assets/sprites/rally_zara.jpg',
    x: 112,
    y: 178,
    nx: 0.65,
    ny: 0.76,
    halfW: 14,
  },
  {
    id: 'rally_nadia',
    name: 'NADIA',
    role: 'Mesh Tech',
    portraitPath: 'assets/sprites/rally_nadia.jpg',
    x: 194,
    y: 374,
    nx: 0.35,
    ny: 0.94,
    halfW: 14,
  },
  {
    id: 'rally_imani',
    name: 'IMANI',
    role: 'Block Captain',
    portraitPath: 'assets/sprites/rally_imani.jpg',
    x: 245,
    y: 418,
    nx: 0,
    ny: 1,
    halfW: 15,
  },
  {
    id: 'rally_soraia',
    name: 'SORAIA',
    role: 'Aid Runner',
    portraitPath: 'assets/sprites/rally_soraia.jpg',
    x: 296,
    y: 374,
    nx: -0.35,
    ny: 0.94,
    halfW: 14,
  },
  {
    id: 'rally_tasha',
    name: 'TASHA',
    role: 'Sound Chief',
    portraitPath: 'assets/sprites/rally_tasha.jpg',
    x: 245,
    y: 556,
    nx: 0,
    ny: 1,
    halfW: 15,
  },
];

export interface CrewAssistSpot {
  id: 'left_ramp' | 'right_ramp' | 'left_orbit' | 'right_orbit' | 'mural';
  label: string;
  x: number;
  y: number;
}

export const CREW_ASSIST_SPOTS: CrewAssistSpot[] = [
  { id: 'left_ramp', label: 'LEFT RAMP', x: LEFT_RAMP_GATE.x, y: LEFT_RAMP_GATE.y },
  { id: 'right_ramp', label: 'RIGHT RAMP', x: RIGHT_RAMP_GATE.x, y: RIGHT_RAMP_GATE.y },
  { id: 'left_orbit', label: 'LEFT ORBIT', x: LEFT_ORBIT_SPINNER.x, y: LEFT_ORBIT_SPINNER.y },
  { id: 'right_orbit', label: 'CITY GATE', x: RIGHT_ORBIT_GATE.x, y: RIGHT_ORBIT_GATE.y },
  { id: 'mural', label: 'MURAL TARGET', x: 136, y: 544 },
];

export interface GraffitiTargetPose {
  x: number;
  y: number;
  nx: number;
  ny: number;
  slideAxisX?: number;
  slideAxisY?: number;
  slideRange?: number;
  slideSpeed?: number;
}

export interface CityGraffitiLayout {
  mural_1: GraffitiTargetPose;
  mural_2: GraffitiTargetPose;
  writer_tag: GraffitiTargetPose;
}

// Each city repositions the graffiti mural & tag targets along different walls and moving tracks!
export const CITY_GRAFFITI_LAYOUTS: Record<string, CityGraffitiLayout> = {
  oakland: {
    mural_1: { x: 136, y: 544, nx: 0.78, ny: 0.62, slideAxisX: 0.25, slideAxisY: -0.96, slideRange: 22, slideSpeed: 1.2 },
    mural_2: { x: 352, y: 544, nx: -0.78, ny: 0.62, slideAxisX: -0.25, slideAxisY: -0.96, slideRange: 22, slideSpeed: 1.2 },
    writer_tag: { x: 422, y: 492, nx: -0.92, ny: 0.38 },
  },
  'los-angeles': {
    mural_1: { x: 118, y: 492, nx: 0.88, ny: 0.46, slideAxisX: 0.15, slideAxisY: -0.98, slideRange: 28, slideSpeed: 1.45 },
    mural_2: { x: 374, y: 468, nx: -0.88, ny: 0.46, slideAxisX: -0.15, slideAxisY: 0.98, slideRange: 26, slideSpeed: 1.45 },
    writer_tag: { x: 244, y: 466, nx: 0, ny: 1 },
  },
  atlanta: {
    mural_1: { x: 158, y: 514, nx: 0.65, ny: 0.76, slideAxisX: 0.76, slideAxisY: -0.65, slideRange: 24, slideSpeed: 1.6 },
    mural_2: { x: 330, y: 514, nx: -0.65, ny: 0.76, slideAxisX: -0.76, slideAxisY: -0.65, slideRange: 24, slideSpeed: 1.6 },
    writer_tag: { x: 74, y: 488, nx: 0.94, ny: 0.34 },
  },
  minneapolis: {
    mural_1: { x: 146, y: 572, nx: 0.74, ny: 0.67, slideAxisX: 0.3, slideAxisY: -0.95, slideRange: 20, slideSpeed: 1.15 },
    mural_2: { x: 368, y: 510, nx: -0.86, ny: 0.51, slideAxisX: 0, slideAxisY: 1, slideRange: 26, slideSpeed: 1.3 },
    writer_tag: { x: 420, y: 472, nx: -0.92, ny: 0.38 },
  },
  baltimore: {
    mural_1: { x: 112, y: 536, nx: 0.92, ny: 0.38, slideAxisX: 0, slideAxisY: -1, slideRange: 30, slideSpeed: 1.75 },
    mural_2: { x: 342, y: 564, nx: -0.72, ny: 0.69, slideAxisX: -0.45, slideAxisY: -0.89, slideRange: 28, slideSpeed: 1.75 },
    writer_tag: { x: 244, y: 492, nx: 0, ny: 1 },
  },
  miami: {
    mural_1: { x: 148, y: 486, nx: 0.7, ny: 0.71, slideAxisX: 0.55, slideAxisY: 0.83, slideRange: 26, slideSpeed: 1.55 },
    mural_2: { x: 342, y: 486, nx: -0.7, ny: 0.71, slideAxisX: -0.55, slideAxisY: 0.83, slideRange: 26, slideSpeed: 1.55 },
    writer_tag: { x: 422, y: 516, nx: -0.94, ny: 0.34 },
  },
  barcelona: {
    mural_1: { x: 126, y: 566, nx: 0.84, ny: 0.54, slideAxisX: 0.2, slideAxisY: -0.98, slideRange: 26, slideSpeed: 1.35 },
    mural_2: { x: 364, y: 566, nx: -0.84, ny: 0.54, slideAxisX: -0.2, slideAxisY: -0.98, slideRange: 26, slideSpeed: 1.35 },
    writer_tag: { x: 76, y: 506, nx: 0.92, ny: 0.38 },
  },
  medellin: {
    mural_1: { x: 162, y: 548, nx: 0.62, ny: 0.78, slideAxisX: 0.6, slideAxisY: -0.8, slideRange: 28, slideSpeed: 1.65 },
    mural_2: { x: 328, y: 548, nx: -0.62, ny: 0.78, slideAxisX: -0.6, slideAxisY: -0.8, slideRange: 28, slideSpeed: 1.65 },
    writer_tag: { x: 418, y: 486, nx: -0.92, ny: 0.38 },
  },
};

// Back ramps enter glowing brick-wall portals at the upper arch and emerge from matching
// side-wall exit portals onto elevated wireform return lanes (cross-table wall warp!)
export const LEFT_RAMP_ENTRY_PATH: Array<{ x: number; y: number; z: number }> = [
  { x: 96, y: 268, z: 0.12 },
  { x: 78, y: 192, z: 0.62 },
  { x: 80, y: 112, z: 1.05 },
];

export const LEFT_RAMP_EXIT_PATH: Array<{ x: number; y: number; z: number }> = [
  { x: 444, y: 382, z: 0.92 },
  { x: 436, y: 516, z: 0.62 },
  { x: 416, y: 650, z: 0.28 },
  { x: 406, y: 718, z: 0.05 },
];

export const RIGHT_RAMP_ENTRY_PATH: Array<{ x: number; y: number; z: number }> = [
  { x: 394, y: 268, z: 0.12 },
  { x: 412, y: 192, z: 0.62 },
  { x: 406, y: 112, z: 1.05 },
];

export const RIGHT_RAMP_EXIT_PATH: Array<{ x: number; y: number; z: number }> = [
  { x: 46, y: 382, z: 0.92 },
  { x: 54, y: 516, z: 0.62 },
  { x: 74, y: 650, z: 0.28 },
  { x: 82, y: 718, z: 0.05 },
];

// Wall portal anchor points where back ramps pierce brick walls and re-emerge
export const RAMP_WALL_PORTALS = {
  leftEntry: { x: 80, y: 108, z: 1.06, color: 0xe63946, accent: 0xf4c95d },
  leftExitOnRightWall: { x: 448, y: 382, z: 0.94, color: 0xe63946, accent: 0xf4c95d },
  rightEntry: { x: 406, y: 108, z: 1.06, color: 0x3ef2a8, accent: 0xf4c95d },
  rightExitOnLeftWall: { x: 42, y: 382, z: 0.94, color: 0x3ef2a8, accent: 0xf4c95d },
};

// Backwards-compatible aliases
export const LEFT_RAMP_PATH = LEFT_RAMP_ENTRY_PATH;
export const RIGHT_RAMP_PATH = RIGHT_RAMP_ENTRY_PATH;

export const SAFE_SHIELD_BAR = {
  x1: 204,
  y1: 856,
  x2: 284,
  y2: 856,
};

export function createFlippers(): Flipper[] {
  return [
    {
      side: 'left',
      pivotX: 140,
      pivotY: 804,
      length: 80,
      baseRadius: 11.5,
      tipRadius: 7.5,
      restAngle: 0.44,
      activeAngle: -0.54,
      angle: 0.44,
      prevAngle: 0.44,
      angularVelocity: 0,
      pressed: false,
    },
    {
      side: 'right',
      pivotX: 348,
      pivotY: 804,
      length: 80,
      baseRadius: 11.5,
      tipRadius: 7.5,
      restAngle: Math.PI - 0.44,
      activeAngle: Math.PI + 0.54,
      angle: Math.PI - 0.44,
      prevAngle: Math.PI - 0.44,
      angularVelocity: 0,
      pressed: false,
    },
  ];
}

export function createPopBumpers(): PopBumper[] {
  return [
    { id: 'bumper_left', x: 202, y: 244, radius: 26, impulse: 430, flashTimer: 0, label: 'SUB L' },
    { id: 'bumper_right', x: 288, y: 244, radius: 26, impulse: 430, flashTimer: 0, label: 'SUB R' },
    { id: 'bumper_center', x: 245, y: 316, radius: 26, impulse: 450, flashTimer: 0, label: 'BASS' },
  ];
}

// 5-Letter Signal Lanes spelling C-L-O-A-K!
export function createRolloverLanes(): RolloverLane[] {
  return [
    { id: 'lane_c', x: 153, y: 132, radius: 14, label: 'C', lit: false, cooldown: 0 },
    { id: 'lane_l', x: 199, y: 122, radius: 14, label: 'L', lit: false, cooldown: 0 },
    { id: 'lane_o', x: 245, y: 118, radius: 14, label: 'O', lit: false, cooldown: 0 },
    { id: 'lane_a', x: 291, y: 122, radius: 14, label: 'A', lit: false, cooldown: 0 },
    { id: 'lane_k', x: 337, y: 132, radius: 14, label: 'K', lit: false, cooldown: 0 },
  ];
}

export function createTargets(): StandupTarget[] {
  return [
    // 4 DIY Mesh Relay targets
    { id: 'comm_1', x: 146, y: 200, nx: 0.6, ny: 0.8, halfW: 16, category: 'comm', label: 'RELAY 1', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'comm_2', x: 184, y: 422, nx: 0.4, ny: 0.92, halfW: 16, category: 'comm', label: 'RELAY 2', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'comm_3', x: 306, y: 422, nx: -0.4, ny: 0.92, halfW: 16, category: 'comm', label: 'RELAY 3', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'comm_4', x: 326, y: 214, nx: -0.6, ny: 0.8, halfW: 15, category: 'comm', label: 'RELAY 4', lit: false, flashTimer: 0, cooldown: 0 },

    // 4 Street Gate / Flood Cleanup targets (tucked slightly inward so Left/Right outer orbits stay wide open!)
    { id: 'target_courts', x: 76, y: 348, nx: 0.95, ny: 0.3, halfW: 16, category: 'community', subType: 'courts', label: 'GATE 1', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'target_parks', x: 72, y: 422, nx: 0.98, ny: 0.15, halfW: 16, category: 'community', subType: 'parks', label: 'GATE 2', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'target_markets', x: 416, y: 422, nx: -0.98, ny: 0.15, halfW: 16, category: 'community', subType: 'markets', label: 'GATE 3', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'target_restaurants', x: 412, y: 348, nx: -0.95, ny: 0.3, halfW: 16, category: 'community', subType: 'restaurants', label: 'GATE 4', lit: false, flashTimer: 0, cooldown: 0 },

    // Community Fridge bank target (deliver reclaimed Supplies!)
    {
      id: 'community_fridge',
      x: COMMUNITY_FRIDGE_POS.x,
      y: COMMUNITY_FRIDGE_POS.y,
      nx: 0.85,
      ny: 0.52,
      halfW: 20,
      category: 'fridge',
      label: 'FRIDGE',
      lit: false,
      flashTimer: 0,
      cooldown: 0,
    },

    // Writer Tag Shot target (lit by The Writer crew perk!)
    {
      id: 'writer_tag',
      x: WRITER_TAG_POS.x,
      y: WRITER_TAG_POS.y,
      nx: -0.92,
      ny: 0.38,
      halfW: 18,
      category: 'tag',
      label: 'TAG SHOT',
      lit: false,
      flashTimer: 0,
      cooldown: 0,
    },

    // Collaborative Mural Targets (build 4-stage Collaborative Mural masterpiece!)
    {
      id: 'mural_1',
      x: 136,
      y: 544,
      nx: 0.78,
      ny: 0.62,
      halfW: 17,
      category: 'mural',
      label: 'MURAL L',
      lit: false,
      flashTimer: 0,
      cooldown: 0,
    },
    {
      id: 'mural_2',
      x: 352,
      y: 544,
      nx: -0.78,
      ny: 0.62,
      halfW: 17,
      category: 'mural',
      label: 'MURAL R',
      lit: false,
      flashTimer: 0,
      cooldown: 0,
    },

    // Glowing Side Breaker Targets (fill Shield Meter -> Safe Zone Shield)
    { id: 'shield_l1', x: 36, y: 528, nx: 1, ny: 0, halfW: 14, category: 'shield', label: 'SHIELD', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'shield_l2', x: 36, y: 568, nx: 1, ny: 0, halfW: 14, category: 'shield', label: 'SHIELD', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'shield_l3', x: 36, y: 608, nx: 1, ny: 0, halfW: 14, category: 'shield', label: 'SHIELD', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'shield_r1', x: 452, y: 528, nx: -1, ny: 0, halfW: 14, category: 'shield', label: 'SHIELD', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'shield_r2', x: 452, y: 568, nx: -1, ny: 0, halfW: 14, category: 'shield', label: 'SHIELD', lit: false, flashTimer: 0, cooldown: 0 },
    { id: 'shield_r3', x: 452, y: 608, nx: -1, ny: 0, halfW: 14, category: 'shield', label: 'SHIELD', lit: false, flashTimer: 0, cooldown: 0 },

    // 5 Pop-Up Crimson-Hooded Rally Targets (recruit organizers into the Signal App -> Timed Rally Mode!)
    ...RALLY_ORGANIZERS.map((org): StandupTarget => ({
      id: org.id,
      x: org.x,
      y: org.y,
      nx: org.nx,
      ny: org.ny,
      halfW: org.halfW,
      category: 'rally',
      portraitPath: org.portraitPath,
      organizerName: org.name,
      label: org.name,
      lit: false,
      flashTimer: 0,
      cooldown: 0,
    })),
  ];
}

export function createWalls(): WallSegment[] {
  const walls: WallSegment[] = [];

  // 1. Curved top arch spanning x=24..516 around center (270, 266), radius 246
  // Smooth 32-segment arc feeds both Left & Right Outer Orbits cleanly around the upper arch!
  const cx = 270;
  const cy = 266;
  const r = 246;
  const steps = 32;
  for (let i = 0; i < steps; i++) {
    const a1 = Math.PI + (i / steps) * Math.PI;
    const a2 = Math.PI + ((i + 1) / steps) * Math.PI;
    walls.push({
      x1: cx + Math.cos(a1) * r,
      y1: cy + Math.sin(a1) * r,
      x2: cx + Math.cos(a2) * r,
      y2: cy + Math.sin(a2) * r,
      restitution: 0.62,
      kind: 'wall',
    });
  }

  // 2. Left outer wall (smooth continuous orbit channel!)
  walls.push({ x1: 24, y1: 266, x2: 24, y2: 760, restitution: 0.55, kind: 'wall' });
  // Left bottom drain funnel
  walls.push({ x1: 24, y1: 760, x2: 146, y2: 868, restitution: 0.35, kind: 'wall' });
  walls.push({ x1: 146, y1: 868, x2: 190, y2: 916, restitution: 0.3, kind: 'wall' });

  // 3. Right outer wall (shooter lane exterior)
  walls.push({ x1: 516, y1: 266, x2: 516, y2: 876, restitution: 0.4, kind: 'wall' });
  // Plunger floor
  walls.push({ x1: 468, y1: 876, x2: 516, y2: 876, restitution: 0.25, kind: 'wall' });

  // 4. Shooter lane inner divider wall (separates playfield x<=464 from shooter x>=468)
  // Top opens at y=224 so Right Outer Orbit curves seamlessly into the upper arch!
  walls.push({ x1: 464, y1: 224, x2: 464, y2: 760, restitution: 0.55, kind: 'wall' });
  // Right bottom drain funnel
  walls.push({ x1: 464, y1: 760, x2: 342, y2: 868, restitution: 0.35, kind: 'wall' });
  walls.push({ x1: 342, y1: 868, x2: 298, y2: 916, restitution: 0.3, kind: 'wall' });

  // 5. One-way gate at top of shooter lane (lets plunged balls out, keeps right-orbit balls inside the arch)
  walls.push({
    x1: 464,
    y1: 224,
    x2: 494,
    y2: 162,
    restitution: 0.58,
    oneWayNormal: { x: -0.9, y: 0.43 },
    kind: 'rail',
  });

  // 6. Top 5-lane rollover dividers (C | L | O | A | K)
  walls.push({ x1: 130, y1: 112, x2: 130, y2: 160, restitution: 0.5, kind: 'rail' });
  walls.push({ x1: 176, y1: 102, x2: 176, y2: 152, restitution: 0.5, kind: 'rail' });
  walls.push({ x1: 222, y1: 96, x2: 222, y2: 148, restitution: 0.5, kind: 'rail' });
  walls.push({ x1: 268, y1: 96, x2: 268, y2: 148, restitution: 0.5, kind: 'rail' });
  walls.push({ x1: 314, y1: 102, x2: 314, y2: 152, restitution: 0.5, kind: 'rail' });
  walls.push({ x1: 360, y1: 112, x2: 360, y2: 160, restitution: 0.5, kind: 'rail' });

  // 7. Left & Right Inlane / Outlane divider rails (tangent to top surface of resting flippers — zero V-trap!)
  walls.push({ x1: 64, y1: 642, x2: 64, y2: 736, restitution: 0.25, kind: 'guide' });
  walls.push({ x1: 64, y1: 736, x2: 144, y2: 793, restitution: 0.16, kind: 'guide' });

  walls.push({ x1: 424, y1: 642, x2: 424, y2: 736, restitution: 0.25, kind: 'guide' });
  walls.push({ x1: 424, y1: 736, x2: 344, y2: 793, restitution: 0.16, kind: 'guide' });

  // 8. Left Slingshot triangle (generous 35+ px inlane throat clearance)
  walls.push({ x1: 100, y1: 632, x2: 100, y2: 720, restitution: 0.45, kind: 'rail' });
  walls.push({ x1: 100, y1: 720, x2: 156, y2: 746, restitution: 0.35, kind: 'rail' });
  walls.push({ x1: 100, y1: 632, x2: 156, y2: 746, restitution: 1.35, kind: 'slingshot', slingSide: 'left' });

  // 9. Right Slingshot triangle
  walls.push({ x1: 388, y1: 632, x2: 388, y2: 720, restitution: 0.45, kind: 'rail' });
  walls.push({ x1: 388, y1: 720, x2: 332, y2: 746, restitution: 0.35, kind: 'rail' });
  walls.push({ x1: 388, y1: 632, x2: 332, y2: 746, restitution: 1.35, kind: 'slingshot', slingSide: 'right' });

  return walls;
}
