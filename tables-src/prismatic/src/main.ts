import { PrismAudioEngine } from './audio';
import {
  DEFAULT_REMIX,
  DEFAULT_UPGRADES,
  EVO_ART_CATALOG,
  GAME_MODES,
  MAX_BALLS_PER_GAME,
  TYCOON_UPGRADES,
  WIREFRAME_ART_CATALOG,
  buildArtPackageManifest,
  getUpgradeCost,
} from './config';
import { PinballTableEngine, countBoardCollected } from './physics';
import {
  DEFAULT_LEADERBOARD,
  MAX_LEADERBOARD_ENTRIES,
  loadSavedData,
  persistSavedData,
  registerAutoSave,
  sanitizeInitials,
  sanitizeLeaderboard,
} from './platform';
import { PrismaticTableRenderer3D } from './renderer3d';
import { GameModeId, GameStateSnapshot, LeaderboardEntry, PlayerCount, SavedData, UpgradeKey } from './types';
import { ArcadeUIController } from './ui';
import { XRKit } from '../../xrkit/xrkit';
import * as THREE from 'three';

class PrismaticPinballApp {
  private canvas: HTMLCanvasElement;
  private stageEl: HTMLElement;
  private audio: PrismAudioEngine;
  private engine: PinballTableEngine;
  private renderer3d: PrismaticTableRenderer3D;
  private ui: ArcadeUIController;
  private leaderboard: LeaderboardEntry[] = [];

  private paused = false;
  private lastTimestamp = 0;
  private accumulator = 0;
  private hudSyncTimer = 0;
  private prevGamepadLeft = false;
  private prevGamepadRight = false;
  private prevGamepadPlunge = false;
  private prevGamepadNudge = false;

  constructor(canvas: HTMLCanvasElement, hudCanvas: HTMLCanvasElement, stageEl: HTMLElement, initialSave: SavedData) {
    this.canvas = canvas;
    this.stageEl = stageEl;
    this.leaderboard = sanitizeLeaderboard(initialSave.leaderboard);

    this.audio = new PrismAudioEngine();
    this.audio.setOptions({
      sfxEnabled: initialSave.remix.sfxEnabled,
      bgmEnabled: initialSave.remix.bgmEnabled,
      voiceEnabled: initialSave.remix.voiceoversEnabled,
      ambientVolume: initialSave.remix.ambientVolume ?? 0.72,
    });

    this.engine = new PinballTableEngine(
      this.audio,
      initialSave.upgrades,
      initialSave.remix,
      initialSave.highScore,
      initialSave.lifetimeCredits,
      () => this.saveProgress()
    );
    this.engine.unlockedArtTier = initialSave.unlockedArtTier || 0;

    this.renderer3d = new PrismaticTableRenderer3D(canvas, hudCanvas, this.engine);

    this.ui = new ArcadeUIController(this.engine, {
      onStartGame: (players) => this.startNewGame(players),
      onUnlockAudio: () => this.audio.unlock(),
      onBuyUpgrade: (key) => this.buyUpgrade(key),
      onUpdateRemix: () => this.onRemixChanged(),
      onRegisterCustomArt: (art) => {
        this.renderer3d.registerArtTexture(art);
        this.renderer3d.render(this.engine);
      },
      onSelectMode: (modeId) => this.selectGameMode(modeId),
      onTriggerMeteorStorm: () => {
        this.audio.unlock();
        this.engine.triggerMeteorStorm();
        this.ui.syncHUD();
      },
      onTriggerVideoMode: () => this.engine.triggerVideoModeManual(),
      onTriggerPrismaticSource: () => {
        this.engine.activatePrismaticSource(false);
        this.ui.syncHUD();
      },
      onTriggerWizardMode: () => {
        this.audio.unlock();
        this.engine.activateRetroWizardMode(false);
        this.ui.syncHUD();
      },
      onCycleCity: () => this.cycleCity(),
      onCycleCamera: () => this.cycleCameraView(),
      onFlipperInput: (side, pressed) => this.engine.setFlipper(side, pressed),
      onPlungerInput: (charging) => this.engine.setPlungerCharge(charging),
      onNudgeInput: () => this.engine.nudgeTable(),
      onGetLeaderboard: () => this.leaderboard,
      onSaveLeaderboardScore: (initials, score) => this.saveLeaderboardScore(initials, score),
      onCaptureTableSnapshot: () => this.renderer3d.captureTableSouvenirSnapshot(this.engine),
    });

    this.engine.onModeChanged = () => {
      this.ui.applyVisualTheme();
      this.ui.syncHUD();
    };

    this.renderer3d.onArtImageLoaded = (artId, img) => {
      this.ui.onTextureImageLoaded(artId, img);
    };
    this.renderer3d.forEachLoadedArtImage((artId, img) => {
      this.ui.onTextureImageLoaded(artId, img);
    });

    this.resizeViewport();
    window.addEventListener('resize', () => {
      this.resizeViewport();
      this.ui.repaintAllArtCanvases();
    });
    this.bindKeyboardAndCanvasPointer();
    registerAutoSave(() => this.buildSavePayload());
    this.registerWindowGameHandle();

    this.setUpXR();
    // setAnimationLoop runs on the page's frames and, in a headset, on the headset's frames
    this.renderer3d.glRenderer.setAnimationLoop((ts) => this.loop(ts));
  }

