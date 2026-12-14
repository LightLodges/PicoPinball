import {
  ArtAsset,
  ArtStyleFilter,
  ArtStyleFilterId,
  GameModeDef,
  GameModeId,
  RemixConfig,
  UpgradeDef,
  UpgradeIdMap,
  VideoModePreset,
} from './types';

/**
 * PRISMATIC — Modular Artwork Registry (Art & Design by Evo • Creative Commons: CC:BY)
 * ---------------------------------------------------------------------------------
 * Creator: Evo
 * License: Creative Commons: CC:BY — remix, extend, or redistribute freely with attribution to Evo.
 *
 * Adding new artwork is simple:
 *   1. Drop a `.jpg` or `.png` file into `assets/art/`
 *   2. Append an entry to `EVO_ART_CATALOG` below (or call `registerCustomArt()` at runtime).
 *   It will automatically appear in the Remix Cabinet Backglass & Playfield pickers and
 *   bind to the 3D cabinet, backglass, playfield, art blades, and sidebars.
 */
export const TABLE_W = 540;
export const TABLE_H = 900;
export const PLUNGER_X = 508;
export const PLUNGER_LEFT_WALL = 484;
export const BALL_RADIUS = 12;
export const MAX_BALLS_PER_GAME = 3;

export const EVO_ART_CATALOG: ArtAsset[] = [
  {
    id: 'prism_portal',
    title: 'PRISM PORTAL',
    subtitle: 'Full-Spectrum Archway',
    src: 'assets/art/evo_prism_portal.jpg',
    accentColor: '#ff7b00',
    beamHue: 28,
    cityBonusLabel: 'PORTAL +25%',
  },
  {
    id: 'spectrum_sphere',
    title: 'SPECTRUM SPHERE',
    subtitle: 'Geometric Refracted Orb',
    src: 'assets/art/evo_spectrum_sphere.jpg',
    accentColor: '#00e5ff',
    beamHue: 192,
    cityBonusLabel: 'BUMP +25%',
  },
  {
    id: 'summit_spectrum',
    title: 'SUMMIT SPECTRUM',
    subtitle: 'Cosmic Starburst Ridge',
    src: 'assets/art/evo_summit_spectrum.jpg',
    accentColor: '#ff2e93',
    beamHue: 330,
    cityBonusLabel: 'RAMP +25%',
  },
  {
    id: 'prism_citadel',
    title: 'PRISM CITADEL',
    subtitle: 'Faceted Glass Metropolis',
    src: 'assets/art/evo_prism_citadel.jpg',
    accentColor: '#ffd400',
    beamHue: 48,
    cityBonusLabel: 'TARGET +25%',
  },
  {
    id: 'twilight_bay',
    title: 'TWILIGHT BAY',
    subtitle: 'Signal Sunset Coastline',
    src: 'assets/art/evo_twilight_bay.jpg',
    accentColor: '#ff5e3a',
    beamHue: 14,
    cityBonusLabel: 'TRAP +30%',
  },
  {
    id: 'chromatic_pulse',
    title: 'CHROMATIC PULSE',
    subtitle: '1970s Light Beam Study',
    src: 'assets/art/evo_chromatic_pulse.jpg',
    accentColor: '#39ff14',
    beamHue: 112,
    cityBonusLabel: 'COMBO +25%',
  },
  {
    id: 'horizon_vision',
    title: 'HORIZON VISION',
    subtitle: 'Refracted Prism Skyline',
    src: 'assets/art/evo_horizon_vision.jpg',
    accentColor: '#38bdf8',
    beamHue: 204,
    cityBonusLabel: 'SPINNER +30%',
  },
  {
    id: 'nebula_vortex',
    title: 'NEBULA VORTEX',
    subtitle: 'Deep Space Spiral Spectrum',
    src: 'assets/art/evo_nebula_vortex.jpg',
    accentColor: '#c084fc',
    beamHue: 282,
    cityBonusLabel: 'VAULT +30%',
  },
];

