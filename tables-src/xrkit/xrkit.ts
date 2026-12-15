/**
 * XR kit for Evo's Pillowfort pinball tables (PRISMATIC, Evoland, SIGNAL, Lodger).
 *
 * Adds an immersive WebXR mode to a three.js table without changing how it looks on the web or on phones:
 * - an "Enter VR" button on the flat page (only where the browser offers immersive VR);
 * - the game runs from renderer.setAnimationLoop, so it keeps running inside a headset session;
 * - stances, switchable at any time: a real-size cabinet you stand at, and a big tabletop view;
 * - controllers: triggers flip, the right grip launches, the left grip nudges, A/X starts or launches, B/Y switches view;
 * - hand tracking (Quest, Pico, Meta VR Glasses): strike down with either hand to flip that side (anywhere, even
 *   with the hand out of view) and keep the hand low to hold the flipper up, or press the flipper buttons on the
 *   cabinet sides; close a hand around the plunger knob and pull it toward you to launch (pull distance sets the
 *   power); shove the cabinet's front with an open palm to nudge; pinch or poke the floating panel's buttons;
 * - a floating score panel beside the table, with buttons you can point at or poke;
 * - a glance strip on the cabinet's lockdown bar (or the console) with the score, ball and current callout, so the
 *   essentials sit near where the eyes rest on the playfield: inside Meta's recommended 58° x 54° design area for
 *   the Meta VR Glasses' narrower view (70° x 66°), and with a second way to switch views.
 *
 * Comfort: the player never moves on their own; a stance switch fades through black; no strobing.
 */
import * as THREE from 'three';

export type Side = 'left' | 'right';

/**
 * Controller rumble patterns shared by all four tables (names follow Evoland's own haptics). Each step is
 * [strength 0..1, milliseconds on, milliseconds off before the next step]. Hands have no motors, so hand players
 * get the button glow and the sound instead.
 */
export type XRHapticPattern =
  | 'flipper_press'
  | 'flipper_hit'
  | 'bumper'
  | 'slingshot'
  | 'target'
  | 'drop_target'
  | 'rollover'
  | 'spinner'
  | 'rail'
  | 'launch'
  | 'ramp'
  | 'lock'
  | 'ball_save'
  | 'nudge'
  | 'tilt_warning'
  | 'tilt'
  | 'drain'
  | 'skill_shot'
  | 'jackpot'
  | 'extra_ball'
  | 'multiball';
type HapticStep = [number, number, number];
const HAPTICS: Record<XRHapticPattern, { steps: HapticStep[]; priority: number; cooldownMs: number }> = {
  flipper_press: { steps: [[0.35, 22, 0]], priority: 1, cooldownMs: 30 },
  flipper_hit: { steps: [[0.55, 34, 0]], priority: 2, cooldownMs: 35 },
  bumper: { steps: [[0.7, 45, 0]], priority: 2, cooldownMs: 30 },
  slingshot: { steps: [[0.62, 28, 22], [0.42, 24, 0]], priority: 2, cooldownMs: 35 },
  target: { steps: [[0.5, 36, 0]], priority: 2, cooldownMs: 30 },
  drop_target: { steps: [[0.58, 40, 0]], priority: 2, cooldownMs: 30 },
  rollover: { steps: [[0.22, 16, 0]], priority: 1, cooldownMs: 40 },
  spinner: { steps: [[0.16, 12, 0]], priority: 1, cooldownMs: 45 },
  rail: { steps: [[0.3, 20, 0]], priority: 1, cooldownMs: 60 },
  launch: { steps: [[0.9, 70, 0]], priority: 3, cooldownMs: 120 },
  ramp: { steps: [[0.4, 30, 30], [0.55, 34, 30], [0.72, 44, 0]], priority: 3, cooldownMs: 80 },
  lock: { steps: [[0.6, 50, 60], [0.85, 80, 0]], priority: 4, cooldownMs: 150 },
  ball_save: { steps: [[0.5, 40, 50], [0.5, 40, 0]], priority: 3, cooldownMs: 200 },
  nudge: { steps: [[0.75, 70, 0]], priority: 3, cooldownMs: 90 },
  tilt_warning: { steps: [[1, 140, 110], [1, 140, 0]], priority: 5, cooldownMs: 300 },
  tilt: { steps: [[1, 600, 0]], priority: 6, cooldownMs: 600 },
  drain: { steps: [[0.6, 90, 60], [0.35, 160, 0]], priority: 4, cooldownMs: 300 },
  skill_shot: { steps: [[0.6, 40, 40], [0.8, 50, 40], [1, 90, 0]], priority: 4, cooldownMs: 150 },
  jackpot: { steps: [[0.8, 60, 40], [0.9, 60, 40], [1, 120, 0]], priority: 5, cooldownMs: 150 },
  extra_ball: { steps: [[0.8, 60, 40], [0.9, 60, 40], [1, 120, 0]], priority: 5, cooldownMs: 200 },
  multiball: { steps: [[1, 80, 50], [1, 80, 50], [1, 180, 0]], priority: 5, cooldownMs: 200 },
};
export type XRHapticSide = 'left' | 'right' | 'both';
/** a table's own event (a sound method, usually) and the rumble it gets; return null for no rumble */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type XRHapticTap = (...args: any[]) => XRHapticPattern | [XRHapticPattern, number?, XRHapticSide?] | null;

/** one tracked hand, rig-local metres */
interface HandTrack {
  tips: THREE.Vector3[];
  pinch: THREE.Vector3 | null;
  palm: THREE.Vector3 | null;
  open: boolean;
  palmPrev: THREE.Vector3 | null;
  vz: number;
  vy: number;
  /** fingers curled around the palm, or thumb and index together (a grab), with hysteresis */
  closed: boolean;
  /** a strike in progress: the lowest palm height since it began */
  strikeLow: number | null;
  strikeAt: number;
}

/** What the floating panel shows. */
export interface XRHud {
  title: string;
  /** big line, usually the score */
  score: string;
  /** small lines under the score, each with an optional CSS colour */
  lines: { text: string; color?: string }[];
  /** the latest callout */
  message?: string;
  accent?: string;
  /** whether a game is running (START becomes LAUNCH) */
  playing: boolean;
}

export interface XRStance {
  name: string;
  /** how wide the playfield looks, in metres (a real playfield is about 0.51 m) */
  playfieldWidthM: number;
  /** height of the playfield's front edge above the player's floor, metres */
  frontHeightM: number;
  /** where the player stands, metres in front of the front edge */
  standM: number;
  /** table-specific changes for this stance (show or hide a floor, lengthen legs ...) */
  apply?: () => void;
}

export interface XRTableHooks {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  /** the playfield in world units: centre of its front edge, its width, and the direction toward the player */
  /** front edge centre, width and (optional) length of the playfield in world units; towardPlayer points from the table to the player */
  playfield: {
    frontCenter: THREE.Vector3;
    width: number;
    length?: number;
    towardPlayer?: THREE.Vector3;
    /** the cabinet's outer width at the front, world units (where the side flipper buttons go); default: width + a rail */
    cabinetWidth?: number;
  };
  stances: XRStance[];
  /**
   * The room around the table. Every stance keeps the room's floor under the player's real feet: the room scales
   * around the table so it stays in proportion, and the cabinet legs grow or shrink to reach the floor.
   */
  room?: {
    /** how far the room floor is below the playfield's front edge, world units */
    floorDepth: number;
    /** the room's objects (floor, backdrop, scenery); default: every scene child except lights, the table and the rig */
    objects?: () => THREE.Object3D[];
    table: THREE.Object3D;
    /** cabinet legs: each grows down from its top to the floor */
    legs?: { mesh: THREE.Object3D; topY: number }[];
    /**
     * For tables with nothing under them on the flat screen: VR-only legs from the cabinet's underside (topY, table
     * frame) at these x, z corners down to the floor, and optionally a plain floor. Hidden again outside VR.
     */
    stand?: {
      topY: number;
      corners: [number, number][];
      legSize?: number;
      legColor?: number;
      floorColor?: number;
      /**
       * A diorama plinth: one block under the whole table and its scenery (measured when VR starts), its top at
       * slab.topY (table frame), reaching down to the floor. For tables whose scenery sits beside the cabinet.
       */
      slab?: { topY: number; color?: number };
    };
  };
  flipper(side: Side, down: boolean): void;
  plunger(down: boolean): void;
  /**
   * Optional, for the hand plunger: the live pull (0..1) while a hand draws the knob back, or null when it lets go
   * without firing. With plungerFire too, the pull distance sets the launch power directly.
   */
  plungerPull?(pull: number | null): void;
  /** Optional: launch now at this power (0..1). Without it the hand plunger falls back to plunger(true / false). */
  plungerFire?(power: number): void;
  nudge(): void;
  /** start a game (players: 1 or 2); called only while no game is running */
  start(players: 1 | 2): void;
  hud(): XRHud;
  /** called when the session starts or ends (pause music, hide DOM ...) */
  onActiveChange?(active: boolean): void;
  fonts?: { display?: string; body?: string };
}

const BTN = { trigger: 0, squeeze: 1, thumbstick: 3, a: 4, b: 5 };

