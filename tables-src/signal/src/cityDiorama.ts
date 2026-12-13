import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CityConfig } from './types';

interface PropPlacement {
  model: string;
  x: number;
  y: number;
  z: number;
  rotY?: number;
  scale?: number;
  sway?: boolean;
}

const SHARED_PROPS: PropPlacement[] = [
  // Left sidewalk street furniture & realistic urban tech (outside left cabinet wall x = -5.55..-7.85)
  { model: 'urban_streetlamp', x: -6.15, y: 0.25, z: -6.2, rotY: 0, scale: 1.05 },
  { model: 'urban_streetlamp', x: -6.12, y: 0.25, z: -1.65, rotY: 0, scale: 1.05 },
  { model: 'street_sensor_pod', x: -6.38, y: 0.25, z: 4.82, rotY: 0.35, scale: 0.95 },
  { model: 'street_tech_cabinet', x: -6.58, y: 0.25, z: 3.95, rotY: Math.PI * 0.5, scale: 1.02 },
  { model: 'urban_bench_planter', x: -6.12, y: 0.25, z: 5.55, rotY: Math.PI * 0.5, scale: 0.88 },
  { model: 'comm_antenna_tower', x: -4.85, y: 4.95, z: -9.45, rotY: 0.25, scale: 0.85 },

  // Hero foreground street lightpost with junction box & sensor on the foreground-left curb (never blocks flippers/ball)
  { model: 'hero_lightpost', x: -6.05, y: 0.25, z: 6.75, rotY: 0.38, scale: 1.08 },

  // Right sidewalk street furniture & realistic urban tech (outside right cabinet wall x = +5.55..+7.85)
  { model: 'urban_streetlamp', x: 5.92, y: 0.25, z: -6.2, rotY: Math.PI, scale: 1.05 },
  { model: 'urban_streetlamp', x: 5.92, y: 0.25, z: -0.4, rotY: Math.PI, scale: 1.05 },
  { model: 'urban_streetlamp', x: 5.92, y: 0.25, z: 5.6, rotY: Math.PI, scale: 1.05 },
  { model: 'street_tech_cabinet', x: 6.28, y: 0.25, z: -2.25, rotY: -Math.PI * 0.5, scale: 1.0 },
  { model: 'street_sensor_pod', x: 5.96, y: 0.25, z: 1.65, rotY: -0.4, scale: 0.95 },
  { model: 'transit_stop', x: 6.32, y: 0.25, z: 2.75, rotY: -Math.PI * 0.5, scale: 0.92 },
  { model: 'comm_antenna_tower', x: 4.85, y: 4.95, z: -9.45, rotY: -0.25, scale: 0.85 },
];