export const ART_STYLE_FILTERS: ArtStyleFilter[] = [
  {
    id: 'original',
    title: 'ORIGINAL ART',
    subtitle: 'Pure Creator Palette',
    cssFilter: 'none',
    tintHex: '#ffffff',
    emissiveBoost: 0.24,
    accentColor: '#ffd400',
  },
  {
    id: 'prism_chrome',
    title: 'PRISM CHROME',
    subtitle: 'High-Contrast Arcade Glass',
    cssFilter: 'contrast(1.16) saturate(1.42) brightness(1.04)',
    tintHex: '#eef8ff',
    emissiveBoost: 0.34,
    accentColor: '#00e5ff',
  },
  {
    id: 'neon_visor',
    title: 'NEON VISOR',
    subtitle: 'Retro Cyber Magenta & Cyan',
    cssFilter: 'contrast(1.2) saturate(1.6) hue-rotate(-18deg)',
    tintHex: '#ffd8f4',
    emissiveBoost: 0.38,
    accentColor: '#ff2e93',
  },
  {
    id: 'cyber_holo',
    title: 'CYBER HOLO',
    subtitle: 'Electric Teal Matrix Spin',
    cssFilter: 'contrast(1.15) saturate(1.38) hue-rotate(42deg) brightness(1.02)',
    tintHex: '#c8fff2',
    emissiveBoost: 0.36,
    accentColor: '#00f5d4',
  },
  {
    id: 'solar_synth',
    title: 'SOLAR SYNTH',
    subtitle: '1970s Warm Prism Glow',
    cssFilter: 'contrast(1.18) saturate(1.52) sepia(0.14) hue-rotate(-10deg)',
    tintHex: '#ffe5c2',
    emissiveBoost: 0.35,
    accentColor: '#ff7b00',
  },
  {
    id: 'ultraviolet',
    title: 'ULTRAVIOLET',
    subtitle: 'Blacklight Crystal Refraction',
    cssFilter: 'contrast(1.22) saturate(1.65) hue-rotate(24deg) brightness(0.98)',
    tintHex: '#e2ccff',
    emissiveBoost: 0.4,
    accentColor: '#a855f7',
  },
];

export const GAME_MODES: GameModeDef[] = [
  {
    id: 'prism_rush',
    name: 'PRISM RUSH',
    shortName: 'RUSH',
    icon: '⚡',
    ruleTag: 'RAMPS 2.5X',
    artId: 'prism_portal',
    artStyleId: 'prism_chrome',
    primaryColor: '#00e5ff',
    secondaryColor: '#ff2e93',
    primaryHue: 192,
    secondaryHue: 330,
    voClip: 'mode_prism_rush',
  },
  {
    id: 'vault_heist',
    name: 'VAULT HEIST',
    shortName: 'VAULT',
    icon: '🔒',
    ruleTag: '6-RAMP LOCK',
    artId: 'prism_citadel',
    artStyleId: 'cyber_holo',
    primaryColor: '#39ff14',
    secondaryColor: '#ffd400',
    primaryHue: 118,
    secondaryHue: 48,
    voClip: 'mode_vault_heist',
  },
  {
    id: 'crystal_cavern',
    name: 'CRYSTAL CAVERN',
    shortName: 'CAVERN',
    icon: '💎',
    ruleTag: 'CAVE + DROPS',
    artId: 'spectrum_sphere',
    artStyleId: 'ultraviolet',
    primaryColor: '#a855f7',
    secondaryColor: '#00e5ff',
    primaryHue: 274,
    secondaryHue: 192,
    voClip: 'mode_crystal_cavern',
  },
  {
    id: 'neon_overdrive',
    name: 'NEON OVERDRIVE',
    shortName: 'NEON',
    icon: '🔥',
    ruleTag: 'BUMP + SPIN 3X',
    artId: 'chromatic_pulse',
    artStyleId: 'solar_synth',
    primaryColor: '#ff7b00',
    secondaryColor: '#ff2e93',
    primaryHue: 28,
    secondaryHue: 332,
    voClip: 'mode_neon_overdrive',
  },
  {
    id: 'cyber_grid',
    name: 'CYBER GRID',
    shortName: 'GRID',
    icon: '🌐',
    ruleTag: 'PORTAL + DROPS',
    artId: 'horizon_vision',
    artStyleId: 'neon_visor',
    primaryColor: '#00f5d4',
    secondaryColor: '#3b82f6',
    primaryHue: 168,
    secondaryHue: 218,
    voClip: 'mode_cyber_grid',
  },
  {
    id: 'prismatic_source',
    name: 'PRISMATIC SOURCE',
    shortName: 'SOURCE',
    icon: '🌈',
    ruleTag: '4-BALL 3X',
    artId: 'summit_spectrum',
    artStyleId: 'prism_chrome',
    primaryColor: '#ff2e93',
    secondaryColor: '#ffd400',
    primaryHue: 330,
    secondaryHue: 48,
    voClip: 'mode_prismatic_source',
  },
];

