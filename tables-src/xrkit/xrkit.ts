/**
 * XR kit for Evo's Pillowfort pinball tables (PRISMATIC, Evoland, SIGNAL, Lodger).
 *
 * Adds an immersive WebXR mode to a three.js table without changing how it looks on the web or on phones:
 * - an "Enter VR" button on the flat page (only where the browser offers immersive VR);
 * - the game runs from renderer.setAnimationLoop, so it keeps running inside a headset session;
 * - stances, switchable at any time: a real-size cabinet you stand at, and a big tabletop view;
 * - controllers and hand tracking: triggers or pinches flip, grips launch and nudge, buttons start and switch views;
 * - a floating score panel beside the table, with buttons you can point at or poke.
 *
 * Comfort: the player never moves on their own; a stance switch fades through black; no strobing.
 */
import * as THREE from 'three';

export type Side = 'left' | 'right';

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
  playfield: { frontCenter: THREE.Vector3; width: number; length?: number; towardPlayer?: THREE.Vector3 };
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
  };
  flipper(side: Side, down: boolean): void;
  plunger(down: boolean): void;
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

    this.addEnterButton();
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
  }

  async enter(): Promise<void> {
    const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
    if (!xr || this.session) return;
    const session = await xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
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
    // two eyes at 72-90 fps: refresh the shadow map every 4th frame rather than every frame
    this.shadowAuto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    this.rig.visible = true;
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
    this.rig.visible = false;
    this.h.renderer.xr.enabled = false;
    this.h.renderer.shadowMap.autoUpdate = this.shadowAuto;
    this.softenPoints(false);
    for (const side of ['left', 'right'] as Side[]) this.h.flipper(side, false);
    if (this.launchHeld) this.h.plunger(false);
    this.launchHeld = false;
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
        const box = new THREE.Box3().setFromObject(mesh);
        lo = { y: mesh.position.y, sy: mesh.scale.y, h: box.max.y - box.min.y };
        this.legOrig.set(mesh, lo);
      }
      // the original leg spans topY .. origFloor; keep its top and reach the new floor
      const want = topY - newFloor;
      const had = topY - origFloor;
      mesh.scale.y = lo.sy * (want / had);
      mesh.position.y = topY - (topY - lo.y) * (want / had);
    }
    const fog = this.h.scene.fog as THREE.FogExp2 | null;
    if (fog && 'density' in fog) {
      if (this.fogDensity < 0) this.fogDensity = fog.density;
      fog.density = this.fogDensity / k;
    }
  }

  // ------------------------------------------------------------------ input
  private handed(src: XRInputSource): Side {
    return src.handedness === 'left' ? 'left' : 'right';
  }

  private onSelect(e: XRInputSourceEvent, down: boolean): void {
    const src = e.inputSource;
    if (down) {
      const hit = this.panelHit(e.frame, src);
      if (hit) {
        this.pressedButton.set(src, hit);
        this.pressPanel(hit, true);
        return;
      }
      const side = this.handed(src);
      this.flipping.set(src, side);
      this.h.flipper(side, true);
      this.pulse(src, 0.6, 20);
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
        this.h.flipper(side, false);
      }
    }
  }

  private onSqueeze(e: XRInputSourceEvent, down: boolean): void {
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
    const key = JSON.stringify(hud) + this.hover + this.stanceIndex;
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
          { id: 'exit', label: 'EXIT VR' },
        ]
      : [
          { id: 'start1', label: 'START 1P' },
          { id: 'start2', label: '2P' },
          { id: 'view', label: 'VIEW' },
          { id: 'exit', label: 'EXIT VR' },
        ];
    const bw = (W - 88 - 3 * 20) / 4;
    this.panelButtons = defs.map((d, k) => ({ ...d, x: 44 + k * (bw + 20), y: H - 150, w: bw, h: 104 }));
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
      c.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2);
      c.textAlign = 'left';
      c.textBaseline = 'top';
    }
    c.fillStyle = 'rgba(207,230,255,0.75)';
    c.font = `500 24px ${body}`;
    c.fillText(`VIEW: ${this.stanceName.toUpperCase()}   TRIGGERS / PINCH: FLIP   GRIPS: LAUNCH, NUDGE`, 44, H - 40);
    this.panelTex.needsUpdate = true;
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