  /** VR: the XR kit (tables-src/xrkit) with PRISMATIC's playfield, room, controls and score panel. */
  private setUpXR(): void {
    const r3 = this.renderer3d;
    const BOARD_W = 10.8;
    const xr = new XRKit({
      renderer: r3.glRenderer,
      scene: r3.threeScene,
      playfield: { frontCenter: new THREE.Vector3(0, 0, 9), width: BOARD_W, length: 18 },
      room: {
        floorDepth: 3.65,
        table: r3.tableRoot,
        legs: r3.cabinetLegs.map((mesh) => ({ mesh, topY: -1.8 })),
      },
      stances: [
        { name: 'Cabinet', playfieldWidthM: 0.51, frontHeightM: 0.9, standM: 0.24 },
        // sized and placed so the whole table sits inside the Meta VR Glasses' recommended 58° x 54° view
        { name: 'Tabletop', playfieldWidthM: 1.2, frontHeightM: 0.8, standM: 0.95 },
        { name: 'Overlook', playfieldWidthM: 2.2, frontHeightM: 0.5, standM: 0.2 },
      ],
      flipper: (side, down) => {
        this.audio.unlock();
        this.engine.setFlipper(side, down);
      },
      plunger: (down) => {
        if (this.engine.screen === 'playing') this.engine.setPlungerCharge(down);
      },
      // hand plunger: the knob's pull is the table's own plunger pull (its skill-shot sweet spot included)
      plungerPull: (pull) => {
        if (this.engine.screen !== 'playing' || !this.engine.balls.some((b) => b.inPlunger)) return;
        this.engine.plungerCharging = false;
        this.engine.plungerPull = pull === null ? 0 : Math.max(0.16, pull);
      },
      plungerFire: (power) => {
        if (this.engine.screen !== 'playing') return;
        this.engine.plungerCharging = false;
        this.engine.plungerPull = Math.max(0.16, power);
        this.engine.releasePlunger();
      },
      nudge: () => this.engine.nudgeTable(),
      start: (players) => {
        if (this.engine.screen !== 'playing') this.startNewGame(players);
      },
      hud: () => {
        const e = this.engine;
        const p = e.activePlayer;
        const mode = GAME_MODES.find((m) => m.id === e.activeModeId);
        const t = e.telemetry;
        const pop = e.popups.length ? e.popups[e.popups.length - 1].text : '';
        return {
          title: e.playerCount === 2 ? `PRISMATIC  P${e.activePlayerIndex + 1}` : 'PRISMATIC',
          score: p.score.toLocaleString('en-US'),
          accent: '#7ff6ff',
          playing: e.screen === 'playing',
          lines:
            e.screen === 'playing'
              ? [
                  { text: `BALL ${p.ball}/${p.maxBalls}   ${p.multiplier}X   ${mode ? mode.name.toUpperCase() : ''}`, color: '#ffd400' },
                  { text: `VAULT ${p.vaultOpen ? 'OPEN' : `${p.vaultRampHits} RAMPS`}   LOCKS ${p.locksLit}/3`, color: '#39ff14' },
                  { text: `PORTAL ${Math.round(p.portalCharge)}%   SOURCE ${Math.round(p.prismaticCharge)}%`, color: '#7ff6ff' },
                  { text: `WIZARD ${t.wizardProgress}/6 MODES${t.wizardModeReady ? '  READY' : ''}`, color: '#ff6fd3' },
                ]
              : [
                  { text: e.screen === 'gameover' ? 'GAME OVER' : 'ART & DESIGN BY EVO', color: '#ffd400' },
                  { text: 'START: PANEL, A BUTTON OR PULL THE KNOB', color: '#cfe6ff' },
                  { text: 'B / Y: SWITCH VIEW', color: '#cfe6ff' },
                ],
          message: pop,
        };
      },
      onActiveChange: (active) => {
        document.body.classList.toggle('in-xr', active);
      },
      fonts: { display: 'Audiowide, system-ui, sans-serif', body: '"Chakra Petch", system-ui, sans-serif' },
    });
    this.renderer3d.xr = xr;

    // controller rumble, from the table's own sound events (each fires at the moment it should be felt)
    const tel = () => this.engine.telemetry;
    xr.tap(this.audio, {
      playBumper: () => 'bumper',
      playBouncerKick: () => 'bumper',
      playMeteorSmash: () => 'bumper',
      playSlingshot: () => 'slingshot',
      playTarget: (_i: number, isDrop: boolean) => (isDrop ? 'drop_target' : 'target'),
      playPopTargetHit: () => 'target',
      playRollover: () => 'rollover',
      playSpinnerTick: () => 'spinner',
      playRailStrike: (speed: number, panX: number) => (speed > 500 ? ['rail', Math.min(1.2, speed / 1000), panX < 0 ? 'left' : 'right'] : null),
      playPlungerLaunch: (power: number) => ['launch', 0.5 + power * 0.6, 'right'],
      playAutoPlungerSolenoid: () => ['launch', 0.8, 'right'],
      playRampSweep: () => 'ramp',
      playPortalWarp: () => 'ramp',
      playLockChime: () => 'lock',
      playMagneticHoldCapture: () => 'lock',
      playTrapDoorChime: () => 'lock',
      playSideLaneSave: () => 'ball_save',
      playNudge: (tilt: boolean) => (tilt ? 'tilt' : tel().tiltWarnings >= 2 ? 'tilt_warning' : 'nudge'),
      playDrain: (kind: string) => (kind === 'multiball' ? ['drain', 0.5] : 'drain'),
      playSkillShotFanfare: (isSuper: boolean) => ['skill_shot', isSuper ? 1.2 : 1],
      playMouthChomp: () => 'jackpot',
      playPrismaticSource: () => 'jackpot',
      playBonusFanfare: () => ['jackpot', 0.7],
      playExtraBallFanfare: () => 'extra_ball',
      playMultiballFanfare: () => 'multiball',
      playWizardModeFanfare: () => 'multiball',
    });
  }