const CITY_PLACEMENTS: Record<string, PropPlacement[]> = {
  'los-angeles': [
    // Upper arch corners (behind curved top rail)
    { model: 'la_mission_arch', x: -4.05, y: 0.02, z: -7.45, rotY: 0.42, scale: 0.78 },
    { model: 'la_cinema_marquee', x: 4.05, y: 0.02, z: -7.45, rotY: -0.42, scale: 0.76 },
    // Left sidewalk block (leaves flush Collab Mural & Graffiti Portal Wall completely unobstructed!)
    { model: 'la_palm_tree', x: -6.55, y: 0.25, z: -7.4, rotY: 0.3, scale: 1.25, sway: true },
    { model: 'la_cinema_marquee', x: -7.12, y: 0.25, z: -4.4, rotY: Math.PI * 0.5, scale: 1.06 },
    { model: 'la_palm_tree', x: -6.78, y: 0.25, z: -1.05, rotY: -0.6, scale: 1.12, sway: true },
    // Right sidewalk block
    { model: 'la_palm_tree', x: 6.45, y: 0.25, z: -7.4, rotY: -2.4, scale: 1.25, sway: true },
    { model: 'la_mission_arch', x: 6.82, y: 0.25, z: -4.3, rotY: -Math.PI * 0.5, scale: 1.16 },
    { model: 'la_palm_tree', x: 6.55, y: 0.25, z: -1.4, rotY: 2.2, scale: 1.16, sway: true },
    { model: 'la_cinema_marquee', x: 6.82, y: 0.25, z: 0.65, rotY: -Math.PI * 0.5, scale: 1.12 },
    // Backbox skyline crest
    { model: 'la_palm_tree', x: -3.2, y: 4.95, z: -9.45, rotY: 0.2, scale: 0.95, sway: true },
    { model: 'la_mission_arch', x: 0.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.92 },
    { model: 'la_palm_tree', x: 3.2, y: 4.95, z: -9.45, rotY: 2.9, scale: 0.95, sway: true },
  ],
  atlanta: [
    { model: 'atl_brick_row', x: -4.05, y: 0.02, z: -7.45, rotY: 0.42, scale: 0.74 },
    { model: 'atl_peach_tower', x: 4.05, y: 0.02, z: -7.45, rotY: -0.42, scale: 0.72 },
    { model: 'atl_oak_tree', x: -6.55, y: 0.25, z: -7.2, rotY: 0.2, scale: 1.15, sway: true },
    { model: 'atl_brick_row', x: -7.12, y: 0.25, z: -4.4, rotY: Math.PI * 0.5, scale: 1.06 },
    { model: 'atl_oak_tree', x: -6.78, y: 0.25, z: -1.05, rotY: 1.2, scale: 1.08, sway: true },
    { model: 'atl_peach_tower', x: 6.82, y: 0.25, z: -4.3, rotY: -Math.PI * 0.5, scale: 1.12 },
    { model: 'atl_oak_tree', x: 6.55, y: 0.25, z: -7.2, rotY: -0.8, scale: 1.15, sway: true },
    { model: 'atl_oak_tree', x: 6.65, y: 0.25, z: -1.4, rotY: 2.1, scale: 1.08, sway: true },
    { model: 'atl_brick_row', x: 6.82, y: 0.25, z: 0.65, rotY: -Math.PI * 0.5, scale: 1.12 },
    { model: 'atl_brick_row', x: -2.9, y: 4.95, z: -9.45, rotY: 0, scale: 0.85 },
    { model: 'atl_peach_tower', x: 0.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.88 },
    { model: 'atl_oak_tree', x: 2.9, y: 4.95, z: -9.45, rotY: 0.4, scale: 0.9, sway: true },
  ],
  minneapolis: [
    { model: 'msp_stone_arch', x: -4.05, y: 0.02, z: -7.45, rotY: 0.42, scale: 0.72 },
    { model: 'msp_glass_spire', x: 4.05, y: 0.02, z: -7.45, rotY: -0.42, scale: 0.72 },
    { model: 'msp_pine_tree', x: -6.5, y: 0.25, z: -7.3, rotY: 0.2, scale: 1.18, sway: true },
    { model: 'msp_glass_spire', x: -7.12, y: 0.25, z: -4.4, rotY: Math.PI * 0.5, scale: 1.04 },
    { model: 'msp_pine_tree', x: -6.78, y: 0.25, z: -1.05, rotY: 0.8, scale: 1.08, sway: true },
    { model: 'msp_pine_tree', x: 6.5, y: 0.25, z: -7.3, rotY: -0.4, scale: 1.18, sway: true },
    { model: 'msp_stone_arch', x: 6.85, y: 0.25, z: -4.3, rotY: -Math.PI * 0.5, scale: 1.08 },
    { model: 'msp_pine_tree', x: 6.6, y: 0.25, z: -1.4, rotY: 1.5, scale: 1.12, sway: true },
    { model: 'msp_glass_spire', x: 6.82, y: 0.25, z: 0.65, rotY: -Math.PI * 0.5, scale: 1.1 },
    { model: 'msp_pine_tree', x: -3.1, y: 4.95, z: -9.45, rotY: 0.3, scale: 0.92, sway: true },
    { model: 'msp_stone_arch', x: 0.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.92 },
    { model: 'msp_glass_spire', x: 3.1, y: 4.95, z: -9.45, rotY: 0, scale: 0.82 },
  ],
  baltimore: [
    { model: 'bwi_rowhouse', x: -4.05, y: 0.02, z: -7.45, rotY: 0.42, scale: 0.74 },
    { model: 'bwi_clock_tower', x: 4.05, y: 0.02, z: -7.45, rotY: -0.42, scale: 0.72 },
    { model: 'bwi_harbor_crane', x: -6.8, y: 0.25, z: -7.1, rotY: 0.4, scale: 1.08 },
    { model: 'bwi_rowhouse', x: -7.12, y: 0.25, z: -4.4, rotY: Math.PI * 0.5, scale: 1.06 },
    { model: 'bwi_clock_tower', x: -6.92, y: 0.25, z: -1.05, rotY: Math.PI * 0.5, scale: 1.02 },
    { model: 'bwi_clock_tower', x: 6.82, y: 0.25, z: -4.3, rotY: -Math.PI * 0.5, scale: 1.12 },
    { model: 'bwi_harbor_crane', x: 6.8, y: 0.25, z: -7.1, rotY: Math.PI - 0.4, scale: 1.08 },
    { model: 'bwi_rowhouse', x: 6.82, y: 0.25, z: -1.4, rotY: -Math.PI * 0.5, scale: 1.14 },
    { model: 'bwi_rowhouse', x: 6.82, y: 0.25, z: 0.75, rotY: -Math.PI * 0.5, scale: 1.12 },
    { model: 'bwi_rowhouse', x: -3.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.86 },
    { model: 'bwi_clock_tower', x: 0.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.84 },
    { model: 'bwi_harbor_crane', x: 3.0, y: 4.95, z: -9.45, rotY: -0.2, scale: 0.84 },
  ],
  miami: [
    { model: 'mia_artdeco_hotel', x: -4.05, y: 0.02, z: -7.45, rotY: 0.42, scale: 0.74 },
    { model: 'mia_mural_wall', x: 4.05, y: 0.02, z: -7.45, rotY: -0.42, scale: 0.78 },
    { model: 'mia_royal_palm', x: -6.5, y: 0.25, z: -7.3, rotY: 0.4, scale: 1.2, sway: true },
    { model: 'mia_artdeco_hotel', x: -7.12, y: 0.25, z: -4.4, rotY: Math.PI * 0.5, scale: 1.06 },
    { model: 'mia_royal_palm', x: -6.78, y: 0.25, z: -1.05, rotY: -0.5, scale: 1.08, sway: true },
    { model: 'mia_royal_palm', x: 6.5, y: 0.25, z: -7.3, rotY: -1.2, scale: 1.2, sway: true },
    { model: 'mia_mural_wall', x: 6.82, y: 0.25, z: -4.3, rotY: -Math.PI * 0.5, scale: 1.16 },
    { model: 'mia_royal_palm', x: 6.55, y: 0.25, z: -1.4, rotY: 1.9, scale: 1.14, sway: true },
    { model: 'mia_artdeco_hotel', x: 6.82, y: 0.25, z: 0.75, rotY: -Math.PI * 0.5, scale: 1.14 },
    { model: 'mia_royal_palm', x: -3.1, y: 4.95, z: -9.45, rotY: 0.2, scale: 0.92, sway: true },
    { model: 'mia_artdeco_hotel', x: 0.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.9 },
    { model: 'mia_royal_palm', x: 3.1, y: 4.95, z: -9.45, rotY: 2.1, scale: 0.92, sway: true },
  ],
  oakland: [
    { model: 'oak_tribune_tower', x: -4.05, y: 0.02, z: -7.45, rotY: 0.42, scale: 0.72 },
    { model: 'oak_lake_pergola', x: 4.05, y: 0.02, z: -7.45, rotY: -0.42, scale: 0.76 },
    { model: 'oak_port_crane', x: -6.85, y: 0.25, z: -7.1, rotY: 0.35, scale: 1.1 },
    { model: 'oak_tribune_tower', x: -7.12, y: 0.25, z: -4.4, rotY: Math.PI * 0.5, scale: 1.04 },
    { model: 'oak_lake_pergola', x: -6.88, y: 0.25, z: -1.05, rotY: Math.PI * 0.5, scale: 1.04 },
    { model: 'oak_port_crane', x: 6.85, y: 0.25, z: -7.1, rotY: Math.PI - 0.35, scale: 1.1 },
    { model: 'oak_lake_pergola', x: 6.82, y: 0.25, z: -4.3, rotY: -Math.PI * 0.5, scale: 1.12 },
    { model: 'oak_tribune_tower', x: 6.82, y: 0.25, z: -1.4, rotY: -Math.PI * 0.5, scale: 1.12 },
    { model: 'oak_lake_pergola', x: 6.82, y: 0.25, z: 0.75, rotY: -Math.PI * 0.5, scale: 1.1 },
    { model: 'oak_port_crane', x: -3.0, y: 4.95, z: -9.45, rotY: 0.15, scale: 0.85 },
    { model: 'oak_tribune_tower', x: 0.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.86 },
    { model: 'oak_lake_pergola', x: 3.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.88 },
  ],
  barcelona: [
    { model: 'bcn_basilica_spire', x: -4.05, y: 0.02, z: -7.45, rotY: 0.42, scale: 0.72 },
    { model: 'bcn_mosaic_arch', x: 4.05, y: 0.02, z: -7.45, rotY: -0.42, scale: 0.78 },
    { model: 'bcn_mosaic_arch', x: -6.75, y: 0.25, z: -7.1, rotY: Math.PI * 0.5, scale: 1.15 },
    { model: 'bcn_basilica_spire', x: -7.12, y: 0.25, z: -4.4, rotY: Math.PI * 0.5, scale: 1.04 },
    { model: 'bcn_eixample_block', x: -6.9, y: 0.25, z: -1.05, rotY: Math.PI * 0.5, scale: 1.04 },
    { model: 'bcn_eixample_block', x: 6.82, y: 0.25, z: -7.0, rotY: -Math.PI * 0.5, scale: 1.12 },
    { model: 'bcn_mosaic_arch', x: 6.78, y: 0.25, z: -4.3, rotY: -Math.PI * 0.5, scale: 1.14 },
    { model: 'bcn_basilica_spire', x: 6.82, y: 0.25, z: -1.4, rotY: -Math.PI * 0.5, scale: 1.12 },
    { model: 'bcn_eixample_block', x: 6.82, y: 0.25, z: 0.75, rotY: -Math.PI * 0.5, scale: 1.12 },
    { model: 'bcn_eixample_block', x: -3.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.84 },
    { model: 'bcn_basilica_spire', x: 0.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.86 },
    { model: 'bcn_mosaic_arch', x: 3.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.9 },
  ],
  medellin: [
    { model: 'mde_hillside_houses', x: -4.05, y: 0.02, z: -7.45, rotY: 0.42, scale: 0.76 },
    { model: 'mde_cable_car', x: 4.05, y: 0.02, z: -7.45, rotY: -0.42, scale: 0.74, sway: true },
    { model: 'mde_tropical_ceiba', x: -6.55, y: 0.25, z: -7.2, rotY: 0.4, scale: 1.15, sway: true },
    { model: 'mde_hillside_houses', x: -7.12, y: 0.25, z: -4.4, rotY: Math.PI * 0.5, scale: 1.08 },
    { model: 'mde_cable_car', x: -6.88, y: 0.25, z: -1.05, rotY: Math.PI * 0.5, scale: 1.06, sway: true },
    { model: 'mde_cable_car', x: 6.78, y: 0.25, z: -7.0, rotY: -Math.PI * 0.5, scale: 1.14, sway: true },
    { model: 'mde_tropical_ceiba', x: 6.58, y: 0.25, z: -4.3, rotY: -0.9, scale: 1.15, sway: true },
    { model: 'mde_hillside_houses', x: 6.82, y: 0.25, z: -1.4, rotY: -Math.PI * 0.5, scale: 1.18 },
    { model: 'mde_hillside_houses', x: 6.82, y: 0.25, z: 0.75, rotY: -Math.PI * 0.5, scale: 1.14 },
    { model: 'mde_hillside_houses', x: -3.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.88 },
    { model: 'mde_cable_car', x: 0.0, y: 4.95, z: -9.45, rotY: 0, scale: 0.9, sway: true },
    { model: 'mde_tropical_ceiba', x: 3.0, y: 4.95, z: -9.45, rotY: 0.6, scale: 0.92, sway: true },
  ],
};

interface SkylineBuilding {
  mat: THREE.MeshStandardMaterial;
  phase: number;
  baseEmissive: number;
}

export class CityDioramaManager {
  private root: THREE.Group;
  private sharedGroup: THREE.Group;
  private cityGroups: Map<string, THREE.Group> = new Map();
  private swayNodes: Array<{ node: THREE.Object3D; phase: number; baseRotZ: number }> = [];
  private curbTrimMats: THREE.MeshStandardMaterial[] = [];
  private skylineBuildings: SkylineBuilding[] = [];
  private skylineHorizonMat!: THREE.MeshBasicMaterial;
  private loader = new GLTFLoader();
  private modelCache: Map<string, Promise<THREE.Group>> = new Map();