export class XRKit {
  readonly rig = new THREE.Group();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.02, 400);
  private session: XRSession | null = null;
  private stanceIndex = 0;
  private panel: THREE.Mesh;
  private panelCanvas: HTMLCanvasElement;
  private panelCtx: CanvasRenderingContext2D;
  private panelTex: THREE.CanvasTexture;
  private panelButtons: { id: string; label: string; x: number; y: number; w: number; h: number }[] = [];
  private hover: string | null = null;
  private pressedButton = new Map<XRInputSource, string>();
  private flipping = new Map<XRInputSource, Side>();
  private prevButtons = new Map<XRInputSource, boolean[]>();
  private lastHudDraw = 0;
  private lastHudKey = '';
  private fade: THREE.Mesh;
  private fadeLevel = 0;
  private fadeTarget = 0;
  private lastUpdate = 0;
  private heightOffsetM = 0;
  private stickTilted = false;
  private shadowFrame = 0;
  private shadowAuto = true;
  private pendingStance = -1;
  private rays: THREE.Line[] = [];
  private cursor: THREE.Mesh;
  private handSpheres: THREE.InstancedMesh[] = [];
  private raycaster = new THREE.Raycaster();
  private tmpM = new THREE.Matrix4();
  private tmpV = new THREE.Vector3();
  private pokeArmed = new Map<string, boolean>();
  private button: HTMLButtonElement | null = null;
  private launchHeld = false;

  // cabinet controls for hand tracking (rig-local metres)
  private deck = new THREE.Group();
  private deckBody: THREE.Mesh;
  private deckPost: THREE.Mesh;
  private deckW = 0.6;
  private knobFaceZ = 0.08;
  private flipBtns: Record<Side, THREE.Mesh>;
  private flipBtnMats: Record<Side, THREE.MeshStandardMaterial>;
  private flipPressed: Record<Side, boolean> = { left: false, right: false };
  private knob: THREE.Group;
  private knobRest = new THREE.Vector3();
  private knobGrab: { src: XRInputSource; startZ: number; pull: number } | null = null;
  private knobSpring = 0;
  private handState = new Map<XRInputSource, HandTrack>();
  /** what holds each flipper up right now (controller triggers, side buttons, hand strikes): up while any does */
  private flipHolds: Record<Side, Set<string>> = { left: new Set(), right: new Set() };
  private shoveCooldown = 0;
  // glance strip (score, ball, callout, VIEW) on the lockdown bar / console
  private stripCanvas: HTMLCanvasElement;
  private stripCtx: CanvasRenderingContext2D;
  private stripTex: THREE.CanvasTexture;
  private strip: THREE.Mesh;
  private static STRIP_W = 0.36;
  private static STRIP_H = 0.072;
  private static STRIP_VIEW_U = 0.8; // the right fifth of the strip is its VIEW button
  /** counts of hand actions, for tests (?xrtest exposes the kit as window.__xrkit) */
  readonly stats = { buttonFlips: { left: 0, right: 0 }, strikes: { left: 0, right: 0 }, knobFires: 0, lastPower: 0, shoves: 0 };

  constructor(private h: XRTableHooks) {
    this.rig.name = 'xr-rig';
    this.rig.add(this.camera);
    this.rig.visible = false;
    h.scene.add(this.rig);

    // floating score panel, beside the table on the player's left, turned toward them
    this.panelCanvas = document.createElement('canvas');
    this.panelCanvas.width = 1024;
    this.panelCanvas.height = 768;
    this.panelCtx = this.panelCanvas.getContext('2d')!;
    this.panelTex = new THREE.CanvasTexture(this.panelCanvas);
    this.panelTex.colorSpace = THREE.SRGBColorSpace;
    this.panelTex.anisotropy = 4;
    this.panel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.64, 0.48),
      new THREE.MeshBasicMaterial({ map: this.panelTex, transparent: true, toneMapped: false, fog: false, depthTest: true }),
    );
    this.panel.renderOrder = 20;
    this.panel.position.set(-0.62, 1.32, -0.42);
    this.panel.rotation.y = 0.62;
    this.rig.add(this.panel);

    // fade for stance switches (a black shell around the head)
    this.fade = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, fog: false, toneMapped: false }),
    );
    this.fade.renderOrder = 99;
    this.camera.add(this.fade);

    // pointer rays and a cursor dot
    for (let i = 0; i < 2; i++) {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
      const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x7ff6ff, transparent: true, opacity: 0.75, fog: false, toneMapped: false }));
      line.visible = false;
      line.matrixAutoUpdate = false;
      this.rig.add(line);
      this.rays.push(line);
      const spheres = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.0085, 8, 6),
        new THREE.MeshBasicMaterial({ color: i === 0 ? 0x9ff9ff : 0xffb3ec, fog: false, toneMapped: false }),
        25,
      );
      spheres.visible = false;
      spheres.frustumCulled = false;
      this.rig.add(spheres);
      this.handSpheres.push(spheres);
    }
    this.cursor = new THREE.Mesh(
      new THREE.CircleGeometry(0.008, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false, depthTest: false }),
    );
    this.cursor.renderOrder = 30;
    this.cursor.visible = false;
    this.rig.add(this.cursor);

    // cabinet controls for hands: flipper buttons on the sides, a plunger knob at the front right, an optional console
    const accent = new THREE.Color(0x7ff6ff);
    const dark = new THREE.MeshStandardMaterial({ color: 0x11131c, roughness: 0.5, metalness: 0.6 });
    this.deckBody = new THREE.Mesh(new THREE.BoxGeometry(1, 0.07, 0.14), dark);
    this.deckPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1, 16), dark);
    this.deck.add(this.deckBody, this.deckPost);
    const btnGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.016, 24);
    btnGeo.rotateZ(Math.PI / 2);
    const mk = (side: Side) => {
      const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: accent, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.2 });
      const b = new THREE.Mesh(btnGeo, m);
      b.name = `xr-flip-${side}`;
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.023, 0.004, 8, 24), new THREE.MeshStandardMaterial({ color: 0xd8dde6, metalness: 0.9, roughness: 0.2 }));
      bezel.rotation.y = Math.PI / 2;
      bezel.position.x = side === 'left' ? 0.004 : -0.004;
      b.add(bezel);
      this.deck.add(b);
      return { b, m };
    };
    const L = mk('left');
    const R = mk('right');
    this.flipBtns = { left: L.b, right: R.b };
    this.flipBtnMats = { left: L.m, right: R.m };
    this.knob = new THREE.Group();
    this.knob.name = 'xr-plunger-knob';
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 12), new THREE.MeshStandardMaterial({ color: 0xe8edf5, metalness: 0.95, roughness: 0.15 }));
    rod.rotation.x = Math.PI / 2;
    rod.position.z = -0.04;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.021, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff3b7a, emissive: 0xff3b7a, emissiveIntensity: 0.25, roughness: 0.25, metalness: 0.3 }));
    ball.position.z = 0.025;
    this.knob.add(rod, ball);
    this.deck.add(this.knob);
    this.stripCanvas = document.createElement('canvas');
    this.stripCanvas.width = 1024;
    this.stripCanvas.height = 205;
    this.stripCtx = this.stripCanvas.getContext('2d')!;
    this.stripTex = new THREE.CanvasTexture(this.stripCanvas);
    this.stripTex.colorSpace = THREE.SRGBColorSpace;
    this.stripTex.anisotropy = 4;
    this.strip = new THREE.Mesh(
      new THREE.PlaneGeometry(XRKit.STRIP_W, XRKit.STRIP_H),
      new THREE.MeshBasicMaterial({ map: this.stripTex, transparent: true, toneMapped: false, fog: false }),
    );
    this.strip.name = 'xr-glance-strip';
    this.strip.renderOrder = 21;
    this.strip.visible = false;
    this.rig.add(this.strip);
    this.deck.visible = false;
    this.rig.add(this.deck);

    this.buildStand();
    this.addEnterButton();
    if (/[?&]xrtest\b/.test(location.search)) (window as unknown as { __xrkit: XRKit }).__xrkit = this;
  }

  private standParts: THREE.Object3D[] = [];
  private buildStand(): void {
    const room = this.h.room;
    const st = room?.stand;
    if (!room || !st) return;
    const f = this.h.playfield.frontCenter;
    const floorY = f.y - room.floorDepth;
    const table = room.table;
    table.updateMatrixWorld(true);
    const e = table.matrixWorld.elements;
    const size = st.legSize ?? this.h.playfield.width * 0.045;
    const mat = new THREE.MeshStandardMaterial({ color: st.legColor ?? 0x2f2a27, roughness: 0.42, metalness: 0.72 });
    const geo = new THREE.BoxGeometry(size, 1, size);
    room.legs = room.legs ?? [];
    for (const [x, z] of st.corners) {
      const floorLocal = (floorY - e[1] * x - e[9] * z - e[13]) / e[5];
      const hgt = st.topY - floorLocal;
      const leg = new THREE.Mesh(geo, mat);
      leg.name = 'xr-stand-leg';
      leg.scale.y = hgt;
      leg.position.set(x, st.topY - hgt / 2, z);
      leg.castShadow = true;
      leg.visible = false;
      table.add(leg);
      room.legs.push({ mesh: leg, topY: st.topY });
      this.standParts.push(leg);
    }
    if (st.floorColor !== undefined) {
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(this.h.playfield.width * 16, 64),
        new THREE.MeshStandardMaterial({ color: st.floorColor, roughness: 0.94, metalness: 0.04 }),
      );
      floor.name = 'xr-stand-floor';
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(f.x, floorY, f.z);
      floor.receiveShadow = true;
      floor.visible = false;
      this.h.scene.add(floor);
      this.standParts.push(floor);
    }
  }

  private slab: THREE.Mesh | null = null;
  private buildSlab(): void {
    const room = this.h.room;
    const sl = room?.stand?.slab;
    if (!room || !sl || this.slab) return;
    const table = room.table;
    table.updateMatrixWorld(true);
    // the table's footprint in its own frame (scenery included, VR-only parts left out)
    const inv = new THREE.Matrix4().copy(table.matrixWorld).invert();
    const box = new THREE.Box3();
    const tmp = new THREE.Box3();
    table.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.geometry || this.standParts.includes(o) || !o.visible) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      tmp.copy(m.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      if (tmp.max.y < sl.topY - 0.5 || !isFinite(tmp.min.x)) return; // things below the plinth top don't widen it
      box.union(tmp);
    });
    if (box.isEmpty()) return;
    const front = table.worldToLocal(this.h.playfield.frontCenter.clone()).z;
    const minZ = box.min.z;
    const maxZ = Math.min(box.max.z, front) - 0.02;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: sl.color ?? 0x24201e, roughness: 0.86, metalness: 0.08 });
    const slab = new THREE.Mesh(geo, mat);
    slab.name = 'xr-stand-slab';
    slab.receiveShadow = true;
    slab.scale.set(box.max.x - box.min.x, 1, maxZ - minZ);
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (minZ + maxZ) / 2;
    const f = this.h.playfield.frontCenter;
    const floorY = f.y - room.floorDepth;
    const e = table.matrixWorld.elements;
    const floorLocal = (floorY - e[1] * cx - e[9] * cz - e[13]) / e[5];
    const hgt = sl.topY - floorLocal;
    slab.scale.y = hgt;
    slab.position.set(cx, sl.topY - hgt / 2, cz);
    table.add(slab);
    room.legs = room.legs ?? [];
    room.legs.push({ mesh: slab, topY: sl.topY });
    this.standParts.push(slab);
    this.slab = slab;
  }

  get active(): boolean {
    return this.session !== null;
  }

  get stanceName(): string {
    return this.h.stances[this.stanceIndex]?.name ?? '';
  }

  /** Render one frame: the table calls this in place of its composer while a session is active. */
  render(): void {
    this.h.renderer.render(this.h.scene, this.camera);
  }

  // ------------------------------------------------------------------ entering and leaving
  private async addEnterButton(): Promise<void> {
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    if (!xr) return;
    let ok = false;
    try {
      ok = await xr.isSessionSupported('immersive-vr');
    } catch {
      ok = false;
    }
    if (!ok) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'ENTER VR';
    b.setAttribute('aria-label', 'Play this table in VR');
    b.style.cssText =
      'position:fixed;right:14px;bottom:14px;z-index:9999;padding:12px 18px;border-radius:10px;border:2px solid #7ff6ff;' +
      'background:rgba(6,10,24,.86);color:#7ff6ff;font:700 15px/1 system-ui,sans-serif;letter-spacing:.12em;cursor:pointer;' +
      'box-shadow:0 0 16px rgba(127,246,255,.45)';
    b.onclick = () => (this.session ? this.session.end() : this.enter());
    document.body.appendChild(b);
    this.button = b;

    const params = new URLSearchParams(location.search);
    if (params.get('from') === 'arcade') this.addArcadeLink();
    // Arriving from the arcade in a headset: a big prompt (one pinch or tap goes back into VR), and where the
    // browser can (Quest Browser), it offers the session itself.
    if (params.get('vr') === '1') {
      this.showBigPrompt();
      const offer = (xr as XRSystem & { offerSession?: (m: XRSessionMode, i?: XRSessionInit) => Promise<XRSession> }).offerSession;
      if (offer) {
        offer
          .call(xr, 'immersive-vr', XRKit.SESSION_INIT)
          .then((session) => (this.session ? session.end() : this.begin(session)))
          .catch(() => {
            /* the player chose the big button, or the browser declined the offer */
          });
      }
    }
  }

  private bigPrompt: HTMLDivElement | null = null;
  private showBigPrompt(): void {
    const title = document.title.split(/[—|-]/)[0].trim() || 'this table';
    const d = document.createElement('div');
    d.setAttribute('role', 'dialog');
    d.setAttribute('aria-label', `Play ${title} in VR`);
    d.style.cssText =
      'position:fixed;inset:0;z-index:10000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;' +
      'background:rgba(4,6,16,.78);backdrop-filter:blur(4px);font:600 16px/1.4 system-ui,sans-serif;color:#dff;text-align:center';
    const go = document.createElement('button');
    go.type = 'button';
    go.textContent = `ENTER VR · ${title.toUpperCase()}`;
    go.style.cssText =
      'min-width:min(80vw,520px);padding:28px 36px;border-radius:22px;border:3px solid #7ff6ff;background:rgba(10,18,40,.95);color:#7ff6ff;' +
      'font:800 clamp(20px,4vw,34px)/1.1 system-ui,sans-serif;letter-spacing:.08em;cursor:pointer;box-shadow:0 0 40px rgba(127,246,255,.5)';
    go.onclick = () => void this.enter();
    const hint = document.createElement('div');
    hint.textContent = 'Pinch or tap to play in your headset. Hands: press the side buttons to flip, pull the knob to launch.';
    hint.style.cssText = 'max-width:min(80vw,520px);opacity:.85';
    const flat = document.createElement('button');
    flat.type = 'button';
    flat.textContent = 'Play on the screen instead';
    flat.style.cssText = 'background:none;border:0;color:#9fd;text-decoration:underline;font:600 15px system-ui,sans-serif;cursor:pointer';
    flat.onclick = () => this.hideBigPrompt();
    d.append(go, hint, flat);
    document.body.appendChild(d);
    this.bigPrompt = d;
  }
  private hideBigPrompt(): void {
    this.bigPrompt?.remove();
    this.bigPrompt = null;
  }
  /** opened from Evo's Arcade: a way back on the flat page */
  private addArcadeLink(): void {
    const a = document.createElement('a');
    a.href = new URL('../../?vr=1', location.href).href;
    a.textContent = '◀ ARCADE';
    a.setAttribute('aria-label', "Back to Evo's Arcade");
    a.style.cssText =
      'position:fixed;left:14px;bottom:14px;z-index:9999;padding:12px 16px;border-radius:10px;border:2px solid #ffd400;' +
      'background:rgba(6,10,24,.86);color:#ffd400;font:700 15px/1 system-ui,sans-serif;letter-spacing:.1em;text-decoration:none';
    document.body.appendChild(a);
  }

  async enter(): Promise<void> {
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    if (!xr || this.session) return;
    const session = await xr.requestSession('immersive-vr', XRKit.SESSION_INIT);
    await this.begin(session);
  }

  private static SESSION_INIT: XRSessionInit = { optionalFeatures: ['local-floor', 'hand-tracking'] };

  private async begin(session: XRSession): Promise<void> {
    this.hideBigPrompt();
    const r = this.h.renderer;
    r.xr.enabled = true;
    r.xr.setReferenceSpaceType('local-floor');
    r.xr.setFramebufferScaleFactor(1);
    await r.xr.setSession(session);
    try {
      r.xr.setFoveation(1);
    } catch {
      /* not every runtime has foveation */
    }
    this.session = session;
    this.softenPoints(true);
    this.wrapBackground(true);
    // two eyes at 72-90 fps: refresh the shadow map every 4th frame rather than every frame
    this.shadowAuto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    this.rig.visible = true;
    this.deck.visible = true;
    this.strip.visible = true;
    this.buildSlab();
    for (const o of this.standParts) o.visible = true;
    this.applyStance(this.stanceIndex);
    session.addEventListener('end', () => this.onEnd());
    session.addEventListener('selectstart', (e) => this.onSelect(e as XRInputSourceEvent, true));
    session.addEventListener('selectend', (e) => this.onSelect(e as XRInputSourceEvent, false));
    session.addEventListener('squeezestart', (e) => this.onSqueeze(e as XRInputSourceEvent, true));
    session.addEventListener('squeezeend', (e) => this.onSqueeze(e as XRInputSourceEvent, false));
    if (this.button) this.button.textContent = 'EXIT VR';
    this.h.onActiveChange?.(true);
  }

  private onEnd(): void {
    this.session = null;
    this.fitRoom(null);
    this.wrapBackground(false);
    this.rig.visible = false;
    this.h.renderer.xr.enabled = false;
    this.h.renderer.shadowMap.autoUpdate = this.shadowAuto;
    this.softenPoints(false);
    for (const side of ['left', 'right'] as Side[]) this.h.flipper(side, false);
    if (this.launchHeld) this.h.plunger(false);
    this.launchHeld = false;
    if (this.knobGrab) {
      this.knobGrab = null;
      if (this.h.plungerFire) this.h.plungerPull?.(null);
      else this.h.plunger(false);
    }
    for (const side of ['left', 'right'] as Side[]) {
      this.flipPressed[side] = false;
      this.flipHolds[side].clear();
    }
    this.closedBefore.clear();
    this.handState.clear();
    this.deck.visible = false;
    this.strip.visible = false;
    for (const o of this.standParts) o.visible = false;
    this.flipping.clear();
    this.pressedButton.clear();
    if (this.button) this.button.textContent = 'ENTER VR';
    this.h.onActiveChange?.(false);
  }

  // ------------------------------------------------------------------ stances
  cycleStance(): void {
    this.pendingStance = (this.stanceIndex + 1) % this.h.stances.length;
    this.fadeTarget = 1;
  }

  private applyStance(i: number): void {
    const s = this.h.stances[i];
    if (!s) return;
    this.stanceIndex = i;
    const unitsPerM = this.h.playfield.width / s.playfieldWidthM;
    const f = this.h.playfield.frontCenter;
    const toward = (this.h.playfield.towardPlayer ?? new THREE.Vector3(0, 0, 1)).clone().setY(0).normalize();
    this.rig.scale.setScalar(unitsPerM);
    // the player faces the table: rig -Z (forward) points away from the player toward the table
    this.rig.rotation.set(0, Math.atan2(toward.x, toward.z), 0);
    const frontH = Math.max(0.3, s.frontHeightM + this.heightOffsetM);
    this.rig.position.set(
      f.x + toward.x * s.standM * unitsPerM,
      f.y - frontH * unitsPerM,
      f.z + toward.z * s.standM * unitsPerM,
    );
    // the score panel floats beside the table's left edge, a little above it, turned toward the player
    const lengthM = (this.h.playfield.length ?? this.h.playfield.width * 1.7) / unitsPerM;
    const px = -(s.playfieldWidthM / 2 + 0.3);
    const pz = -(s.standM + Math.min(lengthM * 0.4, 0.75));
    this.panel.position.set(px, Math.max(frontH + 0.4, 1.1), pz);
    this.panel.rotation.set(-0.12, Math.atan2(-px, -pz) * 0.85, 0, 'YXZ');
    this.panel.scale.setScalar(Math.min(1.6, Math.max(1, Math.hypot(px, pz) / 0.9)));
    this.placeDeck(s, frontH);
    this.rig.updateMatrixWorld(true);
    this.fitRoom(f.y - frontH * unitsPerM);
    s.apply?.();
    this.lastHudKey = '';
  }

  private roomOrig = new Map<THREE.Object3D, { p: THREE.Vector3; s: THREE.Vector3 }>();
  private legOrig = new Map<THREE.Object3D, { y: number; sy: number; h: number }>();
  private fogDensity = -1;

  /** Scale the room about the table so its floor lands at floorY (world units); stretch the legs to meet it. */
  private fitRoom(floorY: number | null): void {
    const room = this.h.room;
    if (!room) return;
    const f = this.h.playfield.frontCenter;
    const origFloor = f.y - room.floorDepth;
    const k = floorY === null ? 1 : (f.y - floorY) / room.floorDepth;
    const pivot = new THREE.Vector3(f.x, f.y, room.table.position.z);
    const objs = room.objects
      ? room.objects()
      : this.h.scene.children.filter((o) => !(o as THREE.Light).isLight && o !== room.table && o !== this.rig);
    for (const o of objs) {
      let orig = this.roomOrig.get(o);
      if (!orig) {
        orig = { p: o.position.clone(), s: o.scale.clone() };
        this.roomOrig.set(o, orig);
      }
      o.position.copy(orig.p).sub(pivot).multiplyScalar(k).add(pivot);
      o.scale.copy(orig.s).multiplyScalar(k);
    }
    const newFloor = f.y - room.floorDepth * k;
    for (const { mesh, topY } of room.legs ?? []) {
      let lo = this.legOrig.get(mesh);
      if (!lo) {
        lo = { y: mesh.position.y, sy: mesh.scale.y, h: 0 };
        this.legOrig.set(mesh, lo);
      }
      // a world height, written in the leg's parent frame at the leg's own x, z (tables are tilted a few degrees)
      const parent = mesh.parent;
      let floorLocal = (wy: number) => wy;
      if (parent) {
        parent.updateMatrixWorld(true);
        const e = parent.matrixWorld.elements;
        floorLocal = (wy: number) => (wy - e[1] * mesh.position.x - e[9] * mesh.position.z - e[13]) / e[5];
      }
      // the original leg spans topY .. the original floor; keep its top and reach the new floor
      const want = topY - floorLocal(newFloor);
      const had = topY - floorLocal(origFloor);
      mesh.scale.y = lo.sy * (want / had);
      mesh.position.y = topY - (topY - lo.y) * (want / had);
    }
    const fog = this.h.scene.fog as THREE.FogExp2 | null;
    if (fog && 'density' in fog) {
      if (this.fogDensity < 0) this.fogDensity = fog.density;
      fog.density = this.fogDensity / k;
    }
  }

  // ------------------------------------------------------------------ cabinet controls for hands
  /**
   * At a real-size cabinet the flipper buttons sit on the cabinet's sides and the knob on its front, like a real
   * machine. On bigger views the table is too wide to reach both sides, so the same controls stand on a small console
   * in front of the player at hand height.
   */
  private placeDeck(s: XRStance, frontH: number): void {
    const unitsPerM = this.h.playfield.width / s.playfieldWidthM;
    const cabHalf = this.h.playfield.cabinetWidth ? this.h.playfield.cabinetWidth / 2 / unitsPerM : s.playfieldWidthM / 2 + 0.035;
    const onCabinet = cabHalf <= 0.5 && frontH >= 0.75 && frontH <= 1.1;
    if (onCabinet) {
      this.deckW = 2 * cabHalf; // the cabinet's outer sides
      this.deck.position.set(0, frontH - 0.05, -(s.standM + 0.09));
      this.knobFaceZ = 0.09; // the cabinet's front face, from the deck's centre
      this.deckBody.visible = false;
      this.deckPost.visible = false;
    } else {
      this.deckW = 0.6;
      const y = Math.min(1.0, Math.max(0.86, frontH - 0.02));
      // within arm's reach, even when the table itself stands further off
      this.deck.position.set(0, y, -Math.max(0.18, Math.min(s.standM - 0.1, 0.4)));
      this.knobFaceZ = 0.07;
      this.deckBody.visible = true;
      this.deckBody.scale.set(this.deckW, 1, 1);
      this.deckPost.visible = true;
      this.deckPost.scale.set(1, y, 1);
      this.deckPost.position.set(0, -y / 2, 0);
    }
    this.flipBtns.left.position.set(-this.deckW / 2 - 0.006, 0, 0);
    this.flipBtns.right.position.set(this.deckW / 2 + 0.006, 0, 0);
    this.knobRest.set(this.deckW / 2 - 0.07, onCabinet ? -0.05 : -0.005, this.knobFaceZ + 0.04);
    this.knob.position.copy(this.knobRest);

    // the glance strip floats just over the apron, between the front rail and the flippers' tips, tilted toward the
    // eyes: where the eyes rest during play, and below the sightline to the flippers. It is text only, with no card
    // behind it, so the table's own art and front plate stay in view.
    // On the bigger views the table's front wall would hide the apron, and the side panel already sits inside the
    // design area, so there the strip lies on the console instead.
    const eyeY = 1.6;
    const lengthM2 = (this.h.playfield.length ?? this.h.playfield.width * 1.7) / unitsPerM;
    if (onCabinet) this.strip.position.set(0, frontH + 0.03, -(s.standM + Math.min(0.08, lengthM2 * 0.065)));
    else this.strip.position.copy(this.deck.position).add(new THREE.Vector3(0, 0.05, 0));
    const dist = Math.hypot(eyeY - this.strip.position.y, this.strip.position.z);
    this.strip.scale.setScalar(Math.min(1.6, Math.max(1, dist / 0.75)));
    this.strip.rotation.set(-Math.atan2(eyeY - this.strip.position.y, -this.strip.position.z), 0, 0);
  }

  private static TIP_JOINTS = ['thumb-tip', 'index-finger-tip', 'middle-finger-tip', 'ring-finger-tip'];

  /** fingertips, pinch point and palm of each tracked hand, rig-local metres */
  private readHand(src: XRInputSource, frame: XRFrame, ref: XRReferenceSpace, dt: number): void {
    const hand = src.hand!;
    const get = (name: string) => {
      const space = hand.get(name as XRHandJoint);
      const jp = space ? frame.getJointPose?.(space, ref) : null;
      return jp ? new THREE.Vector3(jp.transform.position.x, jp.transform.position.y, jp.transform.position.z) : null;
    };
    const tips = XRKit.TIP_JOINTS.map(get).filter((v): v is THREE.Vector3 => !!v);
    const thumb = get('thumb-tip');
    const index = get('index-finger-tip');
    const palm = get('middle-finger-metacarpal') ?? get('wrist');
    let st = this.handState.get(src);
    if (!st) {
      st = { tips: [], pinch: null, palm: null, open: false, palmPrev: null, vz: 0, vy: 0, closed: false, strikeLow: null, strikeAt: 0 };
      this.handState.set(src, st);
    }
    st.tips = tips;
    st.pinch = thumb && index ? thumb.clone().add(index).multiplyScalar(0.5) : null;
    st.open = !!(thumb && index && thumb.distanceTo(index) > 0.05);
    if (palm && st.palmPrev && dt > 0) {
      const vz = (palm.z - st.palmPrev.z) / dt;
      const vy = (palm.y - st.palmPrev.y) / dt;
      st.vz = st.vz * 0.4 + vz * 0.6; // light smoothing against tracking jitter
      st.vy = st.vy * 0.4 + vy * 0.6;
    }
    // a closed hand: the middle three fingertips curled in near the palm, or thumb and index together
    if (palm) {
      const fingers = ['index-finger-tip', 'middle-finger-tip', 'ring-finger-tip'].map(get).filter((v): v is THREE.Vector3 => !!v);
      const curl = fingers.length ? fingers.reduce((t, f) => t + f.distanceTo(palm), 0) / fingers.length : 1;
      const pinchGap = thumb && index ? thumb.distanceTo(index) : 1;
      if (!st.closed && (curl < 0.07 || pinchGap < 0.022)) st.closed = true;
      else if (st.closed && curl > 0.085 && pinchGap > 0.04) st.closed = false;
    }
    if (dt > 0) st.palmPrev = palm ? palm.clone() : null;
    st.palm = palm;
  }

  /** a point in rig-local metres, in the deck's frame (the deck is never rotated) */
  private toDeck(p: THREE.Vector3): THREE.Vector3 {
    return p.clone().sub(this.deck.position);
  }

  /** Flipper buttons: any fingertip pushed into a side button holds that flipper. */
  private updateFlipButtons(): void {
    const half = this.deckW / 2;
    for (const side of ['left', 'right'] as Side[]) {
      const sign = side === 'left' ? -1 : 1;
      let pressed = false;
      let near = false;
      for (const st of this.handState.values()) {
        for (const tip of st.tips) {
          const d = this.toDeck(tip);
          const out = sign * d.x - half; // how far outside the side surface the tip is
          const onFace = Math.abs(d.y) < 0.034 && Math.abs(d.z) < 0.04;
          if (!onFace) continue;
          if (out < 0.06) near = true;
          // press when the tip reaches the button face; hold until it backs off 2 cm (no flicker)
          if (out < (this.flipPressed[side] ? 0.022 : 0.008) && out > -0.08) pressed = true;
        }
      }
      if (pressed !== this.flipPressed[side]) {
        this.flipPressed[side] = pressed;
        this.setFlip(side, 'button', pressed);
        if (pressed) this.stats.buttonFlips[side]++;
      }
      const b = this.flipBtns[side];
      b.position.x = sign * (half + (pressed ? 0.001 : 0.006));
      this.flipBtnMats[side].emissiveIntensity = pressed ? 1.6 : near ? 0.8 : 0.35;
    }
  }

  /** A flipper is up while anything holds it: a controller trigger, a side button or a hand strike. */
  private setFlip(side: Side, source: string, down: boolean): void {
    const holds = this.flipHolds[side];
    const was = holds.size > 0;
    if (down) holds.add(source);
    else holds.delete(source);
    const now = holds.size > 0;
    if (now === was) return;
    this.h.flipper(side, now);
    if (now) this.haptic('flipper_press', 1, side);
  }

  private static STRIKE_SPEED = 0.9; // m/s downward: a quick tap of the hand, not a swing
  private static STRIKE_RELEASE = 0.04; // lift the hand 4 cm from its lowest point to drop the flipper

  /**
   * Strike to flip: a quick downward tap of a hand flips that side's flipper, wherever the hand is (so it works
   * with the hand out of view on narrow-view glasses). The flipper stays up while the hand stays low and drops
   * when the hand lifts, so the ball can be cradled. Small, fast motions only: a slow lowering of the hands, a
   * forward shove or a hand holding the knob never flips.
   */
  private updateStrikes(): void {
    const now = performance.now();
    for (const [src, st] of this.handState) {
      const side = this.handed(src);
      const key = `strike-${src.handedness}`;
      const p = st.palm;
      if (!p || this.knobGrab?.src === src) {
        if (st.strikeLow !== null) {
          st.strikeLow = null;
          this.setFlip(side, key, false);
        }
        continue;
      }
      if (st.strikeLow === null) {
        const down = -st.vy;
        if (down > XRKit.STRIKE_SPEED && down > Math.abs(st.vz) * 1.3 && now - st.strikeAt > 120) {
          st.strikeLow = p.y;
          st.strikeAt = now;
          this.stats.strikes[side]++;
          this.setFlip(side, key, true);
        }
      } else {
        st.strikeLow = Math.min(st.strikeLow, p.y);
        if (p.y > st.strikeLow + XRKit.STRIKE_RELEASE || st.vy > 0.5) {
          st.strikeLow = null;
          st.strikeAt = now;
          this.setFlip(side, key, false);
        }
      }
    }
  }

  /** Plunger knob: close a hand around it to take hold, draw back toward you, open the hand to fire. */
  private knobPoint(st: HandTrack): THREE.Vector3 | null {
    return st.palm ?? st.pinch;
  }
  private updateKnobGrab(): void {
    const k = this.deck.position.clone().add(this.knobRest);
    k.z += 0.025;
    for (const [src, st] of this.handState) {
      const was = this.closedBefore.get(src) ?? false;
      this.closedBefore.set(src, st.closed);
      if (this.knobGrab?.src === src) {
        if (!st.closed) this.releaseKnob(src);
        continue;
      }
      if (!st.closed || was || this.knobGrab) continue; // only the moment the hand closes
      // the palm, the pinch point or a fingertip within 10 cm of the knob (nothing else is that close)
      const pts = [st.palm, st.pinch, ...st.tips].filter((v): v is THREE.Vector3 => !!v);
      if (!pts.length || Math.min(...pts.map((q) => q.distanceTo(k))) > 0.1) continue;
      if (!this.h.hud().playing) {
        this.h.start(1);
        continue;
      }
      const at = this.knobPoint(st)!;
      this.knobGrab = { src, startZ: at.z, pull: 0 };
      if (!this.h.plungerFire) this.h.plunger(true);
    }
  }
  private closedBefore = new Map<XRInputSource, boolean>();

  private releaseKnob(src: XRInputSource): boolean {
    const g = this.knobGrab;
    if (!g || g.src !== src) return false;
    this.knobGrab = null;
    this.knobSpring = g.pull;
    if (this.h.plungerFire) {
      if (g.pull > 0.08) {
        this.h.plungerFire(g.pull);
        this.stats.knobFires++;
        this.stats.lastPower = g.pull;
      }
      else this.h.plungerPull?.(null);
    } else {
      this.h.plunger(false);
    }
    return true;
  }

  private static PULL_M = 0.1; // a full pull is 10 cm, about a real plunger's stroke

  private updateKnob(dt: number): void {
    const g = this.knobGrab;
    if (g) {
      const st = this.handState.get(g.src);
      const at = st ? this.knobPoint(st) : null;
      if (at) {
        g.pull = Math.max(0, Math.min(1, (at.z - g.startZ) / XRKit.PULL_M));
        this.h.plungerPull?.(g.pull);
      }
      this.knob.position.z = this.knobRest.z + g.pull * XRKit.PULL_M;
    } else if (this.knobSpring > 0) {
      // the spring snaps the knob home
      this.knobSpring = Math.max(0, this.knobSpring - dt * 12);
      this.knob.position.z = this.knobRest.z + this.knobSpring * XRKit.PULL_M;
    }
  }

  /** Palm shove: an open hand pushed quickly into the cabinet's front nudges the table (tilt rules still apply). */
  private updateShove(dt: number): void {
    this.shoveCooldown = Math.max(0, this.shoveCooldown - dt);
    const s = this.h.stances[this.stanceIndex];
    if (!s || this.shoveCooldown > 0) return;
    const frontH = Math.max(0.3, s.frontHeightM + this.heightOffsetM);
    const halfW = Math.min(s.playfieldWidthM / 2, 0.7) + 0.08;
    for (const [src, st] of this.handState) {
      if (!st.palm || !st.open || this.knobGrab?.src === src) continue;
      const p = st.palm;
      const atFront = p.z < -(s.standM - 0.14) && p.z > -(s.standM + 0.1) && p.y > frontH - 0.3 && p.y < frontH + 0.12 && Math.abs(p.x) < halfW;
      const atDeck = this.deckBody.visible && Math.abs(p.x) < this.deckW / 2 + 0.05 && Math.abs(p.y - this.deck.position.y) < 0.15 && Math.abs(p.z - this.deck.position.z) < 0.16;
      if ((atFront || atDeck) && st.vz < -1.1) {
        this.shoveCooldown = 0.7;
        this.stats.shoves++;
        this.h.nudge();
        return;
      }
    }
  }

  // ------------------------------------------------------------------ input
  private handed(src: XRInputSource): Side {
    return src.handedness === 'left' ? 'left' : 'right';
  }

  private onSelect(e: XRInputSourceEvent, down: boolean): void {
    const src = e.inputSource;
    if (src.hand) {
      // hands: a pinch only presses panel buttons; flips come from strikes and the side buttons, the knob from a grab
      if (down) {
        const hit = this.panelHit(e.frame, src);
        if (hit) {
          this.pressedButton.set(src, hit);
          this.pressPanel(hit, true);
        }
      } else {
        const b = this.pressedButton.get(src);
        if (b) {
          this.pressedButton.delete(src);
          this.pressPanel(b, false);
        }
      }
      return;
    }
    if (down) {
      const hit = this.panelHit(e.frame, src);
      if (hit) {
        this.pressedButton.set(src, hit);
        this.pressPanel(hit, true);
        return;
      }
      const side = this.handed(src);
      this.flipping.set(src, side);
      this.setFlip(side, `trigger-${src.handedness}`, true);
    } else {
      const b = this.pressedButton.get(src);
      if (b) {
        this.pressedButton.delete(src);
        this.pressPanel(b, false);
        return;
      }
      const side = this.flipping.get(src);
      if (side) {
        this.flipping.delete(src);
        this.setFlip(side, `trigger-${src.handedness}`, false);
      }
    }
  }

  private onSqueeze(e: XRInputSourceEvent, down: boolean): void {
    if (e.inputSource.hand) return; // hands use the knob and the palm shove
    if (this.handed(e.inputSource) === 'right') {
      this.launch(down);
    } else if (down) {
      this.h.nudge();
    }
  }

  private launch(down: boolean): void {
    if (down) {
      if (!this.h.hud().playing) {
        this.h.start(1);
        return;
      }
      this.launchHeld = true;
      this.h.plunger(true);
    } else if (this.launchHeld) {
      this.launchHeld = false;
      this.h.plunger(false);
    }
  }

  private pressPanel(id: string, down: boolean): void {
    if (id === 'launch') {
      this.launch(down);
      return;
    }
    if (!down) return;
    if (id === 'start1') this.h.start(1);
    else if (id === 'start2') this.h.start(2);
    else if (id === 'nudge') this.h.nudge();
    else if (id === 'rumble') this.cycleRumble();
    else if (id === 'view') this.cycleStance();
    else if (id === 'exit') this.session?.end();
    this.lastHudKey = '';
  }

  /** A/X: start or launch; B/Y: switch view; thumbstick press: back to your spot in this view. */
  private pollButtons(): void {
    if (!this.session) return;
    for (const src of this.session.inputSources) {
      const gp = src.gamepad;
      if (!gp || src.hand) continue;
      const now = gp.buttons.map((b) => b.pressed);
      const prev = this.prevButtons.get(src) ?? [];
      const edge = (i: number) => now[i] && !prev[i];
      const release = (i: number) => !now[i] && prev[i];
      if (edge(BTN.a)) this.launch(true);
      if (release(BTN.a)) this.launch(false);
      if (edge(BTN.b)) this.cycleStance();
      if (edge(BTN.thumbstick)) {
        this.heightOffsetM = 0;
        this.applyStance(this.stanceIndex);
      }
      // left thumbstick up / down: raise or lower the table in 5 cm steps (for seated play or tall players)
      if (src.handedness === 'left') {
        const y = gp.axes[3] ?? 0;
        const tilted = Math.abs(y) > 0.7;
        if (tilted && !this.stickTilted) {
          this.heightOffsetM = Math.max(-0.45, Math.min(0.45, this.heightOffsetM + (y < 0 ? 0.05 : -0.05)));
          this.applyStance(this.stanceIndex);
        }
        this.stickTilted = tilted;
      }
      this.prevButtons.set(src, now);
    }
  }

  /**
   * Square point sprites (dust motes, stars, rain drawn as THREE.Points without a texture) read as floating squares
   * once your head is among them, so in VR they get a soft round dot at half size; restored on exit.
   */
  private pointsOrig = new Map<THREE.PointsMaterial, { size: number; map: THREE.Texture | null; depthWrite: boolean; transparent: boolean }>();
  private dotTex: THREE.Texture | null = null;
  private softenPoints(on: boolean): void {
    if (!on) {
      for (const [m, o] of this.pointsOrig) {
        m.size = o.size;
        m.map = o.map;
        m.depthWrite = o.depthWrite;
        m.transparent = o.transparent;
        m.needsUpdate = true;
      }
      this.pointsOrig.clear();
      return;
    }
    if (!this.dotTex) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d')!;
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      this.dotTex = new THREE.CanvasTexture(c);
      this.dotTex.colorSpace = THREE.SRGBColorSpace;
    }
    this.h.scene.traverse((o) => {
      const m = (o as THREE.Points).isPoints ? ((o as THREE.Points).material as THREE.PointsMaterial) : null;
      if (!m || !(m as THREE.PointsMaterial).isPointsMaterial || m.map || this.pointsOrig.has(m)) return;
      this.pointsOrig.set(m, { size: m.size, map: m.map, depthWrite: m.depthWrite, transparent: m.transparent });
      m.map = this.dotTex;
      m.size *= 0.5;
      m.transparent = true;
      m.depthWrite = false;
      m.needsUpdate = true;
    });
  }

  /**
   * A flat picture used as scene.background is drawn glued to the screen; in a headset that reads as a picture stuck
   * to your face. In VR it goes on a wide curved wall behind the table instead (part of the room, so it scales with it).
   */
  private bgWall: THREE.Mesh | null = null;
  private bgSaved: THREE.Scene['background'] = null;
  private isFlatPicture(b: THREE.Scene['background']): b is THREE.Texture {
    const t = b as THREE.Texture | null;
    return (
      !!t &&
      (t as THREE.Texture).isTexture === true &&
      !(t as THREE.CubeTexture).isCubeTexture &&
      t.mapping !== THREE.EquirectangularReflectionMapping &&
      t.mapping !== THREE.EquirectangularRefractionMapping
    );
  }
  private wrapBackground(on: boolean): void {
    const scene = this.h.scene;
    if (!on) {
      if (this.bgWall) {
        scene.remove(this.bgWall);
        this.roomOrig.delete(this.bgWall);
        this.bgWall.geometry.dispose();
        (this.bgWall.material as THREE.Material).dispose();
        this.bgWall = null;
        if (scene.background === this.bgColor) scene.background = this.bgSaved;
      }
      return;
    }
    if (!this.isFlatPicture(scene.background)) return;
    const tex = scene.background;
    const p = this.h.playfield;
    const len = p.length ?? p.width * 1.7;
    const toward = (p.towardPlayer ?? new THREE.Vector3(0, 0, 1)).clone().setY(0).normalize();
    const img = tex.image as { width?: number; height?: number } | undefined;
    const aspect = img?.width && img?.height ? img.width / img.height : 16 / 9;
    const radius = len * 2.4;
    const arc = Math.PI * 1.15;
    const height = Math.min(radius * 1.6, (radius * arc) / aspect);
    const geo = new THREE.CylinderGeometry(radius, radius, height, 64, 1, true, Math.PI - arc / 2, arc);
    // seen from inside, a cylinder's texture runs right to left: mirror it back
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false });
    const wall = new THREE.Mesh(geo, mat);
    wall.name = 'xr-background-wall';
    wall.renderOrder = -10;
    const floorY = p.frontCenter.y - (this.h.room?.floorDepth ?? len * 0.2);
    const centre = p.frontCenter.clone().addScaledVector(toward, -len / 2);
    wall.position.set(centre.x, floorY + height / 2 - len * 0.15, centre.z);
    wall.rotation.y = Math.atan2(toward.x, toward.z);
    scene.add(wall);
    this.bgWall = wall;
    this.bgSaved = tex;
    this.bgColor.copy(this.averageColor(tex));
    scene.background = this.bgColor;
  }
  private bgColor = new THREE.Color(0x000000);
  /** the table may swap its backdrop picture mid-game (a new city): keep it on the wall, not on the face */
  private keepBackgroundWrapped(): void {
    const scene = this.h.scene;
    if (!this.bgWall || scene.background === this.bgColor) return;
    if (this.isFlatPicture(scene.background)) {
      (this.bgWall.material as THREE.MeshBasicMaterial).map = scene.background;
      (this.bgWall.material as THREE.MeshBasicMaterial).needsUpdate = true;
      this.bgSaved = scene.background;
      this.bgColor.copy(this.averageColor(scene.background));
      scene.background = this.bgColor;
    }
  }
  /** the picture's top edge colour, for the sky above the curved wall */
  private averageColor(tex: THREE.Texture): THREE.Color {
    const c = new THREE.Color(0x05060c);
    try {
      const img = tex.image as CanvasImageSource & { width: number; height: number };
      if (!img || !img.width) return c;
      const cv = document.createElement('canvas');
      cv.width = 16;
      cv.height = 4;
      const g = cv.getContext('2d')!;
      g.drawImage(img, 0, 0, img.width, Math.max(1, img.height * 0.05), 0, 0, 16, 4);
      const d = g.getImageData(0, 0, 16, 4).data;
      let r = 0, gg = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) {
        r += d[i];
        gg += d[i + 1];
        b += d[i + 2];
      }
      const n = d.length / 4;
      c.setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
    } catch {
      /* a cross-origin picture cannot be read: keep the dark default */
    }
    return c;
  }

  // ------------------------------------------------------------------ rumble
  /** FULL, LOW or OFF; the panel's RUMBLE button cycles it and the choice is remembered on this device */
  private rumbleLevel: 'FULL' | 'LOW' | 'OFF' = (() => {
    try {
      const v = localStorage.getItem('xrkit:rumble');
      return v === 'LOW' || v === 'OFF' ? v : 'FULL';
    } catch {
      return 'FULL';
    }
  })();
  private hapticLast = new Map<XRHapticPattern, number>();
  private hapticBusy: Record<'left' | 'right', { until: number; priority: number }> = {
    left: { until: 0, priority: 0 },
    right: { until: 0, priority: 0 },
  };
  /** counts of rumbles sent, by pattern (for tests) */
  readonly hapticLog: Partial<Record<XRHapticPattern, number>> = {};

  /**
   * Rumble the controllers with one of the shared patterns, only while in VR. intensity scales the strength
   * (0.2..1.25, like Evoland's), side picks a hand. A stronger pattern already playing on a hand is not cut off
   * by a weaker one, and each pattern has a short cooldown so a spinner or a fast bumper rally stays a texture,
   * not a constant buzz.
   */
  haptic(pattern: XRHapticPattern, intensity = 1, side: XRHapticSide = 'both'): void {
    const session = this.session;
    if (!session || this.rumbleLevel === 'OFF') return;
    const def = HAPTICS[pattern];
    if (!def) return;
    const now = performance.now();
    if (now - (this.hapticLast.get(pattern) ?? -1e9) < def.cooldownMs) return;
    this.hapticLast.set(pattern, now);
    const scale = Math.max(0.2, Math.min(1.25, intensity)) * (this.rumbleLevel === 'LOW' ? 0.5 : 1);
    const total = def.steps.reduce((t, [, on, off]) => t + on + off, 0);
    let sent = false;
    for (const src of session.inputSources) {
      if (src.hand || !src.gamepad) continue;
      const hand = src.handedness === 'left' ? 'left' : 'right';
      if (side !== 'both' && side !== hand) continue;
      const busy = this.hapticBusy[hand];
      if (now < busy.until && def.priority < busy.priority) continue;
      busy.until = now + total;
      busy.priority = def.priority;
      sent = true;
      let t = 0;
      for (const [v, on, off] of def.steps) {
        const value = Math.min(1, v * scale);
        if (t === 0) this.pulse(src, value, on);
        else window.setTimeout(() => this.session && this.pulse(src, value, on), t);
        t += on + off;
      }
    }
    if (sent) this.hapticLog[pattern] = (this.hapticLog[pattern] ?? 0) + 1;
  }

  /**
   * Hook a table's own event methods (its sound calls fire at exactly the moments that should rumble) without
   * changing them: each named method still runs as before, then rumbles as mapped while in VR.
   */
  tap(target: object, map: Record<string, XRHapticTap>): void {
    const obj = target as Record<string, unknown>;
    for (const [name, toPattern] of Object.entries(map)) {
      const orig = obj[name];
      if (typeof orig !== 'function') {
        console.warn(`[xrkit] no ${name}() to rumble on`);
        continue;
      }
      obj[name] = (...args: unknown[]) => {
        const out = (orig as (...a: unknown[]) => unknown).apply(target, args);
        if (this.session) {
          try {
            const r = toPattern(...args);
            if (r) {
              if (Array.isArray(r)) this.haptic(r[0], r[1] ?? 1, r[2] ?? 'both');
              else this.haptic(r);
            }
          } catch {
            /* a rumble never breaks the game */
          }
        }
        return out;
      };
    }
  }

  private cycleRumble(): void {
    this.rumbleLevel = this.rumbleLevel === 'FULL' ? 'LOW' : this.rumbleLevel === 'LOW' ? 'OFF' : 'FULL';
    try {
      localStorage.setItem('xrkit:rumble', this.rumbleLevel);
    } catch {
      /* not remembered: fine */
    }
    this.haptic('bumper', 1, 'both'); // a sample of the new level (nothing when OFF)
  }

  /** a short buzz on the controller (no-op for hands and runtimes without haptics) */
  private pulse(src: XRInputSource, strength: number, ms: number): void {
    const act = (src.gamepad as (Gamepad & { hapticActuators?: { pulse?(v: number, d: number): Promise<boolean> }[] }) | undefined)
      ?.hapticActuators?.[0];
    try {
      void act?.pulse?.(strength, ms);
    } catch {
      /* haptics are optional */
    }
  }

  // ------------------------------------------------------------------ the panel
  private panelHit(frame: XRFrame | undefined, src: XRInputSource): string | null {
    const ray = this.rayFor(frame, src);
    if (!ray) return null;
    return this.buttonAt(ray)?.id ?? null;
  }

  private rayFor(frame: XRFrame | undefined, src: XRInputSource): THREE.Ray | null {
    const ref = this.h.renderer.xr.getReferenceSpace();
    if (!frame || !ref) return null;
    const pose = frame.getPose(src.targetRaySpace, ref);
    if (!pose) return null;
    this.tmpM.fromArray(pose.transform.matrix).premultiply(this.rig.matrixWorld);
    const o = new THREE.Vector3().setFromMatrixPosition(this.tmpM);
    const d = new THREE.Vector3(0, 0, -1).transformDirection(this.tmpM);
    return new THREE.Ray(o, d);
  }

  private buttonAt(ray: THREE.Ray): { id: string; point: THREE.Vector3 } | null {
    this.raycaster.ray.copy(ray);
    const sh = this.strip.visible ? this.raycaster.intersectObject(this.strip, false) : [];
    if (sh.length && sh[0].uv) return { id: sh[0].uv.x >= XRKit.STRIP_VIEW_U ? 'view' : '', point: sh[0].point };
    const hits = this.raycaster.intersectObject(this.panel, false);
    if (!hits.length || !hits[0].uv) return null;
    const u = hits[0].uv.x * this.panelCanvas.width;
    const v = (1 - hits[0].uv.y) * this.panelCanvas.height;
    for (const b of this.panelButtons) {
      if (u >= b.x && u <= b.x + b.w && v >= b.y && v <= b.y + b.h) return { id: b.id, point: hits[0].point };
    }
    return { id: '', point: hits[0].point };
  }

  // ------------------------------------------------------------------ every frame (call from the table's loop)
  update(): void {
    if (!this.session) return;
    const frame = this.h.renderer.xr.getFrame();
    const ref = this.h.renderer.xr.getReferenceSpace();
    this.pollButtons();
    this.keepBackgroundWrapped();
    if (++this.shadowFrame % 4 === 0) this.h.renderer.shadowMap.needsUpdate = true;

    // fade through black for stance switches (about a fifth of a second each way, whatever the frame rate)
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - this.lastUpdate) / 1000));
    this.lastUpdate = now;
    this.fadeLevel += (this.fadeTarget - this.fadeLevel) * (1 - Math.exp(-dt * 16));
    if (this.pendingStance >= 0 && this.fadeLevel > 0.96) {
      this.applyStance(this.pendingStance);
      this.pendingStance = -1;
      this.fadeTarget = 0;
    }
    const fm = this.fade.material as THREE.MeshBasicMaterial;
    fm.opacity = this.fadeLevel < 0.01 ? 0 : this.fadeLevel;
    this.fade.visible = fm.opacity > 0;

    // rays, hover, hands and fingertip pokes
    let hover: string | null = null;
    this.cursor.visible = false;
    let i = 0;
    for (const src of this.session.inputSources) {
      if (i > 1) break;
      const line = this.rays[i];
      const spheres = this.handSpheres[i];
      line.visible = false;
      spheres.visible = false;
      if (frame && ref && src.hand) {
        this.readHand(src, frame, ref, dt);
        let n = 0;
        let tip: THREE.Vector3 | null = null;
        for (const [name, space] of src.hand.entries()) {
          const jp = frame.getJointPose?.(space, ref);
          if (!jp) continue;
          this.tmpM.fromArray(jp.transform.matrix);
          spheres.setMatrixAt(n++, this.tmpM);
          if (name === 'index-finger-tip') tip = new THREE.Vector3().setFromMatrixPosition(this.tmpM).applyMatrix4(this.rig.matrixWorld);
        }
        spheres.count = n;
        spheres.instanceMatrix.needsUpdate = true;
        spheres.visible = n > 0;
        if (tip) this.poke(src, tip);
      }
      const ray = this.rayFor(frame ?? undefined, src);
      if (ray) {
        const hit = this.buttonAt(ray);
        const local = this.rig.worldToLocal(ray.origin.clone());
        const dist = hit ? hit.point.distanceTo(ray.origin) / this.rig.scale.x : 0.35;
        const dir = ray.direction.clone().transformDirection(new THREE.Matrix4().copy(this.rig.matrixWorld).invert());
        const end = local.clone().addScaledVector(dir, dist);
        line.geometry.setFromPoints([local, end]);
        line.matrix.identity();
        line.visible = !src.hand || !!hit;
        if (hit) {
          this.cursor.position.copy(this.rig.worldToLocal(hit.point.clone()));
          this.cursor.quaternion.copy(this.panel.quaternion);
          this.cursor.visible = true;
          if (hit.id) hover = hit.id;
        }
      }
      i++;
    }
    for (; i < 2; i++) {
      this.rays[i].visible = false;
      this.handSpheres[i].visible = false;
    }
    // forget hands that are no longer tracked (a hand put down, or swapped for a controller)
    for (const src of [...this.handState.keys()]) {
      if (![...this.session.inputSources].includes(src)) {
        this.releaseKnob(src);
        this.setFlip(this.handed(src), `strike-${src.handedness}`, false);
        this.closedBefore.delete(src);
        this.handState.delete(src);
      }
    }
    this.updateFlipButtons();
    this.updateKnobGrab();
    this.updateStrikes();
    this.updateKnob(dt);
    this.updateShove(dt);
    if (hover !== this.hover) {
      this.hover = hover;
      this.lastHudKey = '';
    }
    const t = performance.now();
    if (t - this.lastHudDraw > 120) {
      this.lastHudDraw = t;
      this.drawPanel();
    }
  }

  /** A fingertip pressed into a panel button presses it (and lifting off releases it). */
  private poke(src: XRInputSource, tipWorld: THREE.Vector3): void {
    const local = this.panel.worldToLocal(tipWorld.clone());
    const key = src.handedness;
    const inside = Math.abs(local.x) < 0.32 && Math.abs(local.y) < 0.24;
    const u = (local.x / 0.64 + 0.5) * this.panelCanvas.width;
    const v = (0.5 - local.y / 0.48) * this.panelCanvas.height;
    const b = inside ? this.panelButtons.find((q) => u >= q.x && u <= q.x + q.w && v >= q.y && v <= q.y + q.h) : undefined;
    const armed = this.pokeArmed.get(key) ?? false;
    const pressing = !!b && local.z < 0.012 && local.z > -0.05;
    if (pressing && !armed) {
      this.pokeArmed.set(key, true);
      this.pressedButton.set(src, b!.id);
      this.pressPanel(b!.id, true);
    } else if (!pressing && armed && local.z > 0.02) {
      this.pokeArmed.set(key, false);
      const id = this.pressedButton.get(src);
      if (id) {
        this.pressedButton.delete(src);
        this.pressPanel(id, false);
      }
    }
  }

  private drawPanel(): void {
    const hud = this.h.hud();
    const key = JSON.stringify(hud) + this.hover + this.stanceIndex + (this.handState.size > 0) + this.rumbleLevel;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    const c = this.panelCtx;
    const W = this.panelCanvas.width;
    const H = this.panelCanvas.height;
    const accent = hud.accent ?? '#7ff6ff';
    const display = this.h.fonts?.display ?? 'system-ui, sans-serif';
    const body = this.h.fonts?.body ?? 'system-ui, sans-serif';
    c.clearRect(0, 0, W, H);
    // glass card
    c.fillStyle = 'rgba(6, 9, 22, 0.88)';
    this.round(c, 8, 8, W - 16, H - 16, 34);
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = accent;
    c.shadowColor = accent;
    c.shadowBlur = 18;
    c.stroke();
    c.shadowBlur = 0;
    c.textBaseline = 'top';
    c.fillStyle = accent;
    c.font = `700 46px ${display}`;
    c.fillText(hud.title, 44, 34);
    c.fillStyle = '#ffffff';
    c.font = `700 92px ${display}`;
    c.fillText(hud.score, 44, 92);
    c.font = `600 34px ${body}`;
    let y = 206;
    for (const l of hud.lines.slice(0, 6)) {
      c.fillStyle = l.color ?? '#cfe6ff';
      c.fillText(this.fit(c, l.text, W - 88), 44, y);
      y += 44;
    }
    if (hud.message) {
      c.fillStyle = '#ffd400';
      c.font = `700 38px ${display}`;
      c.fillText(this.fit(c, hud.message, W - 88), 44, Math.max(y + 6, 478));
    }
    // buttons
    const playing = hud.playing;
    const defs = playing
      ? [
          { id: 'launch', label: 'LAUNCH' },
          { id: 'nudge', label: 'NUDGE' },
          { id: 'view', label: 'VIEW' },
          { id: 'rumble', label: `RUMBLE\n${this.rumbleLevel}` },
          { id: 'exit', label: 'EXIT\nVR' },
        ]
      : [
          { id: 'start1', label: 'START 1P' },
          { id: 'start2', label: '2P' },
          { id: 'view', label: 'VIEW' },
          { id: 'rumble', label: `RUMBLE\n${this.rumbleLevel}` },
          { id: 'exit', label: 'EXIT\nVR' },
        ];
    const bw = (W - 88 - (defs.length - 1) * 16) / defs.length;
    this.panelButtons = defs.map((d, k) => ({ ...d, x: 44 + k * (bw + 16), y: H - 150, w: bw, h: 104 }));
    for (const b of this.panelButtons) {
      const hot = this.hover === b.id;
      c.fillStyle = hot ? accent : 'rgba(255,255,255,0.08)';
      this.round(c, b.x, b.y, b.w, b.h, 20);
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = accent;
      c.stroke();
      c.fillStyle = hot ? '#05070e' : '#ffffff';
      c.font = `700 32px ${display}`;
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      const parts = b.label.split('\n');
      if (parts.length > 1) {
        c.font = `700 26px ${display}`;
        c.fillText(this.fit(c, parts[0], b.w - 14), b.x + b.w / 2, b.y + b.h / 2 - 17);
        c.font = `700 30px ${display}`;
        c.fillText(this.fit(c, parts[1], b.w - 14), b.x + b.w / 2, b.y + b.h / 2 + 19);
      } else c.fillText(this.fit(c, b.label, b.w - 14), b.x + b.w / 2, b.y + b.h / 2);
      c.textAlign = 'left';
      c.textBaseline = 'top';
    }
    c.fillStyle = 'rgba(207,230,255,0.75)';
    c.font = `500 24px ${body}`;
    const help = this.handState.size
      ? 'HANDS: STRIKE DOWN TO FLIP · GRAB AND PULL THE KNOB · PALM-PUSH TO NUDGE'
      : 'TRIGGERS: FLIP   RIGHT GRIP: LAUNCH   LEFT GRIP: NUDGE';
    c.fillText(this.fit(c, `VIEW: ${this.stanceName.toUpperCase()}   ${help}`, W - 88), 44, H - 40);
    this.panelTex.needsUpdate = true;
    this.drawStrip(hud, accent, display, body);
  }

  /** score, ball and the current callout, big enough to read at a glance (about 3° tall text at arm's length) */
  private drawStrip(hud: XRHud, accent: string, display: string, body: string): void {
    const c = this.stripCtx;
    const W = this.stripCanvas.width;
    const H = this.stripCanvas.height;
    const vx = W * XRKit.STRIP_VIEW_U;
    c.clearRect(0, 0, W, H);
    // outlined text, no card: legible over any art without covering it
    const text = (t: string, x: number, y: number, font: string, color: string, maxW: number, align: CanvasTextAlign = 'left') => {
      c.font = font;
      c.textAlign = align;
      const fitted = this.fit(c, t, maxW);
      c.lineJoin = 'round';
      c.lineWidth = 12;
      c.strokeStyle = 'rgba(2, 3, 10, 0.92)';
      c.strokeText(fitted, x, y);
      c.fillStyle = color;
      c.fillText(fitted, x, y);
      c.textAlign = 'left';
    };
    c.textBaseline = 'middle';
    text(hud.score, 24, H * 0.36, `700 88px ${display}`, '#ffffff', vx * 0.55);
    if (hud.message) text(hud.message, 24, H * 0.8, `700 46px ${display}`, '#ffd400', vx - 48);
    else if (hud.lines[0]) text(hud.lines[0].text, 24, H * 0.8, `600 42px ${body}`, hud.lines[0].color ?? '#cfe6ff', vx - 48);
    const side = hud.playing ? hud.lines[1] : { text: hud.title, color: accent };
    if (side && !hud.message) text(side.text, vx - 24, H * 0.36, `600 38px ${body}`, side.color ?? accent, vx * 0.4, 'right');
    // VIEW: a small outlined pill (a target over 3° wide at arm's length)
    const hot = this.hover === 'view';
    c.fillStyle = hot ? accent : 'rgba(5, 7, 18, 0.55)';
    this.round(c, vx, 24, W - vx - 20, H - 48, 22);
    c.fill();
    c.strokeStyle = accent;
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = hot ? '#05070e' : '#ffffff';
    c.font = `700 44px ${display}`;
    c.textAlign = 'center';
    c.fillText('VIEW', vx + (W - vx - 20) / 2, H / 2);
    c.textAlign = 'left';
    c.textBaseline = 'top';
    this.stripTex.needsUpdate = true;
  }

  private fit(c: CanvasRenderingContext2D, t: string, w: number): string {
    if (c.measureText(t).width <= w) return t;
    let s = t;
    while (s.length > 1 && c.measureText(s + '…').width > w) s = s.slice(0, -1);
    return s + '…';
  }

  private round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
}
