import * as THREE from 'three';
import { TABLE_H, TABLE_W } from './tableLayout';
import { CityConfig } from './types';

const SCALE = 1 / 54;

function to3DX(x: number): number {
  return (x - TABLE_W * 0.5) * SCALE;
}

function to3DZ(y: number): number {
  return (y - TABLE_H * 0.5) * SCALE;
}

interface AnimatedAccent {
  obj: THREE.Object3D;
  kind: 'sway' | 'bob' | 'spin' | 'blink';
  phase: number;
  baseVal: number;
  mat?: THREE.MeshStandardMaterial;
}

/**
 * Fills the playfield's dark/empty non-ball zones (lower apron triangles,
 * upper-arch corner pockets, outer lane edge trims, and slingshot plastic tops)
 * with unique, city-specific 3D sculptural props & painted art plates that swap per city
 * without ever obstructing ball paths, ramps, orbits, or flippers.
 */
export class PlayfieldCityArtManager {
  private root: THREE.Group;
  private cityGroups: Map<string, THREE.Group> = new Map();
  private animatedAccents: AnimatedAccent[] = [];

  // Dynamic painted deck inlays that redraw per city
  private apronCanvasL!: HTMLCanvasElement;
  private apronCtxL!: CanvasRenderingContext2D;
  private apronTexL!: THREE.CanvasTexture;
  private apronCanvasR!: HTMLCanvasElement;
  private apronCtxR!: CanvasRenderingContext2D;
  private apronTexR!: THREE.CanvasTexture;

  private upperCornerCanvas!: HTMLCanvasElement;
  private upperCornerCtx!: CanvasRenderingContext2D;
  private upperCornerTex!: THREE.CanvasTexture;

  private slingCanvasL!: HTMLCanvasElement;
  private slingCtxL!: CanvasRenderingContext2D;
  private slingTexL!: THREE.CanvasTexture;
  private slingMatL!: THREE.MeshStandardMaterial;
  private slingCanvasR!: HTMLCanvasElement;
  private slingCtxR!: CanvasRenderingContext2D;
  private slingTexR!: THREE.CanvasTexture;
  private slingMatR!: THREE.MeshStandardMaterial;
  private slingBuildingImg: HTMLImageElement | null = null;
  private lastCity: CityConfig;

  private outerTrimCanvas!: HTMLCanvasElement;
  private outerTrimCtx!: CanvasRenderingContext2D;
  private outerTrimTex!: THREE.CanvasTexture;

  private activeCityId: string;
  private elapsed = 0;

  constructor(tableGroup: THREE.Group, initialCity: CityConfig) {
    this.activeCityId = initialCity.id;
    this.lastCity = initialCity;
    this.root = new THREE.Group();
    this.root.name = 'playfield_city_art_root';
    tableGroup.add(this.root);

    this.buildPaintedApronPlates();
    this.buildPaintedUpperArchCorners();
    this.buildPaintedOuterLaneTrims();
    this.buildPaintedSlingshotTops();
    this.buildAllCityPropSets();

    // Preload generated stylized urban building top artwork for the slingshot caps
    const img = new Image();
    img.onload = () => {
      this.slingBuildingImg = img;
      this.drawSlingshotArt(this.slingCtxL, this.slingCanvasL, this.lastCity, 'L');
      this.slingTexL.needsUpdate = true;
      this.drawSlingshotArt(this.slingCtxR, this.slingCanvasR, this.lastCity, 'R');
      this.slingTexR.needsUpdate = true;
    };
    img.src = 'assets/sprites/sling_building_top_art.jpg';

    this.setCity(initialCity);
  }