  // Evolving 3D Brick/Concrete Graffiti Portal Wall
  private graffitiCanvas!: HTMLCanvasElement;
  private graffitiCtx!: CanvasRenderingContext2D;
  private graffitiTex!: THREE.CanvasTexture;
  private graffitiMuralMat!: THREE.MeshStandardMaterial;
  private graffitiPortalRingOuter!: THREE.Mesh;
  private graffitiPortalRingInner!: THREE.Mesh;
  private graffitiPulse = 0;

  // Creator's 2D artwork library for building murals & brick portal wall (replaces text cards with real art!)
  private muralArtImages: Map<string, HTMLImageElement> = new Map();
  private lastCityConfig: CityConfig;

  // Multi-wall Evolving Mural Gallery (unlocked by completing City Challenges & Writer Tag Shots)
  private muralGalleryGroup!: THREE.Group;
  private muralSlots: Array<{
    group: THREE.Group;
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    tex: THREE.CanvasTexture;
    mat: THREE.MeshStandardMaterial;
    unlocked: boolean;
    pulse: number;
    city: CityConfig | null;
    artIdx: number;
  }> = [];
  private muralsVisible = true;
  private wizardModeActive = false;

  // Foreground Hero Streetlamp Glow & Junction LED
  private heroLampLight!: THREE.PointLight;
  private heroLampConeMat!: THREE.MeshBasicMaterial;
  private heroJunctionLedMat!: THREE.MeshStandardMaterial;

  // First Responder Vehicle Emergency Strobe Lightbar
  private responderRedMat!: THREE.MeshStandardMaterial;
  private responderBlueMat!: THREE.MeshStandardMaterial;
  private responderAmberMat!: THREE.MeshStandardMaterial;