  private saveLeaderboardScore(rawInitials: string, rawScore: number): LeaderboardEntry | null {
    const score = Math.max(0, Math.floor(Number.isFinite(rawScore) ? rawScore : 0));
    const entry: LeaderboardEntry = {
      id: `lb_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      initials: sanitizeInitials(rawInitials),
      score,
      timestamp: Date.now(),
    };
    this.leaderboard = [...this.leaderboard, entry]
      .sort((a, b) => (b.score !== a.score ? b.score - a.score : b.timestamp - a.timestamp))
      .slice(0, MAX_LEADERBOARD_ENTRIES);
    if (score > this.engine.highScore) {
      this.engine.highScore = score;
    }
    this.saveProgress();
    return this.leaderboard.find((e) => e.id === entry.id) ?? null;
  }

  private buildSavePayload(): SavedData {
    return {
      schemaVersion: 1,
      highScore: this.engine.highScore,
      lifetimeCredits: 0,
      unlockedArtTier: this.engine.getEffectiveArtTier(),
      upgrades: { ...DEFAULT_UPGRADES },
      remix: { ...this.engine.remix },
      leaderboard: this.leaderboard.map((e) => ({ ...e })),
    };
  }

  private saveProgress(): void {
    persistSavedData(this.buildSavePayload());
  }

  public applyHydratedSave(saved: SavedData): void {
    this.engine.highScore = Math.max(this.engine.highScore, saved.highScore);
    this.engine.unlockedArtTier = Math.max(this.engine.unlockedArtTier, saved.unlockedArtTier || 0);
    this.leaderboard = sanitizeLeaderboard(saved.leaderboard);
    this.engine.remix = { ...this.engine.remix, ...saved.remix };
    this.audio.setOptions({
      sfxEnabled: this.engine.remix.sfxEnabled,
      bgmEnabled: this.engine.remix.bgmEnabled,
      voiceEnabled: this.engine.remix.voiceoversEnabled,
      ambientVolume: this.engine.remix.ambientVolume ?? 0.72,
    });
    this.ui.applyVisualTheme();
    this.ui.renderTycoonList();
    this.ui.renderLeaderboardList();
    this.ui.syncHUD();
  }

  private onRemixChanged(): void {
    this.audio.setOptions({
      sfxEnabled: this.engine.remix.sfxEnabled,
      bgmEnabled: this.engine.remix.bgmEnabled,
      voiceEnabled: this.engine.remix.voiceoversEnabled,
      ambientVolume: this.engine.remix.ambientVolume ?? 0.72,
    });
    this.saveProgress();
  }

  private buyUpgrade(key: UpgradeKey): void {
    const def = TYCOON_UPGRADES.find((u) => u.key === key);
    if (!def) return;
    const lvl = this.engine.upgrades[key];
    if (lvl >= def.maxLevel) return;
    const cost = getUpgradeCost(def, lvl);
    if (this.engine.lifetimeCredits < cost) return;

    const prevArtTier = this.engine.getEffectiveArtTier();
    this.engine.lifetimeCredits -= cost;
    this.engine.upgrades[key] = lvl + 1;
    this.engine.applyUpgrades(this.engine.upgrades);
    const newArtTier = this.engine.getEffectiveArtTier();

    this.audio.playRockRiff();
    if (newArtTier > prevArtTier) {
      this.engine.triggerCallout(
        `${def.name} LVL ${lvl + 1}`,
        `NEW BACKGLASS DECAL & CABINET ART UNLOCKED!`,
        def.accent
      );
    } else {
      this.engine.triggerCallout(
        `${def.name} LVL ${lvl + 1}`,
        'UPGRADE INSTALLED',
        def.accent
      );
    }
    this.saveProgress();
    this.ui.syncHUD();
  }

  private howtoTimer: number | null = null;

  private showHowToPrompt(): void {
    const el = document.getElementById('howto-prompt');
    if (!el) return;
    const isCoarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const grid = document.getElementById('howto-grid');
    if (grid) {
      grid.innerHTML = isCoarse
        ? `<div><kbd>L / R</kbd> Flippers</div><div><kbd>HOLD LAUNCH</kbd> Skill Shot</div><div><kbd>NUDGE</kbd> Table Bump</div><div><kbd>L / R</kbd> Cycle Top Lanes</div>`
        : `<div><kbd>Z</kbd>/<kbd>/</kbd> or <kbd>←</kbd><kbd>→</kbd> Flip</div><div><kbd>HOLD SPACE</kbd> Skill Shot</div><div><kbd>SHIFT</kbd> Nudge Table</div><div><kbd>FLIPPERS</kbd> Cycle Top Lanes</div>`;
    }
    let bonuses = document.getElementById('howto-bonuses');
    if (!bonuses) {
      bonuses = document.createElement('div');
      bonuses.id = 'howto-bonuses';
      bonuses.className = 'howto-bonuses';
      el.appendChild(bonuses);
    }
    bonuses.innerHTML = [
      `<div class="howto-bonus-row"><span class="howto-tag gold">B-A-L-L-S</span><span>Left drop bank: <strong>+12K Dispersion Bonus</strong>, opens Grotto &amp; Hidden Cave, advances Extra Ball.</span></div>`,
      `<div class="howto-bonus-row"><span class="howto-tag cyan">S-T-E-E-L</span><span>Right bank: <strong>+15K Reflection Bonus</strong>, <strong>charges Portals 100%</strong>, opens Grotto &amp; advances Extra Ball.</span></div>`,
      `<div class="howto-bonus-row"><span class="howto-tag lime">E-V-O</span><span>Top lanes: <strong>+10K Refraction Bonus</strong>, <strong>+1X Multiplier</strong> (up to 8X), +30% Source &amp; opens Grotto.</span></div>`,
      `<div class="howto-bonus-row"><span class="howto-tag gold">4 POP-UPS</span><span>2 hits each near flippers build speed &amp; shatter (+6K–10K); clear all 4 for <strong>+20K Prism Matrix Clear</strong>!</span></div>`,
      `<div class="howto-bonus-row"><span class="howto-tag pink">MULTIBALL &amp; WIZARD</span><span>Hit ramps → open <strong>Vault</strong> &amp; lock 3 balls (3-Ball Multiball), or warp lit <strong>Portals</strong> (2/4-Ball). Clear modes, ramps, portals &amp; missions, then shoot <strong>Crystal Jaws</strong> for <strong>4-Ball Wizard Mode</strong>!</span></div>`,
    ].join('');
    el.classList.remove('hidden');
    if (this.howtoTimer !== null) window.clearTimeout(this.howtoTimer);
    this.howtoTimer = window.setTimeout(() => {
      el.classList.add('hidden');
      this.howtoTimer = null;
    }, 10500);
  }

  private hideHowToPrompt(): void {
    const el = document.getElementById('howto-prompt');
    if (el) el.classList.add('hidden');
    if (this.howtoTimer !== null) {
      window.clearTimeout(this.howtoTimer);
      this.howtoTimer = null;
    }
  }

  public startNewGame(players?: PlayerCount): void {
    this.audio.unlock();
    this.engine.startNewGame(players);
    this.renderer3d.startArrivalIntro(this.engine.time);
    this.showHowToPrompt();
    const dismissBtn = document.getElementById('howto-dismiss-btn');
    if (dismissBtn && !dismissBtn.dataset.bound) {
      dismissBtn.dataset.bound = '1';
      dismissBtn.addEventListener('click', () => this.hideHowToPrompt());
    }
    this.ui.applyVisualTheme();
    this.ui.renderTycoonList();
    this.ui.syncHUD();
  }

  public selectGameMode(modeId: GameModeId): void {
    this.audio.unlock();
    this.engine.setGameMode(modeId, true);
    this.ui.applyVisualTheme();
    this.ui.syncHUD();
  }

  public cycleCity(): void {
    const idx = EVO_ART_CATALOG.findIndex((a) => a.id === this.engine.remix.cityId);
    const next = EVO_ART_CATALOG[(idx + 1) % EVO_ART_CATALOG.length];
    this.engine.remix.cityId = next.id;
    this.ui.applyVisualTheme();
    this.engine.triggerCallout(next.title, next.cityBonusLabel, next.accentColor);
    this.saveProgress();
  }

  public cycleBackglass(): void {
    const idx = EVO_ART_CATALOG.findIndex((a) => a.id === this.engine.remix.backglassId);
    const next = EVO_ART_CATALOG[(idx + 1) % EVO_ART_CATALOG.length];
    this.engine.remix.backglassId = next.id;
    this.ui.applyVisualTheme();
    this.saveProgress();
  }

  public cycleWireframeArt(): void {
    const idx = WIREFRAME_ART_CATALOG.findIndex((w) => w.id === this.engine.remix.wireframeArtId);
    const next = WIREFRAME_ART_CATALOG[(idx + 1) % WIREFRAME_ART_CATALOG.length];
    this.engine.remix.wireframeArtId = next.id;
    this.engine.triggerCallout(`3D WIREFRAME: ${next.title}`, next.subtitle, next.gridColor);
    this.saveProgress();
  }

  public cycleCameraView(): void {
    const mode = this.renderer3d.cycleCameraMode();
    const camBtn = document.getElementById('cam-mode-btn');
    if (camBtn) {
      camBtn.textContent = `CAM ${mode.toUpperCase()}`;
    }
    this.engine.triggerCallout(`CAM: ${mode.toUpperCase()}`, '3D VIEW', '#00e5ff');
  }

  private resizeViewport(): void {
    const rect = this.stageEl.getBoundingClientRect();
    const w = Math.max(120, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(120, Math.floor(rect.height || window.innerHeight));
    this.renderer3d.resize(w, h);
  }

  private bindKeyboardAndCanvasPointer(): void {
    window.addEventListener('keydown', (e) => {
      if (this.engine.screen === 'gameover') return;
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.audio.unlock();

      if (e.code === 'ArrowLeft' || e.code === 'KeyZ' || e.code === 'KeyA') {
        this.engine.setFlipper('left', true);
      } else if (e.code === 'ArrowRight' || e.code === 'Slash' || e.code === 'KeyD') {
        this.engine.setFlipper('right', true);
      } else if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') {
        if (this.engine.screen === 'title') {
          this.startNewGame();
        } else if (this.engine.screen === 'playing') {
          this.engine.setPlungerCharge(true);
        }
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowUp') {
        if (!e.repeat) this.engine.nudgeTable();
      } else if (e.code === 'KeyC' && !e.repeat) {
        this.cycleCity();
      } else if (e.code === 'KeyM' && !e.repeat) {
        this.engine.cycleGameMode();
      } else if (e.code === 'KeyV' && !e.repeat) {
        this.engine.triggerVideoModeManual();
      } else if (e.code === 'KeyX' && !e.repeat) {
        this.cycleCameraView();
      } else if (e.code === 'KeyP' && !e.repeat) {
        if (this.engine.screen === 'playing') {
          this.engine.activatePrismaticSource(false);
          this.ui.syncHUD();
        }
      } else if (e.code === 'KeyW' && !e.repeat) {
        if (this.engine.screen === 'playing') {
          this.engine.activateRetroWizardMode(false);
          this.ui.syncHUD();
        }
      } else if (e.code === 'KeyS' && !e.repeat) {
        if (this.engine.screen === 'playing') {
          this.engine.triggerMeteorStorm();
          this.ui.syncHUD();
        }
      } else if (!e.repeat && e.code.startsWith('Digit')) {
        const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
        if (idx >= 0 && idx < GAME_MODES.length) {
          this.selectGameMode(GAME_MODES[idx].id);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyZ' || e.code === 'KeyA') {
        this.engine.setFlipper('left', false);
      } else if (e.code === 'ArrowRight' || e.code === 'Slash' || e.code === 'KeyD') {
        this.engine.setFlipper('right', false);
      } else if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') {
        this.engine.setPlungerCharge(false);
        this.hideHowToPrompt();
      }
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.engine.screen !== 'playing' || this.ui.isDrawerOpen()) return;
      this.audio.unlock();
      const rect = this.canvas.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;

      if (this.engine.balls.some((b) => b.inPlunger) && rx > 0.78 && ry > 0.6) {
        this.engine.setPlungerCharge(true);
        return;
      }
      if (rx < 0.5) {
        this.engine.setFlipper('left', true);
      } else {
        this.engine.setFlipper('right', true);
      }
    });

    const releaseCanvasPointers = () => {
      if (this.engine.plungerCharging) this.engine.setPlungerCharge(false);
      this.engine.setFlipper('left', false);
      this.engine.setFlipper('right', false);
    };
    this.canvas.addEventListener('pointerup', releaseCanvasPointers);
    this.canvas.addEventListener('pointercancel', releaseCanvasPointers);
  }

  private pollHardwareGamepad(): void {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads?.[0];
    if (!gp) return;

    const leftDown = Boolean(gp.buttons[4]?.pressed || gp.buttons[6]?.pressed || gp.buttons[14]?.pressed || (gp.axes[0] ?? 0) < -0.45);
    const rightDown = Boolean(gp.buttons[5]?.pressed || gp.buttons[7]?.pressed || gp.buttons[15]?.pressed || (gp.axes[0] ?? 0) > 0.45);
    const plungeDown = Boolean(gp.buttons[0]?.pressed || gp.buttons[13]?.pressed);
    const nudgeDown = Boolean(gp.buttons[2]?.pressed || gp.buttons[3]?.pressed);

    if (leftDown !== this.prevGamepadLeft) {
      this.prevGamepadLeft = leftDown;
      this.engine.setFlipper('left', leftDown);
    }
    if (rightDown !== this.prevGamepadRight) {
      this.prevGamepadRight = rightDown;
      this.engine.setFlipper('right', rightDown);
    }
    if (plungeDown !== this.prevGamepadPlunge) {
      this.prevGamepadPlunge = plungeDown;
      this.engine.setPlungerCharge(plungeDown);
    }
    if (nudgeDown && !this.prevGamepadNudge) {
      this.engine.nudgeTable();
    }
    this.prevGamepadNudge = nudgeDown;
  }

  private loop(ts: number): void {
    if (this.lastTimestamp === 0) this.lastTimestamp = ts;
    const dt = Math.min((ts - this.lastTimestamp) / 1000, 0.05);
    this.lastTimestamp = ts;

    this.pollHardwareGamepad();

    if (!this.paused && !this.ui.isDrawerOpen()) {
      const fixedStep = 1 / 60;
      this.accumulator += dt;
      while (this.accumulator >= fixedStep) {
        this.engine.step(fixedStep);
        this.accumulator -= fixedStep;
      }
    }

    this.renderer3d.render(this.engine);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.ui.syncHUD();
    }
  }

  private buildStateSnapshot(): GameStateSnapshot {
    const p = this.engine.activePlayer;
    return {
      screen: this.engine.screen,
      score: p.score,
      lives: Math.max(0, p.maxBalls - p.ball + 1),
      player: {
        activePlayer: this.engine.activePlayerIndex + 1,
        playerCount: this.engine.playerCount,
        ballX: Math.round(this.engine.ball.x),
        ballY: Math.round(this.engine.ball.y),
        ballsInPlay: this.engine.balls.length,
        inPlunger: this.engine.ball.inPlunger,
        ballSaverTimer: Number(this.engine.telemetry.ballSaverTimer.toFixed(2)),
        multiballBuildupTimer: Number(this.engine.telemetry.multiballBuildupTimer.toFixed(2)),
        speedMph: this.engine.telemetry.ballSpeedMph,
        multiplier: p.multiplier,
        multiballMultiplier: this.engine.telemetry.multiballMultiplier,
        physicsModifier: this.engine.telemetry.physicsModifier,
        physicsModifierLabel: this.engine.telemetry.physicsModifierLabel,
        mouthOpen: this.engine.centerpiece.mouthOpen,
        mouthShots: this.engine.centerpiece.mouthShots,
        extraBallsEarned: p.extraBallsEarned,
        maxBalls: p.maxBalls,
        extraBallLit: p.ebLit,
        extraBallStatusText: this.engine.telemetry.extraBallStatusText,
        credits: this.engine.lifetimeCredits,
        comboChain: this.engine.telemetry.comboChain,
        portalCharge: Math.round(p.portalCharge),
        totalRampHits: p.totalRampHits,
        vaultRampHits: p.vaultRampHits,
        vaultOpen: p.vaultOpen,
        locksLit: p.locksLit,
        multiballMode: this.engine.telemetry.multiballMode,
        flipperPowerMode: this.engine.telemetry.flipperPowerMode,
        flipperPowerMult: this.engine.telemetry.flipperPowerMult,
        prismaticCharge: Math.round(p.prismaticCharge),
        prismaticSourceActive: this.engine.telemetry.prismaticSourceActive,
        wizardModeActive: this.engine.telemetry.wizardModeActive,
        wizardModeReady: this.engine.telemetry.wizardModeReady,
        wizardProgress: this.engine.telemetry.wizardProgress,
        wizardJackpots: this.engine.telemetry.wizardJackpots,
        prismLightIntensity: Number(this.engine.telemetry.prismLightIntensity.toFixed(3)),
        prismVictoryLit: this.engine.telemetry.prismVictoryLit,
        topperEventKind: this.engine.telemetry.topperEventKind,
        popTargetsRemaining: this.engine.popTargets.filter((pt) => pt.active).length,
        sidePostsActive: [this.engine.sideLanePosts[0].active, this.engine.sideLanePosts[1].active],
        activeMode: this.engine.activeModeId,
        skillShotActive: this.engine.telemetry.skillShotActive,
        skillShotStreak: p.skillShotStreak,
        precisionSkillShots: p.precisionSkillShots,
        secretsUnlocked: this.engine.easterEggs.getUnlockedIds(),
        spinnerSpins: this.engine.spinner.totalSpins,
        meteorStormActive: this.engine.meteorStorm.active,
        stormCombo: this.engine.meteorStorm.stormCombo,
        evoLit: [...p.evoLit],
        ballsLit: [...p.ballsLit],
        steelLit: [...p.steelLit],
        activeMission: this.engine.activeMission ? this.engine.activeMission.title : null,
        cavesFound: p.cavesDiscovered.filter(Boolean).length,
        cluesFound: p.cluesFound.filter(Boolean).length,
        boardCollectedCount: countBoardCollected(p.boardCollected),
        videoModeActive: this.engine.videoMode.active,
        cityId: this.engine.remix.cityId,
        backglassId: this.engine.remix.backglassId,
        wireframeArtId: this.engine.remix.wireframeArtId,
        clearTableMode: Boolean(this.engine.remix.clearTableMode),
        clearTableProgress: Number(this.engine.clearTableProgress.toFixed(3)),
        cameraMode: this.renderer3d.cameraMode,
        magneticHoldActive: this.engine.magneticHold.capturedBallId !== null,
        magneticHoldCaptures: this.engine.magneticHold.captures,
      },
      highScore: this.engine.highScore,
      upgrades: { ...this.engine.upgrades },
    };
  }

  private registerWindowGameHandle(): void {
    const self = this;
    window.game = {
      get state(): GameStateSnapshot {
        return self.buildStateSnapshot();
      },
      sim(seconds: number): void {
        const steps = Math.max(1, Math.round(seconds * 60));
        for (let i = 0; i < steps; i++) {
          self.engine.step(1 / 60);
        }
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      pause(): void {
        self.paused = true;
      },
      resume(): void {
        self.paused = false;
      },
      startNewGame(players?: PlayerCount): void {
        self.startNewGame(players);
      },
      setGameMode(modeId: GameModeId): void {
        self.selectGameMode(modeId);
        self.renderer3d.render(self.engine);
      },
      triggerMeteorStorm(): void {
        self.engine.triggerMeteorStorm();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerVideoMode(): void {
        self.engine.triggerVideoModeManual();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerMultiball(count: 2 | 3 | 4 = 3): void {
        self.engine.launchMultiball(count);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerPrismaticSource(): void {
        self.engine.activatePrismaticSource(true);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerWizardMode(): void {
        self.engine.activateRetroWizardMode(true);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      completeWizardVictory(): void {
        self.engine.completeWizardVictory();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerTopperShow(kind: 'jackpot' | 'easter_egg'): void {
        self.engine.triggerTopperShow(kind, 4.0);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      hitPopTargetTest(idx = 0): void {
        self.engine.hitPopTargetTest(idx);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      openCreatureMouth(): void {
        self.engine.openCreatureMouth(18, true);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      lightExtraBallChallenge(): void {
        self.engine.lightExtraBallChallenge();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      shootCreatureMouthTest(): void {
        self.engine.shootCreatureMouthTest();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerMagneticHoldTest(): void {
        self.engine.triggerMagneticHoldTest();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerGameOverTest(): void {
        self.engine.screen = 'gameover';
        self.engine.players[0].score = Math.max(self.engine.players[0].score, 42500);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      cycleCity(): void {
        self.cycleCity();
      },
      cycleBackglass(): void {
        self.cycleBackglass();
      },
      cycleWireframeArt(): void {
        self.cycleWireframeArt();
        self.renderer3d.render(self.engine);
      },
      toggleClearTableMode(): void {
        self.engine.remix.clearTableMode = !self.engine.remix.clearTableMode;
        self.engine.clearTableProgress = self.engine.remix.clearTableMode ? 1 : 0;
        self.onRemixChanged();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      cycleCameraView(): void {
        self.cycleCameraView();
      },
      getArtPackage() {
        return buildArtPackageManifest(self.engine.remix);
      },
      getUnlockedSecrets(): string[] {
        return self.engine.easterEggs.getUnlockedIds();
      },
    };
  }
}

async function boot(): Promise<void> {
  const canvas = document.getElementById('pinball-canvas') as HTMLCanvasElement | null;
  const hudCanvas = document.getElementById('hud-canvas') as HTMLCanvasElement | null;
  const stageEl = document.getElementById('playfield-stage');
  if (!canvas || !hudCanvas || !stageEl) return;

  const fallbackSave: SavedData = {
    schemaVersion: 1,
    highScore: 50000,
    lifetimeCredits: 0,
    unlockedArtTier: 0,
    upgrades: { ...DEFAULT_UPGRADES },
    remix: { ...DEFAULT_REMIX },
    leaderboard: DEFAULT_LEADERBOARD.map((e) => ({ ...e })),
  };

  const app = new PrismaticPinballApp(canvas, hudCanvas, stageEl, fallbackSave);

  loadSavedData()
    .then((saved) => {
      app.applyHydratedSave(saved);
    })
    .catch(() => {});
}

boot();