export const TYCOON_UPGRADES: UpgradeDef[] = [
  {
    key: 'rampOverdrive',
    name: 'RAMP OVERDRIVE',
    shortDesc: '+35% ramp score & -1 ramp per Vault lock',
    maxLevel: 3,
    baseCost: 40,
    costStep: 90,
    accent: '#00e5ff',
  },
  {
    key: 'bumperOverdrive',
    name: 'BUMPER SURGE',
    shortDesc: 'Higher pop-bumper power & points',
    maxLevel: 3,
    baseCost: 45,
    costStep: 95,
    accent: '#ffd400',
  },
  {
    key: 'cabinetArt',
    name: 'MODULAR ART',
    shortDesc: 'Unlocks Backglass Decals, Front Art & +15% pts',
    maxLevel: 3,
    baseCost: 60,
    costStep: 120,
    accent: '#ff2e93',
  },
  {
    key: 'prismLighting',
    name: 'PRISM LIGHTING',
    shortDesc: 'Boosts cabinet LEDs, bloom & +10% all hits',
    maxLevel: 3,
    baseCost: 50,
    costStep: 100,
    accent: '#a855f7',
  },
  {
    key: 'ballSaver',
    name: 'BALL SAVER',
    shortDesc: '+0.3s launch save (up to 5.9s)',
    maxLevel: 3,
    baseCost: 30,
    costStep: 70,
    accent: '#38bdf8',
  },
  {
    key: 'portalMult',
    name: 'PORTAL BOOST',
    shortDesc: 'Faster charge & +50% warp bonus',
    maxLevel: 3,
    baseCost: 65,
    costStep: 135,
    accent: '#ff7b00',
  },
  {
    key: 'magnetSave',
    name: 'MAGNET SAVE',
    shortDesc: 'Saves draining balls (1/ball per lvl)',
    maxLevel: 3,
    baseCost: 90,
    costStep: 190,
    accent: '#39ff14',
  },
  {
    key: 'wizardShortcut',
    name: 'WIZARD SHORTCUT',
    shortDesc: 'Lv1: 50% faster Wizard • Lv2: Instant Wizard!',
    maxLevel: 2,
    baseCost: 300,
    costStep: 500,
    accent: '#ff1744',
  },
];

export const BACKGLASS_DECAL_CATALOG: import('./types').BackglassDecalDef[] = [
  {
    id: 'classic_chrome',
    title: 'CLASSIC CHROME',
    subtitle: 'Clean Mitred Bezel Frame',
    unlockTier: 0,
    accentColor: '#00e5ff',
    secondaryColor: '#ffd400',
  },
  {
    id: 'prism_starburst',
    title: 'PRISM STARBURST',
    subtitle: '1970s Refractor Rays (CC:BY Evo)',
    unlockTier: 1,
    accentColor: '#ffd400',
    secondaryColor: '#ff2e93',
  },
  {
    id: 'laser_horizon',
    title: 'LASER HORIZON',
    subtitle: 'Vector Grid & Twin Prisms (CC:BY Evo)',
    unlockTier: 2,
    accentColor: '#39ff14',
    secondaryColor: '#00e5ff',
  },
  {
    id: 'cosmic_eclipse',
    title: 'COSMIC ECLIPSE',
    subtitle: 'Full-Spectrum Halo Emblem (CC:BY Evo)',
    unlockTier: 3,
    accentColor: '#ff2e93',
    secondaryColor: '#a855f7',
  },
];

export const FRONT_CABINET_ART_CATALOG: import('./types').FrontCabinetArtDef[] = [
  {
    id: 'brushed_obsidian',
    title: 'BRUSHED OBSIDIAN',
    subtitle: 'Signature Chrome & Dark Slate',
    unlockTier: 0,
    primaryColor: '#0f172a',
    secondaryColor: '#38bdf8',
    accentColor: '#ffd400',
  },
  {
    id: 'spectrum_chevron',
    title: 'SPECTRUM CHEVRON',
    subtitle: 'Rainbow Arcade Racing Stripes',
    unlockTier: 1,
    primaryColor: '#1e1b4b',
    secondaryColor: '#ff2e93',
    accentColor: '#00e5ff',
  },
  {
    id: 'solar_prism',
    title: 'SOLAR PRISM',
    subtitle: '1970s Gold & Magenta Facets',
    unlockTier: 2,
    primaryColor: '#2a1205',
    secondaryColor: '#ff7b00',
    accentColor: '#ffd400',
  },
  {
    id: 'nebula_chrome',
    title: 'NEBULA CHROME',
    subtitle: 'Iridescent Cosmic Mirror Finish',
    unlockTier: 3,
    primaryColor: '#170a2e',
    secondaryColor: '#a855f7',
    accentColor: '#39ff14',
  },
];