  // Animated realistic 3D street artists in crimson hoodies (left mural painter + right street hangout)
  private streetArtists: Array<{
    role: 'painter' | 'hangout';
    anchor: THREE.Group;
    mixer: THREE.AnimationMixer | null;
    action: THREE.AnimationAction | null;
    markerNode: THREE.Object3D | null;
  }> = [];
  private paintPuffs: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    vel: THREE.Vector3;
    age: number;
    life: number;
  }> = [];
  private paintPuffSpawnAccum = 0;
  private paintPuffColor = new THREE.Color(0xffb830);
  private taggerExciteTimer = 0;
  private readonly tmpWorld = new THREE.Vector3();
  private readonly tmpLocal = new THREE.Vector3();

  private activeCityId: string;
  private popProgress = 1;
  private elapsed = 0;

  constructor(tableGroup: THREE.Group, initialCity: CityConfig, brickTex?: THREE.Texture) {
    this.activeCityId = initialCity.id;
    this.lastCityConfig = initialCity;
    this.root = new THREE.Group();
    this.root.name = 'city_diorama_root';
    tableGroup.add(this.root);

    this.sharedGroup = new THREE.Group();
    this.sharedGroup.name = 'city_shared_props';
    this.root.add(this.sharedGroup);

    this.preloadMuralArtwork();
    this.buildUrbanSidewalkShelves(initialCity);
    this.buildLayeredCityscapeRing(initialCity);
    this.buildForegroundLightpostFX();
    this.buildEvolvingGraffitiPortalWall(initialCity, brickTex);
    this.buildEvolvingMuralGallery(brickTex);
    this.buildFirstResponderVehicle();
    this.buildAnimatedGraffitiTaggers(initialCity);
    this.loadSharedProps();
    this.ensureCitySetLoaded(this.activeCityId);
  }

  private preloadMuralArtwork(): void {
    const paths = [
      'assets/backgrounds/playfield_mural.jpg',
      'assets/backgrounds/backbox_art.jpg',
      'assets/sprites/crimson_emblem.jpg',
      'assets/sprites/rally_zara.jpg',
      'assets/sprites/rally_nadia.jpg',
      'assets/sprites/rally_imani.jpg',
      'assets/sprites/rally_soraia.jpg',
      'assets/sprites/rally_tasha.jpg',
      'assets/backgrounds/city_oakland.jpg',
      'assets/backgrounds/city_los_angeles.jpg',
      'assets/backgrounds/city_atlanta.jpg',
      'assets/backgrounds/city_minneapolis.jpg',
      'assets/backgrounds/city_baltimore.jpg',
      'assets/backgrounds/city_miami.jpg',
      'assets/backgrounds/city_barcelona.jpg',
      'assets/backgrounds/city_medellin.jpg',
    ];
    for (const path of paths) {
      const img = new Image();
      img.onload = () => {
        this.muralArtImages.set(path, img);
        // Refresh brick portal wall and any unlocked mural gallery slots once art finishes loading
        if (this.graffitiCtx && this.lastCityConfig) {
          this.drawCityGraffitiWall(this.lastCityConfig);
        }
        for (const slot of this.muralSlots) {
          if (slot.unlocked && slot.city) {
            this.renderMuralSlotArt(slot, slot.city, slot.artIdx);
          }
        }
      };
      img.src = path;
    }
  }

  private drawImageCover(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    if (iw <= 0 || ih <= 0) return;
    const scale = Math.max(dw / iw, dh / ih);
    const sw = dw / scale;
    const sh = dh / scale;
    const sx = (iw - sw) * 0.5;
    const sy = (ih - sh) * 0.5;
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  private buildUrbanSidewalkShelves(city: CityConfig): void {
    // Sleek, narrow floating sidewalk trim ledges tucked right beside the cabinet
    // (No giant grey/brown ground slab or front asphalt apron blocking the 2D city art!)
    const ledgeMat = new THREE.MeshStandardMaterial({
      color: 0x332a28,
      roughness: 0.78,
      metalness: 0.14,
    });
    const curbGlowPrimary = new THREE.MeshStandardMaterial({
      color: city.primaryColor,
      emissive: city.primaryColor,
      emissiveIntensity: 0.52,
      roughness: 0.35,
    });
    const curbGlowSecondary = new THREE.MeshStandardMaterial({
      color: city.secondaryColor,
      emissive: city.secondaryColor,
      emissiveIntensity: 0.52,
      roughness: 0.35,
    });
    this.curbTrimMats.push(curbGlowPrimary, curbGlowSecondary);

    const shelfW = 1.75;
    const shelfL = 16.4;
    const shelfH = 0.28;

    for (const side of [-1, 1]) {
      const cx = side * (5.55 + shelfW * 0.5 - 0.04);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(shelfW, shelfH, shelfL), ledgeMat);
      plinth.position.set(cx, 0.11, -0.45);
      plinth.receiveShadow = true;
      this.root.add(plinth);

      // Subtle glowing city-colored curb accent line along inner edge
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.06, shelfL - 0.2),
        side < 0 ? curbGlowPrimary : curbGlowSecondary,
      );
      curb.position.set(side * 5.62, 0.27, -0.45);
      this.root.add(curb);
    }

    // Compact dark curb bay specifically beneath the parked First Responder Vehicle (right side)
    const vanPad = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 3.6), ledgeMat);
    vanPad.position.set(7.55, 0.17, 4.65);
    vanPad.receiveShadow = true;
    this.root.add(vanPad);
  }

  private makeStylizedFacadeTexture(
    style: 'terracotta' | 'deco' | 'loft',
    primaryHex: string,
    secondaryHex: string,
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    // Distinct architectural wall palettes (never flat dark grey rectangles!)
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (style === 'terracotta') {
      grad.addColorStop(0, '#6a382c');
      grad.addColorStop(0.6, '#522923');
      grad.addColorStop(1, '#341a18');
    } else if (style === 'deco') {
      grad.addColorStop(0, '#5d4a3f');
      grad.addColorStop(0.55, '#43352f');
      grad.addColorStop(1, '#281f1d');
    } else {
      grad.addColorStop(0, '#2a3d4c');
      grad.addColorStop(0.55, '#1f2d3a');
      grad.addColorStop(1, '#16202a');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Architectural cornice bands / vertical pilasters
    ctx.fillStyle = style === 'deco' ? 'rgba(244, 201, 93, 0.18)' : 'rgba(255, 224, 185, 0.1)';
    for (let y = 24; y < 500; y += 54) {
      ctx.fillRect(0, y, 256, 5);
    }
    if (style === 'deco') {
      ctx.fillStyle = 'rgba(255, 225, 175, 0.12)';
      ctx.fillRect(10, 0, 12, 512);
      ctx.fillRect(234, 0, 12, 512);
    }

    const cols = style === 'loft' ? 4 : 3;
    const rows = style === 'loft' ? 10 : 9;
    const padX = 24;
    const padY = 22;
    const cellW = (256 - padX * 2) / cols;
    const cellH = (512 - padY * 2) / rows;

    let h = (style === 'terracotta' ? 17 : style === 'deco' ? 43 : 71) * 9301 + 49297;
    const rand = () => {
      h = (h * 9301 + 49297) % 233280;
      return h / 233280;
    };

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const v = rand();
        const wx = padX + col * cellW + 7;
        const wy = padY + r * cellH + 8;
        const ww = cellW - 14;
        const wh = cellH - 16;

        if (v > 0.34) {
          const tintRoll = rand();
          ctx.fillStyle =
            tintRoll > 0.82
              ? secondaryHex
              : tintRoll > 0.68
                ? primaryHex
                : tintRoll > 0.35
                  ? '#ffe0a3'
                  : '#fff0cc';

          if (style === 'terracotta') {
            // Arched rowhouse windows
            ctx.beginPath();
            ctx.arc(wx + ww * 0.5, wy + ww * 0.4, ww * 0.5, Math.PI, 0);
            ctx.lineTo(wx + ww, wy + wh);
            ctx.lineTo(wx, wy + wh);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillRect(wx, wy, ww, wh);
          }

          // Window frame / sill accent
          ctx.fillStyle = 'rgba(24, 14, 14, 0.4)';
          ctx.fillRect(wx - 2, wy + wh - 3, ww + 4, 4);
        } else {
          ctx.fillStyle = 'rgba(18, 18, 28, 0.55)';
          ctx.fillRect(wx, wy, ww, wh);
        }
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  private buildLayeredCityscapeRing(city: CityConfig): void {
    // Open, airy cityscape framing the outer left, right, and far corners so the unique
    // 2D city art & atmospheric sky shine prominently in Wide City View!

    // 1. Subtle warm atmospheric horizon accent behind backbox
    this.skylineHorizonMat = new THREE.MeshBasicMaterial({
      color: city.secondaryColor,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const horizonGlow = new THREE.Mesh(new THREE.PlaneGeometry(36, 6.5), this.skylineHorizonMat);
    horizonGlow.position.set(0, 3.2, -16.5);
    this.root.add(horizonGlow);

    // 2. Shared lightweight architectural materials (only 3 procedural textures + flat trim mats)
    const texTerra = this.makeStylizedFacadeTexture('terracotta', city.primaryHex, city.secondaryHex);
    const texDeco = this.makeStylizedFacadeTexture('deco', city.primaryHex, city.secondaryHex);
    const texLoft = this.makeStylizedFacadeTexture('loft', city.primaryHex, city.secondaryHex);

    const makeFacadeMat = (tex: THREE.CanvasTexture, baseEmissive: number, phase: number) => {
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffd796),
        emissiveIntensity: baseEmissive,
        roughness: 0.62,
        metalness: 0.12,
      });
      this.skylineBuildings.push({ mat, phase, baseEmissive });
      return mat;
    };

    const matTerra = makeFacadeMat(texTerra, 0.58, 0.4);
    const matDeco = makeFacadeMat(texDeco, 0.62, 1.7);
    const matLoft = makeFacadeMat(texLoft, 0.66, 3.1);

    const roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x382825, roughness: 0.72, metalness: 0.18 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0x4b8f82, roughness: 0.48, metalness: 0.45 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a5136, roughness: 0.85, metalness: 0.05 });
    const awningMatA = new THREE.MeshStandardMaterial({
      color: city.primaryColor,
      emissive: city.primaryColor,
      emissiveIntensity: 0.28,
      roughness: 0.6,
    });
    const awningMatB = new THREE.MeshStandardMaterial({
      color: city.secondaryColor,
      emissive: city.secondaryColor,
      emissiveIntensity: 0.32,
      roughness: 0.6,
    });
    this.curbTrimMats.push(awningMatA, awningMatB);

    // Shared unit geometries to keep geometry memory & draw calls minimal
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const pitchedRoofGeo = new THREE.ConeGeometry(0.76, 1, 4);
    const waterTankGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.65, 10);
    const waterConeGeo = new THREE.ConeGeometry(0.38, 0.32, 10);
    const spireGeo = new THREE.CylinderGeometry(0.03, 0.08, 1.4, 6);

    const addSteppedTower = (x: number, z: number, w: number, h: number, d: number, rotY: number) => {
      const g = new THREE.Group();
      g.position.set(x, -0.3, z);
      g.rotation.y = rotY;
      const base = new THREE.Mesh(unitBox, matDeco);
      base.scale.set(w, h * 0.62, d);
      base.position.y = h * 0.31;
      const mid = new THREE.Mesh(unitBox, matDeco);
      mid.scale.set(w * 0.72, h * 0.26, d * 0.72);
      mid.position.y = h * 0.62 + h * 0.13;
      const crown = new THREE.Mesh(unitBox, copperMat);
      crown.scale.set(w * 0.44, h * 0.12, d * 0.44);
      crown.position.y = h * 0.88 + h * 0.06;
      const spire = new THREE.Mesh(spireGeo, awningMatB);
      spire.position.y = h + 0.55;
      g.add(base, mid, crown, spire);
      this.root.add(g);
    };

    const addPitchedRowhouse = (x: number, z: number, w: number, h: number, d: number, rotY: number) => {
      const g = new THREE.Group();
      g.position.set(x, -0.3, z);
      g.rotation.y = rotY;
      const body = new THREE.Mesh(unitBox, matTerra);
      body.scale.set(w, h, d);
      body.position.y = h * 0.5;
      const roof = new THREE.Mesh(pitchedRoofGeo, roofDarkMat);
      roof.scale.set(w * 1.04, h * 0.38, d * 1.04);
      roof.rotation.y = Math.PI * 0.25;
      roof.position.y = h + h * 0.19;
      // Storefront awning facing inward
      const awning = new THREE.Mesh(unitBox, awningMatA);
      awning.scale.set(w * 0.86, 0.16, 0.55);
      awning.position.set(0, 1.05, d * 0.5 + 0.22);
      awning.rotation.x = 0.28;
      g.add(body, roof, awning);
      this.root.add(g);
    };

    const addWaterTowerTenement = (x: number, z: number, w: number, h: number, d: number, rotY: number) => {
      const g = new THREE.Group();
      g.position.set(x, -0.3, z);
      g.rotation.y = rotY;
      const body = new THREE.Mesh(unitBox, matTerra);
      body.scale.set(w, h, d);
      body.position.y = h * 0.5;
      const cornice = new THREE.Mesh(unitBox, roofDarkMat);
      cornice.scale.set(w * 1.08, 0.2, d * 1.08);
      cornice.position.y = h + 0.08;
      // Rooftop wooden water tower silhouette
      const stilt = new THREE.Mesh(unitBox, roofDarkMat);
      stilt.scale.set(0.35, 0.5, 0.35);
      stilt.position.set(w * 0.18, h + 0.35, 0);
      const tank = new THREE.Mesh(waterTankGeo, woodMat);
      tank.position.set(w * 0.18, h + 0.88, 0);
      const cap = new THREE.Mesh(waterConeGeo, copperMat);
      cap.position.set(w * 0.18, h + 1.36, 0);
      g.add(body, cornice, stilt, tank, cap);
      this.root.add(g);
    };

    const addModernLoft = (x: number, z: number, w: number, h: number, d: number, rotY: number) => {
      const g = new THREE.Group();
      g.position.set(x, -0.3, z);
      g.rotation.y = rotY;
      const body = new THREE.Mesh(unitBox, matLoft);
      body.scale.set(w, h, d);
      body.position.y = h * 0.5;
      // Neon rooftop trim band & balcony ledge
      const neonBand = new THREE.Mesh(unitBox, awningMatB);
      neonBand.scale.set(w * 1.03, 0.14, d * 1.03);
      neonBand.position.y = h - 0.12;
      const balcony = new THREE.Mesh(unitBox, roofDarkMat);
      balcony.scale.set(w * 0.78, 0.14, 0.45);
      balcony.position.set(0, h * 0.58, d * 0.5 + 0.18);
      g.add(body, neonBand, balcony);
      this.root.add(g);
    };

    // Curated, airy outer-ring placements with wide sightline gaps so the 2D city art shines!
    // Left flank cluster (spaced out cleanly)
    addSteppedTower(-12.8, -10.8, 2.3, 6.4, 2.2, 0.28);
    addWaterTowerTenement(-12.2, -3.4, 2.1, 4.2, 2.0, 0.45);
    addPitchedRowhouse(-11.8, 3.8, 2.0, 3.2, 1.9, 0.62);

    // Right flank cluster (varied heights & silhouettes, never mirroring left)
    addModernLoft(12.6, -10.2, 2.2, 5.4, 2.1, -0.32);
    addPitchedRowhouse(12.0, -2.6, 2.1, 3.5, 1.9, -0.48);
    addWaterTowerTenement(12.4, 4.4, 2.0, 4.5, 1.9, -0.55);

    // Far back-flank skyline bookends (leaving center-back wide open for the 2D city art!)
    addSteppedTower(-8.2, -15.4, 2.4, 7.2, 2.2, 0.15);
    addModernLoft(8.4, -15.2, 2.5, 6.6, 2.1, -0.18);
  }

  private buildForegroundLightpostFX(): void {
    // Warm streetlamp light cone & amber pool right beneath the hero foreground lightpost at (-6.05, 0.25, 6.75)
    // Luminaire head sits around (-5.05, 3.62, 6.38) after rotY=0.38, scale=1.08
    const lampX = -5.08;
    const lampY = 3.58;
    const lampZ = 6.36;

    this.heroLampLight = new THREE.PointLight(0xffcb78, 5.2, 10.5, 1.7);
    this.heroLampLight.position.set(lampX, lampY - 0.12, lampZ);
    this.root.add(this.heroLampLight);

    // Subtle soft alpha-feathered volumetric dusk streetlamp glow (no hard bottom edge)
    const coneCanvas = document.createElement('canvas');
    coneCanvas.width = 64;
    coneCanvas.height = 256;
    const cctx = coneCanvas.getContext('2d')!;
    const cg = cctx.createLinearGradient(0, 0, 0, 256);
    cg.addColorStop(0, 'rgba(255, 224, 152, 0.42)');
    cg.addColorStop(0.35, 'rgba(255, 206, 122, 0.18)');
    cg.addColorStop(0.75, 'rgba(255, 190, 100, 0.05)');
    cg.addColorStop(1, 'rgba(255, 180, 90, 0.0)');
    cctx.fillStyle = cg;
    cctx.fillRect(0, 0, 64, 256);
    const coneTex = new THREE.CanvasTexture(coneCanvas);
    coneTex.colorSpace = THREE.SRGBColorSpace;

    this.heroLampConeMat = new THREE.MeshBasicMaterial({
      map: coneTex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.42, 3.25, 20, 1, true), this.heroLampConeMat);
    cone.position.set(lampX, lampY - 1.62, lampZ);
    this.root.add(cone);

    // Pulsing street-tech status LED on the foreground lightpost's junction box
    this.heroJunctionLedMat = new THREE.MeshStandardMaterial({
      color: 0x38e2d8,
      emissive: 0x38e2d8,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), this.heroJunctionLedMat);
    led.position.set(-6.08, 1.56, 6.95);
    this.root.add(led);
  }

  private buildEvolvingGraffitiPortalWall(city: CityConfig, brickTex?: THREE.Texture): void {
    // Prominent 3D Brick & Concrete Graffiti Portal Wall mounted flush along the outer left edge of the cabinet
    const wallGroup = new THREE.Group();
    wallGroup.name = 'evolving_graffiti_portal_wall';
    // Flush outside left cabinet neon rail (x = -5.66) and raised on concrete plinth so full mural is unobstructed
    wallGroup.position.set(-6.02, 0.92, 1.25);
    wallGroup.rotation.y = Math.PI * 0.5;

    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x5d5652,
      roughness: 0.85,
      metalness: 0.08,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      map: brickTex ?? null,
      color: 0x9c6e5d,
      roughness: 0.82,
      metalness: 0.06,
    });

    // Concrete foundation plinth extending cleanly down to the sidewalk shelf (world y = 0.25)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.89, 0.5), concreteMat);
    plinth.position.set(0, -0.225, 0);
    plinth.receiveShadow = true;
    wallGroup.add(plinth);

    // Main weathered brick masonry wall body
    const wallBody = new THREE.Mesh(new THREE.BoxGeometry(2.68, 2.02, 0.34), brickMat);
    wallBody.position.set(0, 1.22, 0);
    wallBody.receiveShadow = true;
    wallGroup.add(wallBody);

    // Concrete top coping cap & flanking pilasters
    const coping = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.14, 0.44), concreteMat);
    coping.position.set(0, 2.29, 0);
    wallGroup.add(coping);

    for (const sx of [-1.36, 1.36]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.15, 0.44), concreteMat);
      pilaster.position.set(sx, 1.18, 0);
      wallGroup.add(pilaster);
    }

    // Dynamic evolving Graffiti Portal Mural CanvasTexture (updates per city!)
    this.graffitiCanvas = document.createElement('canvas');
    this.graffitiCanvas.width = 512;
    this.graffitiCanvas.height = 384;
    this.graffitiCtx = this.graffitiCanvas.getContext('2d')!;
    this.graffitiTex = new THREE.CanvasTexture(this.graffitiCanvas);
    this.graffitiTex.colorSpace = THREE.SRGBColorSpace;

    this.graffitiMuralMat = new THREE.MeshStandardMaterial({
      map: this.graffitiTex,
      emissiveMap: this.graffitiTex,
      emissive: new THREE.Color(0xfff2de),
      emissiveIntensity: 0.36,
      roughness: 0.54,
      metalness: 0.06,
    });
    const muralPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 1.84), this.graffitiMuralMat);
    muralPlane.position.set(0, 1.22, 0.178);
    wallGroup.add(muralPlane);

    // Animated glowing 3D Graffiti Portal Rings mounted flush on the mural face
    const outerRingMat = new THREE.MeshStandardMaterial({
      color: city.secondaryColor,
      emissive: city.secondaryColor,
      emissiveIntensity: 0.65,
      roughness: 0.28,
    });
    this.graffitiPortalRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.042, 10, 32), outerRingMat);
    this.graffitiPortalRingOuter.position.set(0, 1.22, 0.21);
    wallGroup.add(this.graffitiPortalRingOuter);

    const innerRingMat = new THREE.MeshStandardMaterial({
      color: city.primaryColor,
      emissive: city.primaryColor,
      emissiveIntensity: 0.62,
      roughness: 0.28,
    });
    this.graffitiPortalRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.032, 10, 28), innerRingMat);
    this.graffitiPortalRingInner.position.set(0, 1.22, 0.23);
    wallGroup.add(this.graffitiPortalRingInner);

    // Warm overhead graffiti gallery light bar
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0x222020, roughness: 0.45, metalness: 0.75 });
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.24), hoodMat);
    lightBar.position.set(0, 2.34, 0.24);
    wallGroup.add(lightBar);

    this.drawCityGraffitiWall(city);
    this.root.add(wallGroup);
  }

  private drawCityGraffitiWall(city: CityConfig): void {
    const ctx = this.graffitiCtx;
    const w = this.graffitiCanvas.width;
    const h = this.graffitiCanvas.height;

    // 1. Weathered brick backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#2a1b18');
    bgGrad.addColorStop(0.5, '#3b2420');
    bgGrad.addColorStop(1, '#1d1416');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Creator's city-specific artwork full-bleed across the brick portal wall!
    const cityArt = this.muralArtImages.get(`assets/backgrounds/${city.backdropKey}.jpg`);
    const heroArt = this.muralArtImages.get('assets/backgrounds/playfield_mural.jpg');
    const emblemArt = this.muralArtImages.get('assets/sprites/crimson_emblem.jpg');

    if (cityArt && cityArt.complete && cityArt.naturalWidth > 0) {
      this.drawImageCover(ctx, cityArt, 10, 10, w - 20, h - 20);
    } else if (heroArt && heroArt.complete && heroArt.naturalWidth > 0) {
      this.drawImageCover(ctx, heroArt, 10, 10, w - 20, h - 20);
    }

    // Subtle painterly brick-mortar grain overlay so the artwork feels painted directly onto brick
    ctx.save();
    ctx.strokeStyle = 'rgba(18, 10, 9, 0.22)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 16; row++) {
      const y = row * 24;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Circular stained-glass portal medallion featuring the creator's crimson emblem artwork
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.clip();
    if (emblemArt && emblemArt.complete && emblemArt.naturalWidth > 0) {
      this.drawImageCover(ctx, emblemArt, -108, -108, 216, 216);
    } else {
      const portalG = ctx.createRadialGradient(0, 0, 12, 0, 0, 110);
      portalG.addColorStop(0, '#fff4d6');
      portalG.addColorStop(0.45, city.accentHex);
      portalG.addColorStop(1, city.primaryHex);
      ctx.fillStyle = portalG;
      ctx.fillRect(-110, -110, 220, 220);
    }
    ctx.restore();

    // Stained-glass rim ring around medallion
    ctx.save();
    ctx.strokeStyle = city.accentHex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 108, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#140b0a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 113, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 4. Clean painted border frame (no big text words!)
    ctx.strokeStyle = city.primaryHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = city.accentHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    this.graffitiTex.needsUpdate = true;
  }

  private buildFirstResponderVehicle(): void {
    // Park the detailed First Responder Emergency Van on the right-side outer asphalt street lane
    // Completely outside the cabinet & shooter lane (x = 7.55, z = 4.55) so it never touches ball physics!
    const vehicleAnchor = new THREE.Group();
    vehicleAnchor.name = 'first_responder_vehicle_group';
    vehicleAnchor.position.set(7.52, 0.28, 4.65);
    vehicleAnchor.rotation.y = Math.PI + 0.06;
    this.root.add(vehicleAnchor);

    // Load Blender GLB model into anchor
    void this.getModel('first_responder_van')
      .then((template) => {
        const clone = template.clone(true);
        clone.scale.setScalar(1.22);
        vehicleAnchor.add(clone);
      })
      .catch((err) => {
        console.warn('[CityDiorama] Failed to load first_responder_van:', err);
      });

    // Animated roof emergency strobe lightbar mounted cleanly atop the van cab (y ≈ 1.32 after 1.22x scale)
    // Starts OFF during normal play; only illuminates and flashes during timed Red Alert emergency modes!
    this.responderRedMat = new THREE.MeshStandardMaterial({
      color: 0x4a1618,
      emissive: 0xff1a1a,
      emissiveIntensity: 0,
      roughness: 0.25,
    });
    this.responderBlueMat = new THREE.MeshStandardMaterial({
      color: 0x162f4a,
      emissive: 0x1e90ff,
      emissiveIntensity: 0,
      roughness: 0.25,
    });
    this.responderAmberMat = new THREE.MeshStandardMaterial({
      color: 0x4a3614,
      emissive: 0xffa61a,
      emissiveIntensity: 0,
      roughness: 0.25,
    });

    const podGeo = new THREE.BoxGeometry(0.26, 0.11, 0.16);
    const leftPod = new THREE.Mesh(podGeo, this.responderRedMat);
    leftPod.position.set(-0.28, 1.34, 0.68);
    const midPod = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.14), this.responderAmberMat);
    midPod.position.set(0, 1.34, 0.68);
    const rightPod = new THREE.Mesh(podGeo, this.responderBlueMat);
    rightPod.position.set(0.28, 1.34, 0.68);

    // Rear roof warning pods
    const rearRed = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.12), this.responderRedMat);
    rearRed.position.set(-0.26, 1.44, -1.17);
    const rearBlue = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.12), this.responderBlueMat);
    rearBlue.position.set(0.26, 1.44, -1.17);

    vehicleAnchor.add(leftPod, midPod, rightPod, rearRed, rearBlue);
  }

  private buildAnimatedGraffitiTaggers(city: CityConfig): void {
    this.paintPuffColor.setHex(city.accentColor);

    const specs: Array<{
      role: 'painter' | 'hangout';
      url: string;
      x: number;
      y: number;
      z: number;
      rotY: number;
      scale: number;
      markerName: string;
    }> = [
      {
        // Left sidewalk: actively spray-painting the Graffiti Portal Wall
        role: 'painter',
        url: 'assets/models/street_artist_painter.glb',
        x: -6.22,
        y: 0.25,
        z: 2.86,
        rotY: 2.38,
        scale: 1.04,
        markerName: 'SprayNozzleTip',
      },
      {
        // Right sidewalk: hanging out casually by the transit stop, checking the Signal App & keeping lookout
        role: 'hangout',
        url: 'assets/models/street_artist_hangout.glb',
        x: 6.12,
        y: 0.25,
        z: 3.55,
        rotY: -0.52,
        scale: 1.04,
        markerName: 'PhoneScreenGlow',
      },
    ];

    // Pre-allocate lightweight soft aerosol paint-puff particle pool for the spray-painter
    const puffGeo = new THREE.SphereGeometry(0.065, 8, 6);
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: city.accentColor,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(puffGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.paintPuffs.push({
        mesh,
        mat,
        vel: new THREE.Vector3(),
        age: 1,
        life: 0.65,
      });
    }

    for (const sp of specs) {
      const anchor = new THREE.Group();
      anchor.name = `street_artist_${sp.role}`;
      anchor.position.set(sp.x, sp.y, sp.z);
      anchor.rotation.y = sp.rotY;
      this.root.add(anchor);

      const entry: {
        role: 'painter' | 'hangout';
        anchor: THREE.Group;
        mixer: THREE.AnimationMixer | null;
        action: THREE.AnimationAction | null;
        markerNode: THREE.Object3D | null;
      } = {
        role: sp.role,
        anchor,
        mixer: null,
        action: null,
        markerNode: null,
      };
      this.streetArtists.push(entry);

      void this.loader
        .loadAsync(sp.url)
        .then((gltf) => {
          const model = gltf.scene;
          model.scale.setScalar(sp.scale);
          model.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.receiveShadow = true;
              // Prevent skinned meshes from frustum-culling prematurely during animation
              if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
                child.frustumCulled = false;
              }
            }
          });
          anchor.add(model);

          const marker = model.getObjectByName(sp.markerName) ?? null;
          entry.markerNode = marker;

          if (gltf.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(model);
            const action = mixer.clipAction(gltf.animations[0]);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.play();
            // Offset hangout animation phase slightly for organic variety
            if (sp.role === 'hangout') {
              mixer.update(0.8);
            }
            entry.mixer = mixer;
            entry.action = action;
          }
        })
        .catch((err) => {
          console.warn(`[CityDiorama] Failed to load ${sp.url}:`, err);
        });
    }
  }

  public exciteTaggers(duration = 2.4): void {
    this.taggerExciteTimer = Math.max(this.taggerExciteTimer, duration);
  }

  private getModel(modelName: string): Promise<THREE.Group> {
    let cached = this.modelCache.get(modelName);
    if (!cached) {
      const url = `assets/models/${modelName}.glb`;
      cached = this.loader.loadAsync(url).then((gltf) => {
        const scene = gltf.scene;
        scene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.receiveShadow = true;
          }
        });
        return scene;
      });
      this.modelCache.set(modelName, cached);
    }
    return cached;
  }

  private async placeProp(parent: THREE.Group, spec: PropPlacement, index: number): Promise<void> {
    try {
      const template = await this.getModel(spec.model);
      const clone = template.clone(true);
      clone.position.set(spec.x, spec.y, spec.z);
      if (spec.rotY) {
        clone.rotation.y = spec.rotY;
      }
      const s = spec.scale ?? 1.0;
      clone.scale.setScalar(s);
      parent.add(clone);

      if (spec.sway) {
        this.swayNodes.push({
          node: clone,
          phase: index * 1.17 + spec.x * 0.5,
          baseRotZ: clone.rotation.z,
        });
      }
    } catch (err) {
      console.warn(`[CityDiorama] Failed to load model ${spec.model}:`, err);
    }
  }

  private loadSharedProps(): void {
    SHARED_PROPS.forEach((spec, idx) => {
      void this.placeProp(this.sharedGroup, spec, idx);
    });
  }

  private ensureCitySetLoaded(cityId: string): void {
    if (this.cityGroups.has(cityId)) return;
    const placements = CITY_PLACEMENTS[cityId];
    if (!placements) return;
    const grp = new THREE.Group();
    grp.name = `city_diorama_${cityId}`;
    grp.visible = cityId === this.activeCityId;
    this.root.add(grp);
    this.cityGroups.set(cityId, grp);

    placements.forEach((spec, idx) => {
      void this.placeProp(grp, spec, idx);
    });
  }

  public setCity(city: CityConfig, animate = true): void {
    const changed = this.activeCityId !== city.id;
    this.activeCityId = city.id;
    this.lastCityConfig = city;
    this.ensureCitySetLoaded(city.id);

    for (const [id, grp] of this.cityGroups.entries()) {
      const isCurrent = id === city.id;
      grp.visible = isCurrent;
      if (isCurrent) {
        if (animate && changed) {
          this.popProgress = 0;
          grp.scale.set(1, 0.08, 1);
        } else {
          this.popProgress = 1;
          grp.scale.set(1, 1, 1);
        }
      }
    }

    this.curbTrimMats.forEach((mat, idx) => {
      const hex = idx % 2 === 0 ? city.primaryColor : city.secondaryColor;
      mat.color.setHex(hex);
      mat.emissive.setHex(hex);
    });

    // Update distant cityscape atmospheric glow & window tints
    if (this.skylineHorizonMat) {
      this.skylineHorizonMat.color.setHex(city.secondaryColor);
    }
    this.skylineBuildings.forEach((b, idx) => {
      b.mat.emissive.setHex(idx % 3 === 0 ? city.secondaryColor : idx % 3 === 1 ? 0xffd596 : city.accentColor);
    });

    // Evolve the 3D Brick/Concrete Graffiti Portal Wall artwork & ring colors for this city
    this.drawCityGraffitiWall(city);
    if (this.graffitiPortalRingOuter) {
      const m = this.graffitiPortalRingOuter.material as THREE.MeshStandardMaterial;
      m.color.setHex(city.secondaryColor);
      m.emissive.setHex(city.secondaryColor);
    }
    if (this.graffitiPortalRingInner) {
      const m = this.graffitiPortalRingInner.material as THREE.MeshStandardMaterial;
      m.color.setHex(city.primaryColor);
      m.emissive.setHex(city.primaryColor);
    }
    this.paintPuffColor.setHex(city.accentColor);
    if (changed) {
      this.graffitiPulse = 1.0;
      this.taggerExciteTimer = 2.0;
    }
  }

  private buildEvolvingMuralGallery(brickTex?: THREE.Texture): void {
    this.muralGalleryGroup = new THREE.Group();
    this.muralGalleryGroup.name = 'evolving_mural_gallery';
    this.root.add(this.muralGalleryGroup);

    const frameMat = new THREE.MeshStandardMaterial({
      map: brickTex ?? null,
      color: 0x6f554c,
      roughness: 0.84,
      metalness: 0.08,
    });

    // 6 prominent surrounding city-wall mural slots (left & right avenue facades + rear skyline billboards)
    const slotPlacements = [
      { x: -10.0, y: 2.35, z: 2.2, rotY: Math.PI * 0.5, w: 3.1, h: 1.9 },
      { x: 10.0, y: 2.35, z: -1.4, rotY: -Math.PI * 0.5, w: 3.1, h: 1.9 },
      { x: -10.0, y: 2.6, z: -5.4, rotY: Math.PI * 0.5, w: 3.1, h: 1.9 },
      { x: 10.0, y: 2.55, z: -5.4, rotY: -Math.PI * 0.5, w: 3.1, h: 1.9 },
      { x: -10.0, y: 2.1, z: 6.2, rotY: Math.PI * 0.5, w: 2.8, h: 1.7 },
      { x: 10.0, y: 2.2, z: 2.6, rotY: -Math.PI * 0.5, w: 2.9, h: 1.8 },
    ];

    slotPlacements.forEach((sp, idx) => {
      const grp = new THREE.Group();
      grp.position.set(sp.x, sp.y, sp.z);
      grp.rotation.y = sp.rotY;
      grp.visible = false;

      const backing = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.24, sp.h + 0.24, 0.16), frameMat);
      grp.add(backing);

      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 320;
      const ctx = canvas.getContext('2d')!;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;

      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xfff4e0),
        emissiveIntensity: 0.42,
        roughness: 0.5,
      });

      const artPlane = new THREE.Mesh(new THREE.PlaneGeometry(sp.w, sp.h), mat);
      artPlane.position.z = 0.095;
      grp.add(artPlane);

      this.muralGalleryGroup.add(grp);
      this.muralSlots.push({
        group: grp,
        canvas,
        ctx,
        tex,
        mat,
        unlocked: false,
        pulse: 0,
        city: null,
        artIdx: idx,
      });
    });
  }

  private renderMuralSlotArt(
    slot: {
      canvas: HTMLCanvasElement;
      ctx: CanvasRenderingContext2D;
      tex: THREE.CanvasTexture;
    },
    city: CityConfig,
    artIdx: number,
  ): void {
    const { ctx, canvas } = slot;
    const w = canvas.width;
    const h = canvas.height;

    // Rich dark brick base
    ctx.fillStyle = '#1d1216';
    ctx.fillRect(0, 0, w, h);

    // Rotate through the creator's vibrant 2D street-art & crimson-hooded organizer artwork (no text cards!)
    const artPool = [
      'assets/backgrounds/playfield_mural.jpg',
      `assets/backgrounds/${city.backdropKey}.jpg`,
      'assets/backgrounds/backbox_art.jpg',
      'assets/sprites/crimson_emblem.jpg',
      'assets/sprites/rally_imani.jpg',
      'assets/sprites/rally_zara.jpg',
    ];
    const primaryPath = artPool[artIdx % artPool.length];
    const secondaryPath = artPool[(artIdx + 1) % artPool.length];
    const primaryImg = this.muralArtImages.get(primaryPath);
    const secondaryImg = this.muralArtImages.get(secondaryPath);

    if (primaryImg && primaryImg.complete && primaryImg.naturalWidth > 0) {
      this.drawImageCover(ctx, primaryImg, 10, 10, w - 20, h - 20);
    } else if (secondaryImg && secondaryImg.complete && secondaryImg.naturalWidth > 0) {
      this.drawImageCover(ctx, secondaryImg, 10, 10, w - 20, h - 20);
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#1d1216');
      grad.addColorStop(0.5, city.primaryHex);
      grad.addColorStop(1, city.secondaryHex);
      ctx.fillStyle = grad;
      ctx.fillRect(10, 10, w - 20, h - 20);
    }

    // Subtle city-palette dusk wash & painterly mural frame (zero words!)
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.24;
    const wash = ctx.createLinearGradient(0, 0, w, h);
    wash.addColorStop(0, city.primaryHex);
    wash.addColorStop(1, city.secondaryHex);
    ctx.fillStyle = wash;
    ctx.fillRect(10, 10, w - 20, h - 20);
    ctx.restore();

    // Crisp painted street-art border & subtle corner paint drips
    ctx.strokeStyle = '#140b0a';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.strokeStyle = city.accentHex;
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    ctx.fillStyle = city.primaryHex;
    ctx.globalAlpha = 0.72;
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(42 + i * 82, 14, 4, 10 + ((i * 13) % 18));
    }
    ctx.globalAlpha = 1;

    slot.tex.needsUpdate = true;
  }

  public addChallengeMural(city: CityConfig, _title: string): number {
    const slotIdx = this.muralSlots.findIndex((s) => !s.unlocked);
    const targetSlot = slotIdx >= 0 ? this.muralSlots[slotIdx] : this.muralSlots[this.muralSlots.length - 1];
    if (!targetSlot) return 0;

    targetSlot.city = city;
    targetSlot.artIdx = slotIdx >= 0 ? slotIdx : this.muralSlots.length - 1;
    this.renderMuralSlotArt(targetSlot, city, targetSlot.artIdx);

    targetSlot.unlocked = true;
    targetSlot.pulse = 1.0;
    targetSlot.group.visible = this.muralsVisible;

    return this.getUnlockedMuralCount();
  }

  public getUnlockedMuralCount(): number {
    return this.muralSlots.filter((s) => s.unlocked).length;
  }

  public setMuralsVisible(visible: boolean): void {
    this.muralsVisible = visible;
    for (const s of this.muralSlots) {
      s.group.visible = visible && s.unlocked;
    }
  }

  public clearMurals(): void {
    for (const s of this.muralSlots) {
      s.unlocked = false;
      s.pulse = 0;
      s.city = null;
      s.group.visible = false;
    }
  }

  public setWizardMode(active: boolean): void {
    this.wizardModeActive = active;
    if (active) {
      for (const s of this.muralSlots) {
        s.pulse = 1.0;
      }
    }
  }

  public setCrimsonSwarm(active: boolean, city: CityConfig): void {
    const primary = active ? 0xff1e2d : city.primaryColor;
    const secondary = active ? 0xd90b1c : city.secondaryColor;
    if (this.curbTrimMats[0]) {
      this.curbTrimMats[0].color.setHex(primary);
      this.curbTrimMats[0].emissive.setHex(primary);
      this.curbTrimMats[0].emissiveIntensity = active ? 0.95 : 0.32;
    }
    if (this.curbTrimMats[1]) {
      this.curbTrimMats[1].color.setHex(secondary);
      this.curbTrimMats[1].emissive.setHex(secondary);
      this.curbTrimMats[1].emissiveIntensity = active ? 0.95 : 0.32;
    }
    if (this.skylineHorizonMat) {
      this.skylineHorizonMat.color.setHex(active ? 0xff1e2d : city.secondaryColor);
      this.skylineHorizonMat.opacity = active ? 0.28 : 0.16;
    }
    if (this.graffitiPortalRingOuter) {
      const m = this.graffitiPortalRingOuter.material as THREE.MeshStandardMaterial;
      m.color.setHex(primary);
      m.emissive.setHex(primary);
    }
    if (this.graffitiPortalRingInner) {
      const m = this.graffitiPortalRingInner.material as THREE.MeshStandardMaterial;
      m.color.setHex(secondary);
      m.emissive.setHex(secondary);
    }
    if (active) {
      this.graffitiPulse = 1.0;
    }
  }

  public update(dt: number, redAlertActive = false): void {
    this.elapsed += dt;

    // Pop-in spring animation when switching cities
    if (this.popProgress < 1) {
      this.popProgress = Math.min(1, this.popProgress + dt * 2.4);
      const t = this.popProgress;
      const overshoot = 1 + Math.sin(t * Math.PI) * 0.08 * (1 - t);
      const sy = Math.min(1.06, (0.08 + 0.92 * (1 - Math.pow(1 - t, 3))) * overshoot);
      const grp = this.cityGroups.get(this.activeCityId);
      if (grp) {
        grp.scale.set(1, t >= 1 ? 1 : sy, 1);
      }
    }

    // Gentle living breeze sway for palms, oaks, pines, ceiba trees & cable cars
    for (const item of this.swayNodes) {
      if (!item.node.parent?.visible) continue;
      item.node.rotation.z = item.baseRotZ + Math.sin(this.elapsed * 1.45 + item.phase) * 0.032;
    }

    // Subtle skyline apartment window shimmer (or celebratory Every Block Lit pulse!)
    for (const b of this.skylineBuildings) {
      if (this.wizardModeActive) {
        b.mat.emissiveIntensity = 0.85 + Math.sin(this.elapsed * 5.2 + b.phase) * 0.28;
      } else {
        b.mat.emissiveIntensity = b.baseEmissive * 0.72 + Math.sin(this.elapsed * 1.1 + b.phase) * 0.06;
      }
    }

    // Evolving Mural Gallery pulse & Wizard Mode global mural glow (kept crisp without washout)
    for (let i = 0; i < this.muralSlots.length; i++) {
      const slot = this.muralSlots[i];
      if (!slot.unlocked || !this.muralsVisible) continue;
      if (slot.pulse > 0) slot.pulse = Math.max(0, slot.pulse - dt * 1.1);
      const wizardWave = this.wizardModeActive ? 0.24 + Math.sin(this.elapsed * 6 + i * 0.9) * 0.14 : 0;
      slot.mat.emissiveIntensity = 0.38 + slot.pulse * 0.35 + wizardWave;
    }

    // Animate Evolving Graffiti Portal Wall rings & subtle glow surge
    if (this.graffitiPulse > 0) {
      this.graffitiPulse = Math.max(0, this.graffitiPulse - dt * 1.2);
    }
    if (this.graffitiPortalRingOuter && this.graffitiPortalRingInner) {
      this.graffitiPortalRingOuter.rotation.z = this.elapsed * 0.85;
      this.graffitiPortalRingInner.rotation.z = -this.elapsed * 1.35;
      const pulse = 1 + this.graffitiPulse * 0.2 + Math.sin(this.elapsed * 3.8) * 0.025;
      this.graffitiPortalRingOuter.scale.setScalar(pulse);
      this.graffitiMuralMat.emissiveIntensity = 0.34 + this.graffitiPulse * 0.28 + Math.sin(this.elapsed * 2.6) * 0.04;
    }

    // Foreground Hero Streetlamp warm subtle hum + junction LED blink
    if (this.heroLampLight && this.heroLampConeMat) {
      const warmPulse = Math.sin(this.elapsed * 2.1) * 0.18;
      this.heroLampLight.intensity = 5.0 + warmPulse;
      this.heroLampConeMat.opacity = 0.68 + Math.sin(this.elapsed * 2.1) * 0.08;
    }
    if (this.heroJunctionLedMat) {
      const blink = Math.sin(this.elapsed * 4.5) > 0.25 ? 1.8 : 0.25;
      this.heroJunctionLedMat.emissiveIntensity = blink;
    }

    // Animate realistic 3D street artists via skeletal AnimationMixer + soft aerosol paint-puff particles
    if (this.taggerExciteTimer > 0) {
      this.taggerExciteTimer = Math.max(0, this.taggerExciteTimer - dt);
    }
    const excited = this.taggerExciteTimer > 0 || redAlertActive;

    for (const artist of this.streetArtists) {
      if (artist.mixer) {
        const speed = artist.role === 'painter' ? (excited ? 1.45 : 1.0) : excited ? 1.3 : 1.0;
        artist.mixer.update(dt * speed);
      }

      if (artist.markerNode && artist.role === 'painter') {
        const strokeCycle = Math.sin(this.elapsed * (excited ? 5.2 : 3.2));
        const isSpraying = strokeCycle > -0.2 || excited;
        if (isSpraying) {
          this.paintPuffSpawnAccum += dt * (excited ? 16 : 9);
          if (this.paintPuffSpawnAccum >= 1) {
            this.paintPuffSpawnAccum -= 1;
            const puff = this.paintPuffs.find((p) => p.age >= p.life);
            if (puff) {
              artist.markerNode.getWorldPosition(this.tmpWorld);
              this.tmpLocal.copy(this.tmpWorld);
              this.root.worldToLocal(this.tmpLocal);
              puff.mesh.position.copy(this.tmpLocal);
              puff.mesh.scale.setScalar(0.55);
              puff.mesh.visible = true;
              puff.mat.color.copy(this.paintPuffColor);
              puff.mat.opacity = 0.42;
              const jitterX = Math.sin(this.elapsed * 37.1) * 0.16;
              const jitterY = Math.cos(this.elapsed * 29.3) * 0.14;
              puff.vel.set(0.28 + jitterX, 0.18 + jitterY, -0.58);
              puff.age = 0;
              puff.life = 0.48 + (Math.sin(this.elapsed * 19.7) * 0.5 + 0.5) * 0.26;
            }
          }
        }
      }
    }

    // Step aerosol paint-puff particles
    for (const puff of this.paintPuffs) {
      if (puff.age >= puff.life) continue;
      puff.age += dt;
      const t = puff.age / puff.life;
      if (t >= 1) {
        puff.mesh.visible = false;
        puff.mat.opacity = 0;
      } else {
        puff.mesh.position.addScaledVector(puff.vel, dt);
        puff.vel.multiplyScalar(0.94);
        const s = 0.55 + t * 2.1;
        puff.mesh.scale.setScalar(s);
        puff.mat.opacity = (1 - t) * (1 - t) * 0.42;
      }
    }

    // First Responder Ambulance emergency lightbar: OFF during normal play, flashes ONLY during Red Alert!
    if (this.responderRedMat && this.responderBlueMat && this.responderAmberMat) {
      if (redAlertActive) {
        const phase = (this.elapsed * 4.2) % 1;
        const redOn = phase < 0.24 || (phase > 0.32 && phase < 0.46);
        const blueOn = (phase > 0.52 && phase < 0.74) || (phase > 0.82 && phase < 0.96);
        const amberPulse = 1.2 + 0.9 * Math.sin(this.elapsed * 9.5);

        this.responderRedMat.color.setHex(redOn ? 0xff2b2b : 0x6b161a);
        this.responderBlueMat.color.setHex(blueOn ? 0x2ea8ff : 0x18345a);
        this.responderAmberMat.color.setHex(0xffb830);

        this.responderRedMat.emissiveIntensity = redOn ? 4.2 : 0.3;
        this.responderBlueMat.emissiveIntensity = blueOn ? 4.2 : 0.3;
        this.responderAmberMat.emissiveIntensity = amberPulse;
      } else {
        this.responderRedMat.color.setHex(0x4a1618);
        this.responderBlueMat.color.setHex(0x162f4a);
        this.responderAmberMat.color.setHex(0x4a3614);

        this.responderRedMat.emissiveIntensity = 0;
        this.responderBlueMat.emissiveIntensity = 0;
        this.responderAmberMat.emissiveIntensity = 0;
      }
    }
  }
}