  /** Creates a custom flat polygon mesh in XZ plane at height y */
  private createDeckPolyMesh(
    points2D: Array<[number, number]>,
    y: number,
    mat: THREE.Material,
  ): THREE.Mesh {
    const shape = new THREE.Shape();
    points2D.forEach(([px, py], i) => {
      // Shape is in XY; after rotateX(-PI/2), shape Y maps to -Z, so pass -to3DZ(py)
      const sx = to3DX(px);
      const sy = -to3DZ(py);
      if (i === 0) shape.moveTo(sx, sy);
      else shape.lineTo(sx, sy);
    });
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape);
    // Normalize UVs cleanly to [0..1] across the shape's bounding box
    geo.computeBoundingBox();
    const bb = geo.boundingBox!;
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const spanX = Math.max(0.001, bb.max.x - bb.min.x);
    const spanY = Math.max(0.001, bb.max.y - bb.min.y);
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) - bb.min.x) / spanX, (pos.getY(i) - bb.min.y) / spanY);
    }
    uv.needsUpdate = true;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.receiveShadow = true;
    return mesh;
  }

  private buildPaintedApronPlates(): void {
    // Left lower apron polygon: strictly outside left drain funnel (24,760)->(146,868)->(190,916)
    this.apronCanvasL = document.createElement('canvas');
    this.apronCanvasL.width = 256;
    this.apronCanvasL.height = 256;
    this.apronCtxL = this.apronCanvasL.getContext('2d')!;
    this.apronTexL = new THREE.CanvasTexture(this.apronCanvasL);
    this.apronTexL.colorSpace = THREE.SRGBColorSpace;

    const matL = new THREE.MeshStandardMaterial({
      map: this.apronTexL,
      emissiveMap: this.apronTexL,
      emissive: new THREE.Color(0xfff4e0),
      emissiveIntensity: 0.16,
      roughness: 0.56,
      metalness: 0.12,
    });

    const leftPlate = this.createDeckPolyMesh(
      [
        [4, 764],
        [24, 764],
        [144, 870],
        [182, 916],
        [4, 916],
      ],
      0.04,
      matL,
    );
    this.root.add(leftPlate);

    // Right lower apron polygon: strictly outside right drain funnel (464,760)->(342,868)->(298,916)
    this.apronCanvasR = document.createElement('canvas');
    this.apronCanvasR.width = 256;
    this.apronCanvasR.height = 256;
    this.apronCtxR = this.apronCanvasR.getContext('2d')!;
    this.apronTexR = new THREE.CanvasTexture(this.apronCanvasR);
    this.apronTexR.colorSpace = THREE.SRGBColorSpace;

    const matR = new THREE.MeshStandardMaterial({
      map: this.apronTexR,
      emissiveMap: this.apronTexR,
      emissive: new THREE.Color(0xfff4e0),
      emissiveIntensity: 0.16,
      roughness: 0.56,
      metalness: 0.12,
    });

    const rightPlate = this.createDeckPolyMesh(
      [
        [462, 764],
        [462, 916],
        [306, 916],
        [344, 870],
      ],
      0.04,
      matR,
    );
    this.root.add(rightPlate);
  }

  private buildPaintedUpperArchCorners(): void {
    // Upper-left & upper-right curved corner wedges strictly outside the top arch (cx=270, cy=266, r=246)
    this.upperCornerCanvas = document.createElement('canvas');
    this.upperCornerCanvas.width = 256;
    this.upperCornerCanvas.height = 256;
    this.upperCornerCtx = this.upperCornerCanvas.getContext('2d')!;
    this.upperCornerTex = new THREE.CanvasTexture(this.upperCornerCanvas);
    this.upperCornerTex.colorSpace = THREE.SRGBColorSpace;

    const cornerMat = new THREE.MeshStandardMaterial({
      map: this.upperCornerTex,
      emissiveMap: this.upperCornerTex,
      emissive: new THREE.Color(0xfff4e0),
      emissiveIntensity: 0.18,
      roughness: 0.54,
      metalness: 0.1,
    });

    const cx = 270;
    const cy = 266;
    const r = 249; // 3px outside the outer wall

    // Top-Left corner wedge: (4, 4) -> (210, 4) -> curve back to (4, 240)
    const leftPts: Array<[number, number]> = [[4, 4], [218, 4]];
    for (let i = 0; i <= 12; i++) {
      const ang = Math.PI * 1.42 - (i / 12) * (Math.PI * 0.4);
      leftPts.push([Math.max(4, cx + Math.cos(ang) * r), Math.max(4, cy + Math.sin(ang) * r)]);
    }
    leftPts.push([4, 260]);
    this.root.add(this.createDeckPolyMesh(leftPts, 0.032, cornerMat));

    // Top-Right corner wedge: (536, 4) -> (536, 260) -> curve back to (322, 4)
    const rightPts: Array<[number, number]> = [[322, 4], [536, 4], [536, 260]];
    for (let i = 0; i <= 12; i++) {
      const ang = Math.PI * 1.98 - (i / 12) * (Math.PI * 0.4);
      rightPts.push([Math.min(536, cx + Math.cos(ang) * r), Math.max(4, cy + Math.sin(ang) * r)]);
    }
    this.root.add(this.createDeckPolyMesh(rightPts, 0.032, cornerMat));
  }

  private buildPaintedOuterLaneTrims(): void {
    // Narrow vertical painted city-art border strips tucked strictly outside left outer wall (x=2..21)
    // and outside right shooter wall (x=519..538)
    this.outerTrimCanvas = document.createElement('canvas');
    this.outerTrimCanvas.width = 64;
    this.outerTrimCanvas.height = 512;
    this.outerTrimCtx = this.outerTrimCanvas.getContext('2d')!;
    this.outerTrimTex = new THREE.CanvasTexture(this.outerTrimCanvas);
    this.outerTrimTex.colorSpace = THREE.SRGBColorSpace;
    this.outerTrimTex.wrapS = THREE.RepeatWrapping;
    this.outerTrimTex.wrapT = THREE.RepeatWrapping;

    const trimMat = new THREE.MeshStandardMaterial({
      map: this.outerTrimTex,
      emissiveMap: this.outerTrimTex,
      emissive: new THREE.Color(0xfff2dc),
      emissiveIntensity: 0.18,
      roughness: 0.5,
      metalness: 0.14,
    });

    const leftStrip = this.createDeckPolyMesh(
      [
        [2, 264],
        [21, 264],
        [21, 762],
        [2, 762],
      ],
      0.045,
      trimMat,
    );
    const rightStrip = this.createDeckPolyMesh(
      [
        [519, 264],
        [538, 264],
        [538, 876],
        [519, 876],
      ],
      0.045,
      trimMat,
    );
    this.root.add(leftStrip, rightStrip);
  }

  private buildPaintedSlingshotTops(): void {
    // Urban building illuminated art caps resting atop the left & right triangular slingshot buildings
    this.slingCanvasL = document.createElement('canvas');
    this.slingCanvasL.width = 512;
    this.slingCanvasL.height = 512;
    this.slingCtxL = this.slingCanvasL.getContext('2d')!;
    this.slingTexL = new THREE.CanvasTexture(this.slingCanvasL);
    this.slingTexL.colorSpace = THREE.SRGBColorSpace;
    this.slingTexL.anisotropy = 4;

    this.slingCanvasR = document.createElement('canvas');
    this.slingCanvasR.width = 512;
    this.slingCanvasR.height = 512;
    this.slingCtxR = this.slingCanvasR.getContext('2d')!;
    this.slingTexR = new THREE.CanvasTexture(this.slingCanvasR);
    this.slingTexR.colorSpace = THREE.SRGBColorSpace;
    this.slingTexR.anisotropy = 4;

    this.slingMatL = new THREE.MeshStandardMaterial({
      map: this.slingTexL,
      emissiveMap: this.slingTexL,
      emissive: new THREE.Color(0xfff4de),
      emissiveIntensity: 0.24,
      roughness: 0.44,
      metalness: 0.08,
    });
    this.slingMatR = new THREE.MeshStandardMaterial({
      map: this.slingTexR,
      emissiveMap: this.slingTexR,
      emissive: new THREE.Color(0xfff4de),
      emissiveIntensity: 0.24,
      roughness: 0.44,
      metalness: 0.08,
    });

    const leftCap = this.createDeckPolyMesh(
      [
        [102, 636],
        [102, 718],
        [153, 743],
      ],
      0.532,
      this.slingMatL,
    );
    const rightCap = this.createDeckPolyMesh(
      [
        [386, 636],
        [386, 718],
        [335, 743],
      ],
      0.532,
      this.slingMatR,
    );
    this.root.add(leftCap, rightCap);
  }

  private drawCityDeckArt(city: CityConfig): void {
    this.drawApronArt(this.apronCtxL, this.apronCanvasL, city, 'left');
    this.apronTexL.needsUpdate = true;

    this.drawApronArt(this.apronCtxR, this.apronCanvasR, city, 'right');
    this.apronTexR.needsUpdate = true;

    this.drawUpperCornerArt(this.upperCornerCtx, this.upperCornerCanvas, city);
    this.upperCornerTex.needsUpdate = true;

    this.drawOuterTrimArt(this.outerTrimCtx, this.outerTrimCanvas, city);
    this.outerTrimTex.needsUpdate = true;

    this.drawSlingshotArt(this.slingCtxL, this.slingCanvasL, city, 'L');
    this.slingTexL.needsUpdate = true;

    this.drawSlingshotArt(this.slingCtxR, this.slingCanvasR, city, 'R');
    this.slingTexR.needsUpdate = true;
  }

  private drawApronArt(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    city: CityConfig,
    side: 'left' | 'right',
  ): void {
    const w = canvas.width;
    const h = canvas.height;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#231718');
    grad.addColorStop(0.55, city.primaryHex);
    grad.addColorStop(1, '#181214');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle city-specific pattern overlay
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = city.accentHex;
    ctx.lineWidth = 4;
    if (city.id === 'barcelona') {
      // Colorful trencadis mosaic tiles
      const colors = [city.primaryHex, city.secondaryHex, city.accentHex, '#fff0c8'];
      for (let y = 0; y < h; y += 26) {
        for (let x = 0; x < w; x += 26) {
          ctx.fillStyle = colors[((x + y) / 26) % colors.length | 0];
          ctx.fillRect(x + 2, y + 2, 20, 20);
        }
      }
    } else if (city.id === 'miami') {
      // Art-Deco sunburst arcs
      for (let r = 30; r < 240; r += 24) {
        ctx.beginPath();
        ctx.arc(side === 'left' ? 30 : w - 30, h - 30, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (city.id === 'minneapolis') {
      // River waves & frost diamonds
      for (let y = 24; y < h; y += 30) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const wy = y + Math.sin(x * 0.08) * 7;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    } else {
      // Stained-glass diagonal street-art stripes
      for (let i = -h; i < w + h; i += 34) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h * 0.6, h);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Crisp outer border & decorative stained-glass corner emblem (no text clutter)
    ctx.strokeStyle = city.accentHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.strokeStyle = city.secondaryHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    // Decorative stained-glass diamond motif
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.fillStyle = city.accentHex;
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(40, 0);
    ctx.lineTo(0, 48);
    ctx.lineTo(-40, 0);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#181012';
    ctx.stroke();
    ctx.restore();
  }

  private drawUpperCornerArt(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    city: CityConfig,
  ): void {
    const w = canvas.width;
    const h = canvas.height;

    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, w * 0.8);
    grad.addColorStop(0, city.secondaryHex);
    grad.addColorStop(0.55, city.primaryHex);
    grad.addColorStop(1, '#1d1316');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stained-glass radial leading
    ctx.strokeStyle = 'rgba(20, 12, 14, 0.65)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.5);
      ctx.lineTo(w * 0.5 + Math.cos(a) * w, h * 0.5 + Math.sin(a) * h);
      ctx.stroke();
    }
    ctx.strokeStyle = city.accentHex;
    ctx.lineWidth = 3;
    for (const r of [42, 86, 124]) {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawOuterTrimArt(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    city: CityConfig,
  ): void {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#1b1315';
    ctx.fillRect(0, 0, w, h);

    // Repeating city-colored geometric chevrons / tiles
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = (y / 32) % 2 === 0 ? city.primaryHex : city.secondaryHex;
      ctx.fillRect(8, y + 4, w - 16, 22);
      ctx.fillStyle = city.accentHex;
      ctx.fillRect(18, y + 12, w - 36, 6);
    }
  }

  private drawSlingshotArt(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    city: CityConfig,
    side: 'L' | 'R',
  ): void {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.slingBuildingImg && this.slingBuildingImg.complete && this.slingBuildingImg.naturalWidth > 0) {
      // Draw full-bleed stylized urban apartment buildings artwork (mirrored on right slingshot)
      ctx.save();
      if (side === 'R') {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(this.slingBuildingImg, 0, 0, w, h);
      ctx.restore();

      // Subtle city-palette dusk wash so each city's buildings match its atmosphere
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      const wash = ctx.createLinearGradient(0, 0, w, h);
      wash.addColorStop(0, side === 'L' ? city.primaryHex : city.secondaryHex);
      wash.addColorStop(0.65, city.accentHex);
      wash.addColorStop(1, '#1a1116');
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else {
      // Immediate first-frame architectural brick & lit apartment windows fallback before image loads
      const brickGrad = ctx.createLinearGradient(0, 0, 0, h);
      brickGrad.addColorStop(0, '#2a1d24');
      brickGrad.addColorStop(0.4, side === 'L' ? '#7a3528' : '#324858');
      brickGrad.addColorStop(1, '#1b1418');
      ctx.fillStyle = brickGrad;
      ctx.fillRect(0, 0, w, h);

      // Mortar lines
      ctx.strokeStyle = 'rgba(18, 12, 14, 0.38)';
      ctx.lineWidth = 3;
      for (let y = 24; y < h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Warm lit apartment windows grid
      const cols = 4;
      const rows = 5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const wx = 44 + c * 112;
          const wy = 48 + r * 88;
          const lit = (r + c) % 3 !== 0;
          ctx.fillStyle = '#1b161a';
          ctx.fillRect(wx - 4, wy - 4, 62, 68);
          ctx.fillStyle = lit ? (c % 2 === 0 ? '#ffd778' : city.accentHex) : '#2a2b36';
          ctx.fillRect(wx, wy, 54, 60);
          ctx.strokeStyle = '#1d161a';
          ctx.lineWidth = 4;
          ctx.strokeRect(wx, wy, 54, 60);
        }
      }
    }

    // Crisp architectural stone/neon trim along edges for high contrast on the playfield
    ctx.save();
    ctx.strokeStyle = 'rgba(20, 14, 16, 0.78)';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.strokeStyle = city.accentHex;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.restore();
  }

  // =========================================================================
  // BESPOKE 3D CITY-SPECIFIC PLAYFIELD GAP ELEMENTS (ALL 8 CITIES)
  // =========================================================================

  private buildAllCityPropSets(): void {
    const builders: Record<string, (grp: THREE.Group) => void> = {
      oakland: (g) => this.buildOaklandProps(g),
      'los-angeles': (g) => this.buildLosAngelesProps(g),
      atlanta: (g) => this.buildAtlantaProps(g),
      minneapolis: (g) => this.buildMinneapolisProps(g),
      baltimore: (g) => this.buildBaltimoreProps(g),
      miami: (g) => this.buildMiamiProps(g),
      barcelona: (g) => this.buildBarcelonaProps(g),
      medellin: (g) => this.buildMedellinProps(g),
    };

    for (const [cityId, buildFn] of Object.entries(builders)) {
      const grp = new THREE.Group();
      grp.name = `playfield_city_props_${cityId}`;
      grp.visible = cityId === this.activeCityId;
      buildFn(grp);
      this.root.add(grp);
      this.cityGroups.set(cityId, grp);
    }
  }

  private addAccent(
    obj: THREE.Object3D,
    kind: AnimatedAccent['kind'],
    phase: number,
    baseVal: number,
    mat?: THREE.MeshStandardMaterial,
  ): void {
    this.animatedAccents.push({ obj, kind, phase, baseVal, mat });
  }

  /** Helper: mini leafy planter crate */
  private makeGardenCrate(
    crateColor: number,
    leafColor: number,
    flowerColor?: number,
  ): THREE.Group {
    const g = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: crateColor, roughness: 0.78 });
    const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.62 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.32, 0.44), woodMat);
    box.position.y = 0.16;
    box.castShadow = true;
    g.add(box);

    // Leafy clusters
    for (let i = 0; i < 4; i++) {
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + (i % 2) * 0.04, 0), leafMat);
      tuft.position.set(-0.18 + i * 0.12, 0.36 + (i % 2) * 0.05, (i % 2 === 0 ? -0.06 : 0.06));
      g.add(tuft);
    }
    if (flowerColor !== undefined) {
      const flMat = new THREE.MeshStandardMaterial({
        color: flowerColor,
        emissive: flowerColor,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      });
      for (const fx of [-0.14, 0.04, 0.18]) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), flMat);
        fl.position.set(fx, 0.48, 0.02);
        g.add(fl);
      }
    }
    return g;
  }

  /** Helper: miniature glowing neon sign board */
  private makeNeonSign(label: string, colorHex: string, borderHex: string): THREE.Group {
    const g = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x383234, roughness: 0.4, metalness: 0.75 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.62, 8), postMat);
    post.position.y = 0.31;
    g.add(post);

    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 80;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#180f14';
    ctx.fillRect(0, 0, 192, 80);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 180, 68);
    ctx.font = '700 30px Audiowide, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colorHex;
    ctx.fillText(label, 96, 42);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const signMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.05,
      roughness: 0.25,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 0.07), signMat);
    board.position.y = 0.66;
    g.add(board);
    return g;
  }

  // 1. OAKLAND: Port Cranes + Community Garden Crates
  private buildOaklandProps(grp: THREE.Group): void {
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.42, metalness: 0.45 });
    const amberMat = new THREE.MeshStandardMaterial({
      color: 0xf4c95d,
      emissive: 0xd98a2b,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });

    const makeMiniPortCrane = () => {
      const c = new THREE.Group();
      // A-frame legs
      for (const sx of [-0.18, 0.18]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.95, 0.08), craneMat);
        leg.position.set(sx, 0.47, 0);
        c.add(leg);
      }
      // Horizontal gantry boom
      const boom = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.12), craneMat);
      boom.position.set(0.16, 0.92, 0);
      c.add(boom);
      // Beacon tip
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), amberMat);
      beacon.position.set(0.68, 0.98, 0);
      c.add(beacon);
      this.addAccent(beacon, 'blink', 0.4, 0.85, amberMat);
      return c;
    };

    // Lower-left apron: Community garden crates
    const crateL1 = this.makeGardenCrate(0x8c5c34, 0x3c9e52, 0xf4c95d);
    crateL1.position.set(to3DX(64), 0.04, to3DZ(868));
    crateL1.rotation.y = 0.35;
    grp.add(crateL1);

    const crateL2 = this.makeGardenCrate(0x784c2a, 0x2d8645, 0xe85a48);
    crateL2.position.set(to3DX(116), 0.04, to3DZ(894));
    crateL2.rotation.y = -0.25;
    crateL2.scale.setScalar(0.82);
    grp.add(crateL2);

    // Lower-right apron: Mini Port Crane + Shipping container crate
    const craneR = makeMiniPortCrane();
    craneR.position.set(to3DX(418), 0.04, to3DZ(874));
    craneR.rotation.y = Math.PI + 0.32;
    grp.add(craneR);

    const containerR = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.28, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xc8323c, roughness: 0.55, metalness: 0.25 }),
    );
    containerR.position.set(to3DX(372), 0.18, to3DZ(894));
    containerR.rotation.y = -0.35;
    grp.add(containerR);

    // Upper-arch corners: Port crane (top-left) & community garden pergola box (top-right)
    const craneUL = makeMiniPortCrane();
    craneUL.position.set(to3DX(58), 0.04, to3DZ(64));
    craneUL.rotation.y = -0.4;
    craneUL.scale.setScalar(1.1);
    grp.add(craneUL);

    const gardenUR = this.makeGardenCrate(0x8c5c34, 0x3ea856, 0xf4c95d);
    gardenUR.position.set(to3DX(484), 0.04, to3DZ(68));
    gardenUR.rotation.y = 0.4;
    gardenUR.scale.setScalar(1.25);
    grp.add(gardenUR);
  }

  // 2. LOS ANGELES: Palm Planters + Glowing Neon Alley Signs
  private buildLosAngelesProps(grp: THREE.Group): void {
    const makeMiniPalm = () => {
      const p = new THREE.Group();
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.13, 0.22, 10),
        new THREE.MeshStandardMaterial({ color: 0xb85838, roughness: 0.72 }),
      );
      pot.position.y = 0.11;
      p.add(pot);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.065, 0.85, 8),
        new THREE.MeshStandardMaterial({ color: 0x6e4f3a, roughness: 0.8 }),
      );
      trunk.position.y = 0.56;
      trunk.rotation.z = 0.08;
      p.add(trunk);

      const frondMat = new THREE.MeshStandardMaterial({ color: 0x3b8c4a, roughness: 0.58 });
      const crown = new THREE.Group();
      crown.position.set(0.03, 0.96, 0);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.12), frondMat);
        frond.position.set(Math.cos(ang) * 0.2, -0.02, Math.sin(ang) * 0.2);
        frond.rotation.y = -ang;
        frond.rotation.z = -0.35;
        crown.add(frond);
      }
      p.add(crown);
      this.addAccent(crown, 'sway', Math.random() * 6, 0);
      return p;
    };

    const signL = this.makeNeonSign('SUNSET', '#f4c762', '#c82834');
    signL.position.set(to3DX(84), 0.04, to3DZ(878));
    signL.rotation.y = 0.42;
    grp.add(signL);

    const palmL = makeMiniPalm();
    palmL.position.set(to3DX(44), 0.04, to3DZ(848));
    grp.add(palmL);

    const signR = this.makeNeonSign('COOLING', '#4ae6d8', '#e8a838');
    signR.position.set(to3DX(402), 0.04, to3DZ(878));
    signR.rotation.y = -0.42;
    grp.add(signR);

    const palmR = makeMiniPalm();
    palmR.position.set(to3DX(438), 0.04, to3DZ(848));
    grp.add(palmR);

    // Upper arch corners
    const palmUL = makeMiniPalm();
    palmUL.position.set(to3DX(54), 0.04, to3DZ(62));
    palmUL.scale.setScalar(1.2);
    grp.add(palmUL);

    const signUR = this.makeNeonSign('ECHO PK', '#ff82a9', '#f4c762');
    signUR.position.set(to3DX(484), 0.04, to3DZ(68));
    signUR.rotation.y = -0.45;
    grp.add(signUR);
  }

  // 3. ATLANTA: Golden Peach Pedestals + Music Studio Monitor Speakers
  private buildAtlantaProps(grp: THREE.Group): void {
    const makeStudioMonitor = () => {
      const m = new THREE.Group();
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.66, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x241c1c, roughness: 0.48, metalness: 0.25 }),
      );
      cab.position.y = 0.33;
      m.add(cab);

      const coneMat = new THREE.MeshStandardMaterial({
        color: 0xeeb34b,
        emissive: 0xc94a2a,
        emissiveIntensity: 0.65,
        roughness: 0.3,
      });
      const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 14), coneMat);
      woofer.rotation.x = Math.PI / 2;
      woofer.position.set(0, 0.24, 0.18);
      m.add(woofer);

      const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 12), coneMat);
      tweeter.rotation.x = Math.PI / 2;
      tweeter.position.set(0, 0.5, 0.18);
      m.add(tweeter);
      this.addAccent(woofer, 'blink', 1.2, 0.65, coneMat);
      return m;
    };

    const makeGoldenPeach = () => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.24, 0.22, 12),
        new THREE.MeshStandardMaterial({ color: 0x5c362c, roughness: 0.6 }),
      );
      base.position.y = 0.11;
      g.add(base);

      const peachMat = new THREE.MeshStandardMaterial({
        color: 0xffa64d,
        emissive: 0xc94a2a,
        emissiveIntensity: 0.55,
        roughness: 0.28,
      });
      const peach = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), peachMat);
      peach.scale.set(1.05, 0.96, 0.95);
      peach.position.y = 0.42;
      g.add(peach);

      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.04, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x3da862, roughness: 0.5 }),
      );
      leaf.position.set(0.1, 0.64, 0);
      leaf.rotation.z = 0.35;
      g.add(leaf);
      this.addAccent(peach, 'bob', 0.5, 0.42);
      return g;
    };

    const monL = makeStudioMonitor();
    monL.position.set(to3DX(68), 0.04, to3DZ(866));
    monL.rotation.y = 0.48;
    grp.add(monL);

    const peachL = makeGoldenPeach();
    peachL.position.set(to3DX(116), 0.04, to3DZ(894));
    grp.add(peachL);

    const monR = makeStudioMonitor();
    monR.position.set(to3DX(418), 0.04, to3DZ(866));
    monR.rotation.y = -0.48;
    grp.add(monR);

    const peachR = makeGoldenPeach();
    peachR.position.set(to3DX(372), 0.04, to3DZ(894));
    grp.add(peachR);

    // Upper corners
    const monUL = makeStudioMonitor();
    monUL.position.set(to3DX(56), 0.04, to3DZ(62));
    monUL.rotation.y = 0.42;
    monUL.scale.setScalar(1.18);
    grp.add(monUL);

    const peachUR = makeGoldenPeach();
    peachUR.position.set(to3DX(484), 0.04, to3DZ(64));
    peachUR.scale.setScalar(1.3);
    grp.add(peachUR);
  }

  // 4. MINNEAPOLIS: Winterized Mutual-Aid Tents + River Lanterns
  private buildMinneapolisProps(grp: THREE.Group): void {
    const makeAidTent = () => {
      const t = new THREE.Group();
      const tentMat = new THREE.MeshStandardMaterial({ color: 0x3f9aa8, roughness: 0.68 });
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0xffe4a0,
        emissive: 0xe6a944,
        emissiveIntensity: 1.2,
        roughness: 0.25,
      });

      // A-frame prism tent
      const prism = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.56, 4), tentMat);
      prism.position.y = 0.28;
      prism.rotation.y = Math.PI * 0.25;
      t.add(prism);

      // Warm glowing interior doorway
      const door = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), glowMat);
      door.position.set(0, 0.16, 0.27);
      t.add(door);

      // Supply crate beside tent
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.18, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xc83745, roughness: 0.55 }),
      );
      crate.position.set(0.34, 0.09, 0.12);
      t.add(crate);

      this.addAccent(door, 'blink', 0.8, 1.1, glowMat);
      return t;
    };

    const tentL = makeAidTent();
    tentL.position.set(to3DX(76), 0.04, to3DZ(874));
    tentL.rotation.y = 0.45;
    grp.add(tentL);

    const tentR = makeAidTent();
    tentR.position.set(to3DX(410), 0.04, to3DZ(874));
    tentR.rotation.y = -0.45;
    grp.add(tentR);

    // Upper corners: Warming station tents + frosted pine
    const tentUL = makeAidTent();
    tentUL.position.set(to3DX(58), 0.04, to3DZ(64));
    tentUL.rotation.y = 0.35;
    tentUL.scale.setScalar(1.15);
    grp.add(tentUL);

    const tentUR = makeAidTent();
    tentUR.position.set(to3DX(484), 0.04, to3DZ(64));
    tentUR.rotation.y = -0.35;
    tentUR.scale.setScalar(1.15);
    grp.add(tentUR);
  }

  // 5. BALTIMORE: Rowhouse Marble Stoops + Harbor Buoys
  private buildBaltimoreProps(grp: THREE.Group): void {
    const makeStoop = () => {
      const s = new THREE.Group();
      const marbleMat = new THREE.MeshStandardMaterial({ color: 0xe6ded2, roughness: 0.45 });
      const brickMat = new THREE.MeshStandardMaterial({ color: 0x9c3438, roughness: 0.78 });
      const lanternMat = new THREE.MeshStandardMaterial({
        color: 0xffe4a0,
        emissive: 0xeab654,
        emissiveIntensity: 1.25,
      });

      // 3 marble steps
      for (let i = 0; i < 3; i++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.42 - i * 0.11), marbleMat);
        step.position.set(0, 0.045 + i * 0.09, -i * 0.055);
        s.add(step);
      }
      // Brick stoop doorframe backing + warm porch light
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.12), brickMat);
      frame.position.set(0, 0.29, -0.22);
      s.add(frame);

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), lanternMat);
      lamp.position.set(0.2, 0.52, -0.14);
      s.add(lamp);
      return s;
    };

    const makeHarborBuoy = () => {
      const b = new THREE.Group();
      const redMat = new THREE.MeshStandardMaterial({ color: 0xc82834, roughness: 0.42 });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2ece4, roughness: 0.45 });
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0x4aa1ad,
        emissive: 0x4aa1ad,
        emissiveIntensity: 1.4,
      });

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.22, 12), redMat);
      base.position.y = 0.11;
      b.add(base);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.16, 12), whiteMat);
      band.position.y = 0.3;
      b.add(band);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.28, 8), redMat);
      mast.position.y = 0.52;
      b.add(mast);

      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), beaconMat);
      beacon.position.y = 0.7;
      b.add(beacon);
      this.addAccent(b, 'sway', 1.5, 0);
      this.addAccent(beacon, 'blink', 0.2, 1.3, beaconMat);
      return b;
    };

    const stoopL = makeStoop();
    stoopL.position.set(to3DX(76), 0.04, to3DZ(874));
    stoopL.rotation.y = 0.45;
    grp.add(stoopL);

    const buoyR = makeHarborBuoy();
    buoyR.position.set(to3DX(412), 0.04, to3DZ(874));
    grp.add(buoyR);

    // Upper corners
    const buoyUL = makeHarborBuoy();
    buoyUL.position.set(to3DX(56), 0.04, to3DZ(64));
    buoyUL.scale.setScalar(1.2);
    grp.add(buoyUL);

    const stoopUR = makeStoop();
    stoopUR.position.set(to3DX(484), 0.04, to3DZ(66));
    stoopUR.rotation.y = -0.42;
    stoopUR.scale.setScalar(1.15);
    grp.add(stoopUR);
  }

  // 6. MIAMI: Art-Deco Stepped Fin Facades + Tropical Foliage Planters
  private buildMiamiProps(grp: THREE.Group): void {
    const makeArtDecoFin = () => {
      const f = new THREE.Group();
      const pastelMat = new THREE.MeshStandardMaterial({ color: 0xf6dcd4, roughness: 0.45 });
      const tealGlow = new THREE.MeshStandardMaterial({
        color: 0x4ba8b5,
        emissive: 0x3ef2a8,
        emissiveIntensity: 0.95,
      });
      const coralGlow = new THREE.MeshStandardMaterial({
        color: 0xc4354c,
        emissive: 0xff5a78,
        emissiveIntensity: 0.85,
      });

      const tier1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.24), pastelMat);
      tier1.position.y = 0.17;
      f.add(tier1);

      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.24), pastelMat);
      tier2.position.y = 0.47;
      f.add(tier2);

      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.26), coralGlow);
      fin.position.y = 0.66;
      f.add(fin);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.27), tealGlow);
      stripe.position.y = 0.32;
      f.add(stripe);
      return f;
    };

    const decoL = makeArtDecoFin();
    decoL.position.set(to3DX(74), 0.04, to3DZ(874));
    decoL.rotation.y = 0.45;
    grp.add(decoL);

    const tropR = this.makeGardenCrate(0xf2e4d8, 0x269e68, 0xff6b8a);
    tropR.position.set(to3DX(410), 0.04, to3DZ(874));
    tropR.rotation.y = -0.45;
    tropR.scale.setScalar(1.15);
    grp.add(tropR);

    // Upper corners
    const tropUL = this.makeGardenCrate(0xf2e4d8, 0x269e68, 0xf2c14e);
    tropUL.position.set(to3DX(56), 0.04, to3DZ(64));
    tropUL.rotation.y = 0.4;
    tropUL.scale.setScalar(1.25);
    grp.add(tropUL);

    const decoUR = makeArtDecoFin();
    decoUR.position.set(to3DX(484), 0.04, to3DZ(64));
    decoUR.rotation.y = -0.45;
    decoUR.scale.setScalar(1.15);
    grp.add(decoUR);
  }

  // 7. BARCELONA: Mosaic Tile Benches + Plaza Kiosks
  private buildBarcelonaProps(grp: THREE.Group): void {
    const makePlazaKiosk = () => {
      const k = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.3, 0.48, 8),
        new THREE.MeshStandardMaterial({ color: 0x3b8ea5, roughness: 0.48 }),
      );
      base.position.y = 0.24;
      k.add(base);

      const awning = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0xc43a3a, roughness: 0.55 }),
      );
      awning.position.y = 0.6;
      k.add(awning);

      const lampMat = new THREE.MeshStandardMaterial({
        color: 0xeeb849,
        emissive: 0xeeb849,
        emissiveIntensity: 1.1,
      });
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), lampMat);
      finial.position.y = 0.76;
      k.add(finial);
      return k;
    };

    const makeMosaicBench = () => {
      const b = new THREE.Group();
      const colors = [0xc43a3a, 0x3b8ea5, 0xeeb849, 0xf5e8d0];
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.26, 0.24),
          new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.35 }),
        );
        seg.position.set(-0.27 + i * 0.18, 0.13, Math.sin(i * 0.9) * 0.06);
        b.add(seg);
      }
      return b;
    };

    const kioskL = makePlazaKiosk();
    kioskL.position.set(to3DX(74), 0.04, to3DZ(874));
    grp.add(kioskL);

    const benchR = makeMosaicBench();
    benchR.position.set(to3DX(412), 0.04, to3DZ(874));
    benchR.rotation.y = -0.45;
    grp.add(benchR);

    // Upper corners
    const benchUL = makeMosaicBench();
    benchUL.position.set(to3DX(56), 0.04, to3DZ(64));
    benchUL.rotation.y = 0.45;
    benchUL.scale.setScalar(1.2);
    grp.add(benchUL);

    const kioskUR = makePlazaKiosk();
    kioskUR.position.set(to3DX(484), 0.04, to3DZ(64));
    kioskUR.scale.setScalar(1.18);
    grp.add(kioskUR);
  }

  // 8. MEDELLIN: Miniature Cable-Car Gondola Pylons + Botanical Planters
  private buildMedellinProps(grp: THREE.Group): void {
    const makeMiniCableCar = () => {
      const c = new THREE.Group();
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c5a60, roughness: 0.38, metalness: 0.72 });
      const cabinMat = new THREE.MeshStandardMaterial({
        color: 0xe6a137,
        emissive: 0xb83344,
        emissiveIntensity: 0.38,
        roughness: 0.32,
      });
      const winMat = new THREE.MeshStandardMaterial({
        color: 0x4ca39f,
        emissive: 0x4ca39f,
        emissiveIntensity: 0.85,
      });

      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.96, 8), steelMat);
      pylon.position.y = 0.48;
      c.add(pylon);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.06), steelMat);
      arm.position.set(0.14, 0.92, 0);
      c.add(arm);

      const gondola = new THREE.Group();
      gondola.position.set(0.32, 0.88, 0);
      const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 6), steelMat);
      hanger.position.y = -0.12;
      gondola.add(hanger);

      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.22), cabinMat);
      cab.position.y = -0.34;
      gondola.add(cab);

      const win = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.14), winMat);
      win.position.y = -0.31;
      gondola.add(win);

      c.add(gondola);
      this.addAccent(gondola, 'sway', 0.9, 0);
      return c;
    };

    const cableL = makeMiniCableCar();
    cableL.position.set(to3DX(68), 0.04, to3DZ(872));
    cableL.rotation.y = 0.4;
    grp.add(cableL);

    const botR = this.makeGardenCrate(0xa85038, 0x2f9458, 0xe84894);
    botR.position.set(to3DX(412), 0.04, to3DZ(874));
    botR.rotation.y = -0.42;
    botR.scale.setScalar(1.18);
    grp.add(botR);

    // Upper corners
    const botUL = this.makeGardenCrate(0xa85038, 0x2f9458, 0xe6a137);
    botUL.position.set(to3DX(56), 0.04, to3DZ(64));
    botUL.rotation.y = 0.4;
    botUL.scale.setScalar(1.25);
    grp.add(botUL);

    const cableUR = makeMiniCableCar();
    cableUR.position.set(to3DX(484), 0.04, to3DZ(66));
    cableUR.rotation.y = Math.PI - 0.35;
    cableUR.scale.setScalar(1.12);
    grp.add(cableUR);
  }

  public setCity(city: CityConfig): void {
    this.activeCityId = city.id;
    this.lastCity = city;
    for (const [id, grp] of this.cityGroups.entries()) {
      grp.visible = id === city.id;
    }
    this.drawCityDeckArt(city);
  }

  public setSlingshotFlash(leftFlash: boolean, rightFlash: boolean): void {
    if (this.slingMatL) {
      this.slingMatL.emissiveIntensity = leftFlash ? 0.75 : 0.24;
    }
    if (this.slingMatR) {
      this.slingMatR.emissiveIntensity = rightFlash ? 0.75 : 0.24;
    }
  }

  public update(dt: number): void {
    this.elapsed += dt;
    for (const acc of this.animatedAccents) {
      if (!acc.obj.parent) continue;
      // Only animate visible city group items
      let p: THREE.Object3D | null = acc.obj;
      let vis = true;
      while (p) {
        if (!p.visible) {
          vis = false;
          break;
        }
        p = p.parent;
      }
      if (!vis) continue;

      if (acc.kind === 'sway') {
        acc.obj.rotation.z = acc.baseVal + Math.sin(this.elapsed * 2.1 + acc.phase) * 0.09;
      } else if (acc.kind === 'bob') {
        acc.obj.position.y = acc.baseVal + Math.sin(this.elapsed * 2.6 + acc.phase) * 0.03;
      } else if (acc.kind === 'blink' && acc.mat) {
        acc.mat.emissiveIntensity = acc.baseVal * (0.65 + 0.45 * Math.sin(this.elapsed * 4.5 + acc.phase));
      }
    }
  }
}