export const VIDEO_MODE_PRESETS: VideoModePreset[] = [
  {
    id: 'analog_gears',
    title: 'ANALOG CLOCKWORK',
    tagline: 'Brass & Solenoid Telemetry',
    promptTemplate: 'EXPOSING UNDER-PLAYFIELD SOLENOIDS — CATCH PRISM CORES!',
    style: 'gears',
    accent: '#ffd400',
  },
  {
    id: 'digital_wireframe',
    title: 'WIREFRAME MATRIX',
    tagline: 'Vector Oscilloscope Breach',
    promptTemplate: 'BREACHING VECTOR BLUEPRINT — CAPTURE SPECTRUM NODES!',
    style: 'wireframe',
    accent: '#00e5ff',
  },
  {
    id: 'prism_odyssey',
    title: 'SIGNAL TOUR',
    tagline: 'Interdimensional Arcana',
    promptTemplate: 'HARVESTING REFRACTED LIGHT BEAMS!',
    style: 'prism',
    accent: '#ff2e93',
  },
];

export const WIREFRAME_ART_CATALOG: import('./types').WireframeArtStyle[] = [
  {
    id: 'prism_lattice',
    title: 'PRISM LATTICE',
    subtitle: 'Full-Spectrum Arches & Octahedra',
    gridColor: '#00e5ff',
    archColor: '#ff2e93',
    accentColor: '#ffd400',
    gridOpacity: 0.30,
    archOpacity: 0.44,
    accentOpacity: 0.38,
    prismScale: 1.0,
    prismSpinMult: 1.0,
    showFloatingPrisms: true,
    showArches: true,
    showFloorRays: true,
  },
  {
    id: 'synth_horizon',
    title: 'SYNTH HORIZON',
    subtitle: 'Sunset Magenta & Amber Vector Ribs',
    gridColor: '#ff7b00',
    archColor: '#ff2e93',
    accentColor: '#ffd400',
    gridOpacity: 0.36,
    archOpacity: 0.56,
    accentOpacity: 0.46,
    prismScale: 1.12,
    prismSpinMult: 0.85,
    showFloatingPrisms: true,
    showArches: true,
    showFloorRays: true,
  },
  {
    id: 'cyber_matrix',
    title: 'CYBER MATRIX',
    subtitle: 'Electric Cyan & Emerald Circuit Grid',
    gridColor: '#00f5d4',
    archColor: '#39ff14',
    accentColor: '#00e5ff',
    gridOpacity: 0.40,
    archOpacity: 0.50,
    accentOpacity: 0.44,
    prismScale: 0.96,
    prismSpinMult: 1.65,
    showFloatingPrisms: true,
    showArches: true,
    showFloorRays: true,
  },
  {
    id: 'celestial_aurora',
    title: 'CELESTIAL AURORA',
    subtitle: 'Violet & Gold Floating Crystal Prisms',
    gridColor: '#a855f7',
    archColor: '#00e5ff',
    accentColor: '#ffd400',
    gridOpacity: 0.28,
    archOpacity: 0.48,
    accentOpacity: 0.42,
    prismScale: 1.24,
    prismSpinMult: 0.55,
    showFloatingPrisms: true,
    showArches: true,
    showFloorRays: true,
  },
  {
    id: 'minimal_stealth',
    title: 'MINIMAL STEALTH',
    subtitle: 'Subtle Perimeter Frame Only',
    gridColor: '#38bdf8',
    archColor: '#64748b',
    accentColor: '#94a3b8',
    gridOpacity: 0.14,
    archOpacity: 0.16,
    accentOpacity: 0.12,
    prismScale: 0.0,
    prismSpinMult: 0.4,
    showFloatingPrisms: false,
    showArches: false,
    showFloorRays: false,
  },
];

export const WIREFRAME_3D_ELEMENTS: string[] = [
  'perimeter_floor_vector_grid',
  'radial_refraction_rays',
  'nested_cabinet_light_frames',
  'flanking_prism_rib_arches',
  'longitudinal_horizon_rails',
  'rear_monumental_wireframe_arch',
  'floating_wireframe_octahedrons_and_prisms',
];

