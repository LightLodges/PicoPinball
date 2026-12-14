/**
 * Arcade runtime: attract-mode animation, hover labels, the walk-up play
 * prompt, launching tables, and the jukebox.
 */
import {
  AudioListener,
  createSystem,
  Hovered,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PositionalAudio,
  Pressed,
  Vector3,
  VisibilityState,
} from '@iwsdk/core';
import { ArcadeMachine, ArcadeState, Jukebox, WorldPortal } from '../arcade-components.js';
import type { PortalRuntime } from '../arcade/portals.js';
import type { MachineRuntime } from '../arcade/machine-types.js';
import { DAYGLOW, FONTS, glowText, makeCanvas, roundRect, toTexture } from '../arcade/textures.js';
import { arcade } from '../ctx.js';
import type { ArcadeUI } from '../ui/overlay.js';

export type JukeboxTrack = { title: string; url: string };

export const arcadeHooks = {
  ui: null as ArcadeUI | null,
  tracks: [] as JukeboxTrack[],
  /** Called when the local player starts / stops a game (presence status). */
  onPlaying: (_m: MachineRuntime | null) => {},
  /** Opens the My Arcade panel (set in index.ts). */
  openMine: null as ((section: 'sign' | 'music' | 'art' | 'games') => void) | null,
  /** The player's own jukebox songs, appended to the house tracks. */
  ownTracks: [] as JukeboxTrack[],
};