export const DEFAULT_UPGRADES: UpgradeIdMap = {
  ballSaver: 0,
  portalMult: 0,
  bumperOverdrive: 0,
  magnetSave: 0,
  rampOverdrive: 0,
  cabinetArt: 0,
  prismLighting: 0,
  wizardShortcut: 0,
};

export const DEFAULT_REMIX: RemixConfig = {
  backglassId: 'prism_portal',
  cityId: 'spectrum_sphere',
  artStyleId: 'original',
  wireframeArtId: 'prism_lattice',
  backglassDecalId: 'classic_chrome',
  frontCabinetArtId: 'brushed_obsidian',
  videoPresetId: 'analog_gears',
  customPrompt: '',
  wireframeGrid: true,
  voiceoversEnabled: true,
  bgmEnabled: true,
  sfxEnabled: true,
  ambientVolume: 0.72,
  clearTableMode: false,
};

export function getBackglassDecalById(id: string): import('./types').BackglassDecalDef {
  return BACKGLASS_DECAL_CATALOG.find((d) => d.id === id) || BACKGLASS_DECAL_CATALOG[0];
}

export function getFrontCabinetArtById(id: string): import('./types').FrontCabinetArtDef {
  return FRONT_CABINET_ART_CATALOG.find((f) => f.id === id) || FRONT_CABINET_ART_CATALOG[0];
}

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  if (currentLevel <= 0) return def.baseCost;
  // Balanced single-run scaling: Tier 2 = base + step, Tier 3 = base + 3x step (rounded to 10 CR)
  const scale = currentLevel === 1 ? 1 : 3.0;
  return Math.round((def.baseCost + def.costStep * scale) / 10) * 10;
}

export function getArtById(id: string): ArtAsset {
  return EVO_ART_CATALOG.find((a) => a.id === id) || EVO_ART_CATALOG[0];
}

export function getArtStyleById(id: ArtStyleFilterId | string): ArtStyleFilter {
  return ART_STYLE_FILTERS.find((s) => s.id === id) || ART_STYLE_FILTERS[0];
}

/**
 * Registers a new artwork asset at runtime (e.g. uploaded in the Remix Cabinet drawer
 * or added by a community remix) while keeping Creative Commons CC:BY attribution intact.
 */
export function registerCustomArt(art: ArtAsset): ArtAsset {
  const existingIdx = EVO_ART_CATALOG.findIndex((a) => a.id === art.id);
  if (existingIdx >= 0) {
    EVO_ART_CATALOG[existingIdx] = art;
  } else {
    EVO_ART_CATALOG.push(art);
  }
  return art;
}

export function getWireframeArtById(id: string): import('./types').WireframeArtStyle {
  return WIREFRAME_ART_CATALOG.find((w) => w.id === id) || WIREFRAME_ART_CATALOG[0];
}

export function buildArtPackageManifest(remix: RemixConfig): import('./types').ArtPackageManifest {
  const backglass = getArtById(remix.backglassId);
  const playfield = getArtById(remix.cityId);
  const wireframeStyle = getWireframeArtById(remix.wireframeArtId);
  return {
    packageVersion: '1.1.0',
    title: 'PRISMATIC',
    license: 'Creative Commons: CC:BY',
    attribution: {
      creator: 'Evo',
      plaqueLines: [
        'PRISMATIC',
        'Art & Design by Evo',
        'Creative Commons: CC:BY',
      ],
      finish: 'Iridescent prism-edged brushed metal',
    },
    backglass,
    playfield,
    cabinet: {
      finish: 'Ridged mirror chrome with sealed matte obsidian case',
      plaque: 'Front iridescent attribution plaque under lockdown bar',
      lightingTheme: `${backglass.title} / ${wireframeStyle.title}`,
    },
    wireframe3D: {
      style: wireframeStyle,
      playfieldGridEnabled: remix.wireframeGrid,
      elements: [...WIREFRAME_3D_ELEMENTS],
    },
  };
}

export function getGameModeById(id: GameModeId): GameModeDef {
  return GAME_MODES.find((m) => m.id === id) || GAME_MODES[0];
}

export function getVideoPresetById(id: string): VideoModePreset {
  return VIDEO_MODE_PRESETS.find((v) => v.id === id) || VIDEO_MODE_PRESETS[0];
}