export class ArcadeSystem extends createSystem({
  machines: { required: [ArcadeMachine] },
  hovered: { required: [ArcadeMachine, Hovered] },
  pressed: { required: [ArcadeMachine, Pressed] },
  jukeboxPressed: { required: [Jukebox, Pressed] },
  portalHovered: { required: [WorldPortal, Hovered] },
  portalPressed: { required: [WorldPortal, Pressed] },
  state: { required: [ArcadeState] },
}) {
  private label!: Mesh;
  private labelCtx!: CanvasRenderingContext2D;
  private labelTex!: ReturnType<typeof toTexture>;
  private labelFor = '';
  private tmp = new Vector3();
  private tmp2 = new Vector3();
  private playerPos = new Vector3();
  private hoveredSet = new Set<number>();
  private portalHover = new Set<number>();
  private audio: PositionalAudio | null = null;
  private track = -1;
  private infoUntil = 0;
  private infoText = '';
  private trackLabelUntil = 0;

  init(): void {
    const [c, ctx] = makeCanvas(768, 192);
    this.labelCtx = ctx;
    this.labelTex = toTexture(c);
    this.label = new Mesh(new PlaneGeometry(1.2, 0.3), new MeshBasicMaterial({ map: this.labelTex, transparent: true, toneMapped: false, depthWrite: false, depthTest: false }));
    this.label.renderOrder = 10;
    this.label.visible = false;
    this.world.createTransformEntity(this.label);

    const inXR = () => this.world.visibilityState.peek() !== VisibilityState.NonImmersive;

    // Flat: activate on release if it was a click, not a look-drag. XR: activate on press.
    this.cleanupFuncs.push(
      this.queries.pressed.subscribe('qualify', (e) => {
        if (inXR()) this.activate(e.getValue(ArcadeMachine, 'index') as number);
      }),
      this.queries.pressed.subscribe('disqualify', (e) => {
        if (!inXR() && arcade.dragDistance < 8) this.activate(e.getValue(ArcadeMachine, 'index') as number);
      }),
      this.queries.portalPressed.subscribe('qualify', (e) => {
        if (inXR()) this.visitWorld(e.getValue(WorldPortal, 'index') as number);
      }),
      this.queries.portalPressed.subscribe('disqualify', (e) => {
        if (!inXR() && arcade.dragDistance < 8) this.visitWorld(e.getValue(WorldPortal, 'index') as number);
      }),
      this.queries.jukeboxPressed.subscribe('qualify', () => {
        if (inXR()) this.nextTrack();
      }),
      this.queries.jukeboxPressed.subscribe('disqualify', () => {
        if (!inXR() && arcade.dragDistance < 8) this.nextTrack();
      }),
      this.world.visibilityState.subscribe((v) => arcadeHooks.ui?.setXRVisible(v !== VisibilityState.NonImmersive)),
    );
  }

  /** Walk-up / click on a machine. */
  activate(index: number) {
    const m = arcade.machines[index];
    if (!m || arcadeHooks.ui?.gameOpen) return;
    const def = m.def;
    const inXR = this.world.visibilityState.peek() !== VisibilityState.NonImmersive;
    if (def.status === 'live' && def.url && import.meta.env.VITE_PREVIEW) {
      arcadeHooks.ui?.showInfo(def, `In the full build this opens ${def.title} full-screen with a Back to Arcade button. This review preview can't host the table's 3D model files, so the table itself isn't loaded here.`);
    } else if (def.status === 'live' && def.url) {
      const open = () => {
        arcade.playing = m;
        this.setState('nowPlaying', def.id);
        this.pauseMusic(true);
        arcadeHooks.onPlaying(m);
        arcadeHooks.ui?.openGame(def);
      };
      // A pinball table has its own VR mode, but a headset session can't be carried into another page: leave the
      // arcade's session and open the table full-page, where a big Enter VR prompt (and, on Quest, the browser's own
      // offer) takes the player straight back into VR. Other games still open flat inside the arcade.
      const vrTable = def.kind === 'pinball' && /^tables\//.test(def.url);
      if (inXR && this.world.session && vrTable) {
        this.world.exitXR();
        const target = new URL(def.url, location.href);
        target.searchParams.set('vr', '1');
        target.searchParams.set('from', 'arcade');
        window.setTimeout(() => location.assign(target.href), 350);
      } else if (inXR && this.world.session) {
        this.world.exitXR();
        window.setTimeout(open, 350);
      } else open();
    } else if (def.status === 'open' && !inXR && arcadeHooks.openMine) {
      arcadeHooks.openMine('games');
    } else if (inXR) {
      this.infoText = def.status === 'coming-soon' ? `${def.title}: COMING SOON` : 'BAY OPEN: NEXT GAME LANDS HERE';
      this.infoUntil = performance.now() + 3500;
    } else {
      arcadeHooks.ui?.showInfo(def);
    }
  }

  /** A world door: confirm on the flat page, then the world opens in a new tab. */
  visitWorld(index: number) {
    const p = arcade.portals.find((x) => x.def.index === index);
    if (!p || arcadeHooks.ui?.gameOpen) return;
    // A headset session can't hand over to another site directly: leave VR first, then confirm.
    if (this.world.visibilityState.peek() !== VisibilityState.NonImmersive && this.world.session) {
      this.world.exitXR();
      window.setTimeout(() => arcadeHooks.ui?.showWorld(p.def), 350);
    } else {
      arcadeHooks.ui?.showWorld(p.def);
    }
  }

  /** One of the player's own games (My Arcade): same overlay and music handling as a cabinet. */
  playOwn(title: string, url: string, onFrameLoad?: (f: HTMLIFrameElement) => void) {
    if (arcadeHooks.ui?.gameOpen) return;
    const open = () => {
      this.pauseMusic(true);
      arcadeHooks.ui?.openGame({ title, url }, onFrameLoad);
    };
    if (this.world.visibilityState.peek() !== VisibilityState.NonImmersive && this.world.session) {
      this.world.exitXR();
      window.setTimeout(open, 350);
    } else open();
  }

  gameClosed() {
    arcade.playing = null;
    this.setState('nowPlaying', '');
    this.pauseMusic(false);
    arcadeHooks.onPlaying(null);
  }

  private setState(key: 'nowPlaying', value: string) {
    for (const e of this.queries.state.entities) e.setValue(ArcadeState, key, value);
  }

  // ------------------------------------------------------------------ jukebox
  private ensureAudio() {
    if (this.audio || !arcade.room) return;
    let listener = this.camera.children.find((c) => (c as AudioListener).isObject3D && c.type === 'AudioListener') as AudioListener | undefined;
    if (!listener) {
      listener = new AudioListener();
      this.camera.add(listener);
    }
    this.audio = new PositionalAudio(listener);
    this.audio.setRefDistance(2.2);
    this.audio.setRolloffFactor(1.1);
    this.audio.setMaxDistance(30);
    this.audio.setVolume(0.55);
    this.audio.position.set(0, 1.0, 0.2);
    arcade.room.jukebox.add(this.audio);
  }

  private allTracks(): JukeboxTrack[] {
    return arcadeHooks.ownTracks.length ? [...arcadeHooks.tracks, ...arcadeHooks.ownTracks] : arcadeHooks.tracks;
  }

  nextTrack() {
    const tracks = this.allTracks();
    if (!tracks.length) return;
    this.ensureAudio();
    if (!this.audio) return;
    if (this.audio.context.state === 'suspended') this.audio.context.resume();
    this.track = (this.track + 1) % tracks.length;
    const t = tracks[this.track];
    if (this.audio.isPlaying) this.audio.stop();
    const el = new Audio();
    el.crossOrigin = 'anonymous';
    el.src = t.url;
    el.loop = true;
    this.audio.setMediaElementSource(el);
    if (arcadeHooks.ui?.settings.music !== false) el.play().catch(() => {});
    (this.audio as any)._el = el;
    for (const e of this.queries.jukeboxPressed.entities) e.setValue(Jukebox, 'track', this.track);
    this.trackLabelUntil = performance.now() + 4000;
    arcadeHooks.ui?.setStatus(`♪ Jukebox: ${t.title}`);
  }

  pauseMusic(paused: boolean) {
    const el = (this.audio as any)?._el as HTMLAudioElement | undefined;
    if (!el) return;
    if (paused || arcadeHooks.ui?.settings.music === false) el.pause();
    else el.play().catch(() => {});
  }

  // ------------------------------------------------------------------ frame
  update(_dt: number, time: number): void {
    arcade.room?.update(time);
    this.player.getWorldPosition(this.playerPos);
    const head = this.camera.getWorldPosition(this.tmp2);
    this.hoveredSet.clear();
    for (const e of this.queries.hovered.entities) this.hoveredSet.add(e.getValue(ArcadeMachine, 'index') as number);

    let nearest: MachineRuntime | null = null;
    let nearestD = 1.9;
    for (const m of arcade.machines) {
      m.root.getWorldPosition(this.tmp);
      const d = this.tmp.distanceTo(this.playerPos);
      const near = d < 13;
      const hovered = this.hoveredSet.has(m.def.index);
      m.update(time, near, hovered);
      const sp = this.tmp.copy(m.standPoint);
      m.root.localToWorld(sp);
      sp.y = this.playerPos.y;
      const ds = sp.distanceTo(this.playerPos);
      if (ds < nearestD) {
        nearestD = ds;
        nearest = m;
      }
    }

    // world doors: animate, and let a nearer door win the walk-up prompt
    this.portalHover.clear();
    for (const e of this.queries.portalHovered.entities) this.portalHover.add(e.getValue(WorldPortal, 'index') as number);
    let nearDoor: PortalRuntime | null = null;
    for (const p of arcade.portals) {
      p.update(time, this.portalHover.has(p.def.index));
      const sp = this.tmp.copy(p.standPoint);
      p.root.localToWorld(sp);
      sp.y = this.playerPos.y;
      const ds = sp.distanceTo(this.playerPos);
      if (ds < nearestD) {
        nearestD = ds;
        nearDoor = p;
        nearest = null;
      }
    }
    arcade.brand?.(time);
    const hoverDoor = this.portalHover.size ? arcade.portals.find((p) => this.portalHover.has(p.def.index)) ?? null : null;

    // hover label (or walk-up label) above the machine, facing the viewer
    const now = performance.now();
    const door = this.hoveredSet.size ? null : hoverDoor ?? nearDoor;
    if (door && !arcade.playing) {
      const text = `↗  VISIT  ${door.def.title.toUpperCase()}`;
      if (text !== this.labelFor) this.drawLabel(text, door.def.colors.glow);
      const p = this.tmp.copy(door.promptAnchor);
      door.root.localToWorld(p);
      this.label.position.copy(p);
      this.label.lookAt(head);
      this.label.visible = true;
    }
    const target = door ? null : this.hoveredSet.size ? arcade.machines[[...this.hoveredSet][0]] : nearest;
    if (door && !arcade.playing) {
      // label handled above
    } else if (target && !arcade.playing) {
      const def = target.def;
      let text = def.status === 'live' ? `▶  PLAY  ${def.title.toUpperCase()}` : def.status === 'coming-soon' ? `${def.title.toUpperCase()}  ·  COMING SOON` : 'BAY OPEN';
      if (now < this.infoUntil) text = this.infoText;
      if (text !== this.labelFor) this.drawLabel(text, def.status === 'live' ? DAYGLOW.lime : def.colors.glow);
      const p = this.tmp.copy(target.promptAnchor);
      target.root.localToWorld(p);
      this.label.position.copy(p);
      this.label.lookAt(head);
      this.label.visible = true;
    } else {
      this.label.visible = false;
    }

    // flat-screen walk-up prompt
    const ui = arcadeHooks.ui;
    if (ui && this.world.visibilityState.peek() === VisibilityState.NonImmersive) {
      if (nearDoor && !ui.gameOpen) {
        const idx = nearDoor.def.index;
        ui.setPrompt(`↗ Visit ${nearDoor.def.title}${arcade.touch ? '' : '  [E]'}`, () => this.visitWorld(idx));
      } else if (nearest && !ui.gameOpen) {
        const def = nearest.def;
        const idx = def.index;
        const verb = def.status === 'live' ? `▶ Play ${def.title}` : def.status === 'coming-soon' ? `${def.title}: coming soon` : 'Add your own game here';
        ui.setPrompt(`${verb}${arcade.touch ? '' : '  [E]'}`, () => this.activate(idx));
      } else {
        ui.setPrompt(null, null);
      }
    }
    void this.trackLabelUntil;
  }

  private drawLabel(text: string, color: string) {
    this.labelFor = text;
    const ctx = this.labelCtx;
    ctx.clearRect(0, 0, 768, 192);
    ctx.fillStyle = 'rgba(12,6,34,0.88)';
    roundRect(ctx, 12, 36, 744, 120, 60);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.stroke();
    let size = 54;
    ctx.font = `700 ${size}px ${FONTS.sign}`;
    while (ctx.measureText(text).width > 680 && size > 20) {
      size -= 2;
      ctx.font = `700 ${size}px ${FONTS.sign}`;
    }
    glowText(ctx, text, 384, 98, { font: FONTS.sign, size, color: '#fff', glow: color, glowBlur: 14 });
    this.labelTex.needsUpdate = true;
  }
}
