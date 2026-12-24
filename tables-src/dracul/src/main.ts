import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AudioManager, type VoiceSpeaker } from './audio';
import {
  BRASOV_BUMPER_HITS_REQUIRED,
  FORGED_LETTER_SPINS_REQUIRED,
  NUREMBERG_RAMPS_REQUIRED,
  PinballPhysics,
  type HapticKind,
  type StoryBeatTheme,
} from './physics';
import {
  DEFAULT_LEADERBOARD,
  insertLeaderboardEntry,
  loadHighScore,
  loadLeaderboard,
  qualifiesForLeaderboard,
  sanitizeInitials,
  saveHighScore,
  saveLeaderboard,
} from './platform';
import { warmupShaders } from './shaderWarmup';
import { TABLE_LAYOUT, TableScene } from './table';
import type { CameraPreset, CaveId, LeaderboardEntry, PinballGameState, RampId, TrapId } from './types';

const CAMERA_PRESET_ORDER: CameraPreset[] = ['classic', 'action', 'overhead', 'orbit'];
const CAMERA_PRESET_LABELS: Record<CameraPreset, string> = {
  classic: 'CAM: CLASSIC',
  action: 'CAM: ACTION',
  overhead: 'CAM: TOP',
  orbit: 'CAM: ORBIT',
};

const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  flipper: 12,
  plunger: [18, 12, 26],
  bumper: 16,
  slingshot: 14,
  target: 8,
  ramp: [10, 14, 12],
  nudge: [34, 18, 28],
  tilt: [60, 28, 80],
  jackpot: [24, 18, 40, 18, 52],
  multiball: [28, 20, 44, 20, 60],
  thunder: [45, 28, 70, 32, 48, 36, 26],
  thunder_heavy: [65, 24, 95, 30, 75, 34, 48, 38, 28],
};

class TowerExilePinballApp {
  private canvas: HTMLCanvasElement;
  private renderer!: THREE.WebGLRenderer;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private composer!: EffectComposer;
  private table!: TableScene;
  private physics!: PinballPhysics;
  private audio!: AudioManager;
  private timer = new THREE.Timer();

  private state: PinballGameState;
  private paused = false;
  private elapsed = 0;
  private accumulator = 0;
  private cameraMode: CameraPreset = 'classic';
  private cameraZoom = 1.0;
  private targetZoom = 1.0;
  private shakeIntensity = 0;
  private thunderShakeTimer = 0;
  private thunderShakeDuration = 0.85;
  private thunderShakePower = 0;
  private atmosphereFlashTimer = 0;
  private nudgeOffsetX = 0;
  private nudgeOffsetZ = 0;
  private lastThunderTime = -10;
  private pinchStartDist = 0;
  private pinchStartZoom = 1.0;

  // Arcade 3-letter initials entry state
  private initialsChars: [string, string, string] = ['A', 'A', 'A'];
  private initialsCursor = 0;
  private lastSavedRank = -1;

  // Base camera pose for smooth preset zoom & shake
  private baseCamPos = new THREE.Vector3(0.05, 18.4, 18.2);
  private baseCamTarget = new THREE.Vector3(0.05, 0.55, 0.05);

  // DOM refs
  private elScore = document.getElementById('hud-score')!;
  private elStory = document.getElementById('hud-story')!;
  private elBall = document.getElementById('hud-ball')!;
  private elMult = document.getElementById('hud-mult')!;
  private elBallAct = document.getElementById('hud-ball-act')!;
  private elDraculaStrip = document.getElementById('dracula-strip')!;
  private elDraculaStatus = document.getElementById('dracula-status')!;
  private elDraculaLetters: HTMLElement[] = Array.from(
    document.querySelectorAll('#dracula-strip .dracula-letter')
  );
  private elDraculaWordChips: HTMLElement[] = Array.from(
    document.querySelectorAll('#dracula-words-strip .dracula-word-chip')
  );
  private elHudModes = document.getElementById('hud-modes')!;
  private elToggleGoalsBtn = document.getElementById('btn-toggle-goals') as HTMLButtonElement;
  private elPillBribe = document.getElementById('pill-bribe')!;
  private elPillOutlane = document.getElementById('pill-outlane')!;
  private elPillTower = document.getElementById('pill-tower')!;
  private elPillLegacy = document.getElementById('pill-legacy')!;
  private elPillSkillShot = document.getElementById('pill-skillshot')!;
  private elPillMode1 = document.getElementById('pill-mode1')!;
  private elPillMode2 = document.getElementById('pill-mode2')!;
  private elPillMode3 = document.getElementById('pill-mode3')!;
  private elPillStake = document.getElementById('pill-stake')!;
  private elPillWizard = document.getElementById('pill-wizard')!;
  private elPillRaven = document.getElementById('pill-raven')!;
  private elPillNightLiving = document.getElementById('pill-night-living')!;
  private elPillRomani = document.getElementById('pill-romani')!;
  private elPillStoryCombo = document.getElementById('pill-story-combo')!;
  private elTimedFeatureBar = document.getElementById('timed-feature-bar')!;
  private elTimedFeatureName = document.getElementById('timed-feature-name')!;
  private elTimedFeatureTimer = document.getElementById('timed-feature-timer')!;
  private elTimedFeatureDetail = document.getElementById('timed-feature-detail')!;
  private elTimedFeatureFill = document.getElementById('timed-feature-fill')!;
  private elShotGuideText = document.getElementById('shot-guide-text')!;
  private elCamBtn = document.getElementById('btn-cam') as HTMLButtonElement;
  private elCallout = document.getElementById('callout-banner')!;
  private elWordBonusToast = document.getElementById('word-bonus-toast')!;
  private elJackpotBanner = document.getElementById('jackpot-banner')!;
  private elJackpotTitle = document.getElementById('jackpot-title')!;
  private elJackpotAmount = document.getElementById('jackpot-amount')!;
  private elSubtitle = document.getElementById('voice-subtitle')!;
  private elBribePanel = document.getElementById('bribe-panel')!;
  private elBribeCostText = document.getElementById('bribe-cost-text')!;
  private elBribeFill = document.getElementById('bribe-bar-fill')!;
  private elBallBonusOverlay = document.getElementById('ball-bonus-overlay')!;
  private elEpilogueOverlay = document.getElementById('epilogue-overlay')!;
  private elEpilogueEffectBadge = document.getElementById('epilogue-effect-badge')!;
  private elBbHeader = document.getElementById('bb-header')!;
  private elBbSub = document.getElementById('bb-sub')!;
  private elBbTownsfolk = document.getElementById('bb-townsfolk')!;
  private elBbStory = document.getElementById('bb-story')!;
  private elBbWords = document.getElementById('bb-words')!;
  private elBbWordsPts = document.getElementById('bb-words-pts')!;
  private elBbStake = document.getElementById('bb-stake')!;
  private elBbMult = document.getElementById('bb-mult')!;
  private elBbTotal = document.getElementById('bb-total')!;
  private elPlungerMeter = document.getElementById('plunger-meter')!;
  private elPlungerFill = document.getElementById('plunger-fill')!;
  private elPlungerSweetspot = document.getElementById('plunger-sweetspot')!;
  private elTitleOverlay = document.getElementById('title-overlay')!;
  private elTitleChampBadge = document.getElementById('title-champion-badge')!;
  private elTitleLbBtn = document.getElementById('btn-title-leaderboard') as HTMLButtonElement;
  private elTitleLbPanel = document.getElementById('title-leaderboard-panel')!;
  private elTitleLbList = document.getElementById('title-leaderboard-list')!;
  private elGameOverOverlay = document.getElementById('gameover-overlay')!;
  private elInitialsEntry = document.getElementById('initials-entry')!;
  private elInitialsHint = document.getElementById('initials-hint')!;
  private elInitialCharBoxes: HTMLButtonElement[] = [
    document.getElementById('init-char-0') as HTMLButtonElement,
    document.getElementById('init-char-1') as HTMLButtonElement,
    document.getElementById('init-char-2') as HTMLButtonElement,
  ];
  private elSaveInitialsBtn = document.getElementById('btn-save-initials') as HTMLButtonElement;
  private elGoLbList = document.getElementById('go-leaderboard-list')!;
  private elStartBtn = document.getElementById('btn-start') as HTMLButtonElement;
  private elTouchLaunch = document.getElementById('btn-touch-launch')!;
  private elTourBanner = document.getElementById('tour-banner')!;
  private elTourBadge = document.getElementById('tour-step-badge')!;
  private elTourTitle = document.getElementById('tour-title')!;
  private elTourDesc = document.getElementById('tour-desc')!;
  private elTourProgress = document.getElementById('tour-progress-fill')!;
  private elSkipTourBtn = document.getElementById('btn-skip-tour') as HTMLButtonElement;
  private elAtmosphereFlash = document.getElementById('atmosphere-flash') as HTMLElement | null;

  private calloutTimer = 0;
  private wordBonusTimer = 0;
  private jackpotTimer = 0;
  private subtitleTimer = 0;
  private tourTimer = 0;
  private readonly tourDuration = 6.2;
  private tourCamPos = new THREE.Vector3();
  private tourCamTarget = new THREE.Vector3();
  private prevGamepadButtons = { left: false, right: false, launch: false, bribe: false };

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.state = {
      screen: 'title',
      score: 0,
      highScore: DEFAULT_LEADERBOARD[0].score,
      leaderboard: DEFAULT_LEADERBOARD.map((e) => ({ ...e })),
      qualifiesForLeaderboard: false,
      initialsSubmitted: false,
      storyPoints: 0,
      storyPointsThisBall: 0,
      lives: 3,
      ballNumber: 1,
      ballActTitle: 'The Exile',
      maxBalls: 3,
      multiplier: 1,
      bonusMultiplier: 1,
      amuletLevel: 1,
      towerHits: 0,
      rampsCleared: 0,
      draculaLetters: [false, false, false, false, false, false, false],
      draculaCollectedCount: 0,
      draculaBonusWordsAwarded: [],
      wordBonusDoubleTimer: 0,
      lastWordBonus: null,
      wordsSpelledThisBall: [],
      towerUnlocked: false,
      towerUnlockTimer: 0,
      towerMultiballLocks: 0,
      houseTargetsHit: 0,
      totalHouseTargets: TABLE_LAYOUT.targets.length,
      hazardsKnockedDown: 0,
      townsfolkHitsThisBall: 0,
      townsfolkHitsTotal: 0,
      activeHazards: TABLE_LAYOUT.townsfolkHazards.length,
      silverStakeSecured: false,
      silverStakesSecuredTotal: 0,
      kickbackArmed: false,
      trapsTriggered: 0,
      multiballActive: false,
      multiballJackpotLit: false,
      storyHoardTimer: 0,
      ravenReady: true,
      ravenUsedThisBall: false,
      ravenCooldown: 0,
      bribeActive: false,
      bribeTimer: 0,
      bribeCost: 10000,
      bribeCount: 0,
      bribeUsedThisBall: false,
      ballSaveTimer: 0,
      ballBonusActive: false,
      ballBonusTimer: 0,
      ballBonusSummary: null,
      ball3MultiballSeen: false,
      epilogueShown: false,
      epilogueActive: false,
      modernLegacyActive: false,
      activeShotPrompt: 'PLUNGE FOR VISEGRÁD TOWER SKILL SHOT (100K)',
      lastJackpotText: null,
      jackpotsHit: 0,
      currentJackpotValue: 1000000,
      rightRampHits: 0,
      nightOfTheLivingActive: false,
      nightOfTheLivingCount: 0,
      leftRampStreak: 0,
      romaniMusicActive: false,
      romaniMusicTimer: 0,
      lastRampCombo: null,
      rampCombosHit: 0,
      activeBalls: 0,
      inShooterLane: false,
      plungerCharge: 0,
      skillShotActive: true,
      skillShotTimer: 0,
      skillShotLane: 1,
      skillShotsHit: 0,
      upperRollovers: [false, false, false],
      mode1ForgedLetterSpins: 0,
      mode1ForgedLetterComplete: false,
      mode2BrasovHits: 0,
      mode2SaxonRevengeComplete: false,
      mode3NurembergRamps: 0,
      mode3PamphletComplete: false,
      moldavianAllianceHits: 0,
      whitbyAbbeyLit: false,
      wizardModeActive: false,
      wizardModeTimer: 0,
      nurembergFrenzyActive: false,
      nurembergFrenzyTimer: 0,
      nurembergFrenzyHits: 0,
      nurembergFrenzyTotal: 0,
      ball2PressBumperHits: 0,
      ball2EscapeComboTimer: 0,
      ball2StoryCombosHit: 0,
      wallachianCampaignActive: false,
      wallachianCampaignTimer: 0,
      wallachianCampaignHits: 0,
      wallachianCampaignTotal: 0,
      ball3ThirdReignComboTimer: 0,
      ball3StoryCombosHit: 0,
      activeTimedFeatureName: null,
      activeTimedFeatureTimer: 0,
      modernTransylvaniaBg: false,
      stormIntensity: 0.14,
      lightningActive: false,
      ballistaLoaded: false,
      ballistaAimAngle: 0,
      ballistaShotsFired: 0,
      tiltWarnings: 0,
      tilted: false,
      cameraMode: 'classic',
      cameraZoom: 1.0,
      tourActive: false,
      tourStep: 0,
      lastVoiceKey: null,
      lastVoiceVariantId: null,
      voiceTriggerCount: 0,
      player: { x: 0, y: 0.21, z: 0, inShooter: true, onRamp: null },
    };

    void this.boot();
  }

  private triggerHaptic(kind: HapticKind): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(HAPTIC_PATTERNS[kind]);
      }
    } catch {
      // Ignore unsupported vibration environments
    }
    if (kind === 'flipper') {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.018);
    }
  }

  private triggerAtmosphereFlash(kind: 'storm' | 'crimson' | 'gold', durationSec = 0.28): void {
    if (!this.elAtmosphereFlash) return;
    this.elAtmosphereFlash.classList.remove('flash-storm', 'flash-crimson', 'flash-gold');
    this.elAtmosphereFlash.classList.add(`flash-${kind}`);
    this.atmosphereFlashTimer = Math.max(this.atmosphereFlashTimer, durationSec);
  }

  private triggerThunderEffect(
    intensity = 1.0,
    style: 'ambient' | 'ramp' | 'tower' | 'multiball' | 'story' = 'ambient'
  ): void {
    this.table.triggerLightning(intensity, style);
    const isHeavy = style === 'multiball' || style === 'tower' || (style === 'story' && intensity >= 1.1);
    const jolt =
      style === 'multiball'
        ? 0.24
        : style === 'tower'
          ? 0.18
          : style === 'story'
            ? 0.16
            : style === 'ramp'
              ? 0.14
              : 0.12;
    this.shakeIntensity = Math.max(this.shakeIntensity, jolt);

    // Rumbling low-frequency thunder tremor envelope
    const rumblePower =
      style === 'multiball'
        ? 0.20
        : style === 'tower' || style === 'story'
          ? 0.15
          : style === 'ramp'
            ? 0.12
            : 0.10;
    const rumbleDur = isHeavy ? 1.05 : 0.78;
    this.thunderShakePower = Math.max(this.thunderShakePower, rumblePower);
    this.thunderShakeDuration = Math.max(this.thunderShakeDuration, rumbleDur);
    this.thunderShakeTimer = Math.max(this.thunderShakeTimer, rumbleDur);

    this.triggerAtmosphereFlash(
      style === 'multiball' ? 'crimson' : style === 'story' ? 'gold' : 'storm',
      isHeavy ? 0.34 : 0.24
    );

    // Sync thunder roar audio & rumbling haptic vibration pattern whenever thunder roars
    if (this.elapsed - this.lastThunderTime >= 0.55) {
      this.lastThunderTime = this.elapsed;
      const vol =
        style === 'multiball'
          ? 0.98
          : style === 'tower'
            ? 0.86
            : style === 'story'
              ? 0.82
              : style === 'ramp'
                ? 0.68
                : 0.58;
      this.audio.playSfx('thunder', 0.05, vol);
      this.triggerHaptic(isHeavy ? 'thunder_heavy' : 'thunder');
    }
  }

  private handleStoryBeat(theme: StoryBeatTheme, title?: string, subtitle?: string): void {
    this.table.triggerStoryBeat(theme, theme === 'multiball' || theme === 'wizard' ? 1.2 : 1.0);
    if (theme === 'multiball') {
      this.triggerAtmosphereFlash('crimson', 0.42);
    } else if (theme === 'wizard' || theme === 'epilogue' || theme === 'hoard') {
      this.triggerAtmosphereFlash('gold', 0.38);
    } else {
      this.triggerAtmosphereFlash('storm', 0.32);
    }
    if (title && subtitle) {
      this.showSpecialBanner(title, subtitle, 'story');
    }
  }

  private async boot(): Promise<void> {
    this.initRenderer();
    this.audio = new AudioManager((text, durMs, speaker) =>
      this.showSubtitle(text, durMs / 1000, speaker)
    );
    this.table = new TableScene();
    this.physics = new PinballPhysics(this.table, this.state, {
      onSfx: (k, jitter, vol) => this.audio.playSfx(k, jitter, vol),
      onVoice: (k, opts) => {
        this.audio.playVoice(k, opts);
        this.state.lastVoiceKey = this.audio.lastVoiceKey;
        this.state.lastVoiceVariantId = this.audio.lastVoiceVariantId;
        this.state.voiceTriggerCount = this.audio.voiceTriggerCount;
      },
      onVoiceSequence: (keys, interrupt) => {
        this.audio.playVoiceSequence(keys, interrupt);
        this.state.lastVoiceKey = this.audio.lastVoiceKey;
        this.state.lastVoiceVariantId = this.audio.lastVoiceVariantId;
        this.state.voiceTriggerCount = this.audio.voiceTriggerCount;
      },
      onCallout: (text) => this.showCallout(text),
      onWordBonus: (text) => this.showWordBonusToast(text),
      onJackpot: (title, amountText, isSuper = false) =>
        this.showJackpotBanner(title, amountText, isSuper),
      onSpecialBanner: (title, subtitle, style) =>
        this.showSpecialBanner(title, subtitle, style),
      onStoryBeat: (theme, title, subtitle) =>
        this.handleStoryBeat(theme, title, subtitle),
      onRomaniMusic: (durationSec = 16) => this.audio.playRomaniMusic(durationSec),
      onLightning: (intensity = 1.0, style = 'ambient') =>
        this.triggerThunderEffect(intensity, style),
      onShake: (amount: number, dirX = 0, dirZ = 0) => {
        this.shakeIntensity = Math.max(this.shakeIntensity, amount);
        if (dirX !== 0) this.nudgeOffsetX = Math.max(-0.45, Math.min(0.45, this.nudgeOffsetX + dirX));
        if (dirZ !== 0) this.nudgeOffsetZ = Math.max(-0.35, Math.min(0.35, this.nudgeOffsetZ + dirZ));
      },
      onHaptic: (kind: HapticKind) => this.triggerHaptic(kind),
      onGameOver: () => this.handleGameOver(),
    });

    void Promise.all([loadHighScore(), loadLeaderboard()]).then(([hs, lb]) => {
      this.state.leaderboard = lb;
      const topLbScore = lb[0]?.score ?? 0;
      const best = Math.max(this.state.highScore, hs, topLbScore);
      this.state.highScore = best;
      this.renderLeaderboards();
    });

    await Promise.all([this.table.loadAssets(), this.physics.init()]);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.table.scene, this.camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.11,
      0.32,
      0.90
    );
    this.composer.addPass(bloom);
    this.composer.addPass(new OutputPass());

    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.paused = true;
    });

    const dummyBall = this.table.createBallMesh();
    dummyBall.position.set(0, -10, 0);
    await warmupShaders({
      renderer: this.renderer,
      scene: this.table.scene,
      camera: this.camera,
      composer: this.composer,
      deferredObjects: [dummyBall],
      textures: this.table.getTextures(),
    });
    this.table.removeBallMesh(dummyBall);

    this.bindInputs();
    this.registerWindowHandle();
    this.renderLeaderboards();

    this.elStartBtn.disabled = false;
    this.elStartBtn.dataset.gate = 'ready';
    this.elStartBtn.textContent = 'PLAY DRACUL';

    this.updateHud();
    this.timer.update();
    requestAnimationFrame((t) => this.loop(t));
  }

  private initRenderer(): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    // Far plane = 320 so 360-degree Sighisoara sky dome & Carpathian valley never clip on zoom out
    this.camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.4,
      320
    );

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 62.0;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minPolarAngle = 0.08;
    this.controls.enabled = false;

    this.applyCameraFraming();
  }

  private isTouchLayout(): boolean {
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 640;
  }

  private handleResize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    if (this.cameraMode !== 'orbit') {
      this.applyCameraFraming();
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);

    const isTouch = this.isTouchLayout();
    document.body.classList.toggle('touch-active', isTouch && this.state.screen === 'playing');
    this.applyDeviceCopy(isTouch);
  }

  private applyDeviceCopy(isTouch: boolean): void {
    const bbBtn = document.getElementById('btn-ball-bonus-continue');
    const epBtn = document.getElementById('btn-epilogue-continue');
    const bribeYes = document.getElementById('btn-bribe-yes');
    const bribeNo = document.getElementById('btn-bribe-no');
    if (bbBtn) bbBtn.textContent = isTouch ? 'CONTINUE' : 'CONTINUE [SPACE]';
    if (epBtn) epBtn.textContent = isTouch ? 'CONTINUE' : 'CONTINUE [SPACE]';
    if (bribeYes) bribeYes.textContent = isTouch ? 'BRIBE GUARD' : 'BRIBE GUARD [B]';
    if (bribeNo) bribeNo.textContent = isTouch ? 'LET DRAIN' : 'LET DRAIN [ESC]';
    this.elSkipTourBtn.textContent = isTouch ? 'SKIP' : 'SKIP [SPACE]';
    this.elInitialsHint.textContent = isTouch
      ? 'Tap arrows to pick 3 letters, then tap Save'
      : 'Type A to Z or use arrows, then press Enter or Save';
  }

  private setCameraMode(mode: CameraPreset, announce = false): void {
    this.cameraMode = mode;
    this.state.cameraMode = mode;
    this.elCamBtn.textContent = CAMERA_PRESET_LABELS[mode];
    this.controls.enabled = mode === 'orbit';
    if (mode === 'orbit') {
      this.controls.target.set(0.05, 0.8, -0.5);
      this.camera.fov = 50;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      if (announce) this.showCallout('FREE ORBIT / VR 360° VIEW: DRAG & ZOOM');
    } else {
      this.applyCameraFraming();
      this.camera.updateProjectionMatrix();
      if (announce) this.showCallout(CAMERA_PRESET_LABELS[mode]);
    }
  }

  private setCameraZoom(zoom: number): void {
    const clamped = Math.max(0.55, Math.min(2.4, zoom));
    this.targetZoom = clamped;
    this.cameraZoom = clamped;
    this.state.cameraZoom = Number(clamped.toFixed(2));
    if (this.cameraMode === 'orbit') {
      const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
      const baseDist = 24.0;
      offset.setLength(Math.max(this.controls.minDistance, Math.min(this.controls.maxDistance, baseDist * clamped)));
      this.camera.position.copy(this.controls.target).add(offset);
      this.controls.update();
    } else {
      this.applyCameraFraming();
    }
  }

  private adjustZoom(delta: number): void {
    const next = Math.max(0.55, Math.min(2.4, this.targetZoom + delta));
    this.targetZoom = next;
    this.state.cameraZoom = Number(next.toFixed(2));
    if (this.cameraMode === 'orbit') {
      const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
      const factor = delta > 0 ? 1.14 : 0.88;
      const newLen = Math.max(
        this.controls.minDistance,
        Math.min(this.controls.maxDistance, offset.length() * factor)
      );
      offset.setLength(newLen);
      this.camera.position.copy(this.controls.target).add(offset);
      this.controls.update();
    }
  }

  private applyCameraFraming(): void {
    const aspect = this.camera.aspect;
    const isPortrait = aspect < 0.85;

    if (this.cameraMode === 'classic') {
      if (isPortrait) {
        this.camera.fov = 52;
        this.baseCamPos.set(0.05, 20.2, 18.2);
        this.baseCamTarget.set(0.05, 0.4, 0.2);
      } else {
        this.camera.fov = 46;
        this.baseCamPos.set(0.05, 18.2, 18.0);
        this.baseCamTarget.set(0.05, 0.55, 0.05);
      }
    } else if (this.cameraMode === 'action') {
      if (isPortrait) {
        this.camera.fov = 56;
        this.baseCamPos.set(0.05, 16.2, 19.8);
        this.baseCamTarget.set(0.05, 0.55, 0.55);
      } else {
        this.camera.fov = 50;
        this.baseCamPos.set(0.05, 14.0, 18.6);
        this.baseCamTarget.set(0.05, 0.65, 0.65);
      }
    } else if (this.cameraMode === 'overhead') {
      if (isPortrait) {
        this.camera.fov = 52;
        this.baseCamPos.set(0.05, 27.5, 4.8);
        this.baseCamTarget.set(0.05, 0.0, 0.0);
      } else {
        this.camera.fov = 46;
        this.baseCamPos.set(0.05, 24.5, 5.2);
        this.baseCamTarget.set(0.05, 0.0, -0.2);
      }
    }

    if (this.cameraMode !== 'orbit') {
      const offset = new THREE.Vector3()
        .subVectors(this.baseCamPos, this.baseCamTarget)
        .multiplyScalar(this.cameraZoom);
      this.camera.position.copy(this.baseCamTarget).add(offset);
      this.camera.lookAt(this.baseCamTarget);
    }
  }

  private startGame(): void {
    this.audio.unlock();
    this.audio.resetVoiceState();
    this.state.screen = 'playing';
    this.state.qualifiesForLeaderboard = false;
    this.state.initialsSubmitted = false;
    this.lastSavedRank = -1;
    this.elTitleLbPanel.classList.remove('visible');
    this.elTitleLbBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.add('playing-active');
    this.elTitleOverlay.classList.add('hidden');
    this.elGameOverOverlay.classList.add('hidden');
    this.physics.resetGame();
    this.handleResize();
    this.table.triggerStoryBeat('act', 0.9);
    this.triggerThunderEffect(0.85, 'story');
    this.audio.playVoice('narrator_intro');
    this.state.lastVoiceKey = this.audio.lastVoiceKey;
    this.state.lastVoiceVariantId = this.audio.lastVoiceVariantId;
    this.state.voiceTriggerCount = this.audio.voiceTriggerCount;
    this.startTour();
    this.updateHud();
  }

  private startTour(): void {
    if (this.state.screen !== 'playing') return;
    this.state.tourActive = true;
    this.state.tourStep = 1;
    this.tourTimer = 0;
    this.table.setTourHighlight(1);
    this.elCallout.classList.remove('visible');
    this.calloutTimer = 0;
    this.elWordBonusToast.classList.remove('visible');
    this.wordBonusTimer = 0;
    this.applyTourUi(1, 0);
    this.elTourBanner.classList.add('visible');
    this.updateTourCamera(0);
  }

  private skipTour(announce = true): void {
    if (!this.state.tourActive) return;
    this.state.tourActive = false;
    this.state.tourStep = 0;
    this.tourTimer = 0;
    this.table.setTourHighlight(0);
    this.elTourBanner.classList.remove('visible');
    if (this.cameraMode !== 'orbit') {
      this.applyCameraFraming();
      this.camera.updateProjectionMatrix();
    }
    if (announce) {
      const targetDef = TABLE_LAYOUT.upperRollovers[this.state.skillShotLane];
      this.showCallout(
        targetDef
          ? `SKILL SHOT: ${targetDef.label.toUpperCase()}. HOLD SPACE TO PLUNGE!`
          : 'HOLD SPACE TO PLUNGE!'
      );
    }
    this.updateHud();
  }

  private applyTourUi(step: 1 | 2 | 3, progressPct: number): void {
    this.elTourProgress.style.width = `${Math.max(0, Math.min(100, progressPct))}%`;
    if (step === 1) {
      this.elTourBadge.textContent = '1 / 3';
      this.elTourTitle.textContent = 'SPELL DRACULA';
      this.elTourDesc.textContent =
        'Hit the glowing crimson house targets along both walls to unlock the Clock Tower.';
    } else if (step === 2) {
      this.elTourBadge.textContent = '2 / 3';
      this.elTourTitle.textContent = 'LOCK BALLS & STORY HOARD';
      this.elTourDesc.textContent =
        'Sink balls in the Hidden Caves & Pillory Stocks for 2× Story Hoard and Guard Bribes.';
    } else {
      this.elTourBadge.textContent = '3 / 3';
      this.elTourTitle.textContent = 'CLOCK TOWER & MULTIBALL';
      this.elTourDesc.textContent =
        'Shoot the unlocked Clock Tower Gate to launch 3-Ball Escape & 1M to 10M Jackpots!';
    }
  }

  private updateTourCamera(t: number): void {
    if (this.cameraMode === 'orbit') return;
    const smoothstep = (x: number): number => {
      const c = Math.max(0, Math.min(1, x));
      return c * c * (3 - 2 * c);
    };

    const p1a = new THREE.Vector3(2.8, 9.2, 4.4);
    const t1a = new THREE.Vector3(-2.6, 0.5, -1.6);
    const p1b = new THREE.Vector3(-2.4, 9.0, 4.2);
    const t1b = new THREE.Vector3(2.2, 0.5, -2.0);

    const p2a = new THREE.Vector3(-0.4, 8.6, 7.8);
    const t2a = new THREE.Vector3(-0.4, 0.35, 1.35);
    const p2b = new THREE.Vector3(0.4, 8.4, 7.4);
    const t2b = new THREE.Vector3(-0.2, 0.35, 1.0);

    const p3a = new THREE.Vector3(0.9, 8.6, 1.4);
    const t3a = new THREE.Vector3(-0.4, 1.4, -6.9);
    const p3b = new THREE.Vector3(-0.7, 9.0, 2.0);
    const t3b = new THREE.Vector3(-0.4, 1.4, -6.8);

    this.applyCameraFraming();
    const playPos = this.camera.position.clone();
    const playTarget = this.baseCamTarget.clone();

    if (t < 1.9) {
      const u = smoothstep(t / 1.9);
      this.tourCamPos.lerpVectors(p1a, p1b, u);
      this.tourCamTarget.lerpVectors(t1a, t1b, u);
    } else if (t < 2.25) {
      const u = smoothstep((t - 1.9) / 0.35);
      this.tourCamPos.lerpVectors(p1b, p2a, u);
      this.tourCamTarget.lerpVectors(t1b, t2a, u);
    } else if (t < 3.8) {
      const u = smoothstep((t - 2.25) / 1.55);
      this.tourCamPos.lerpVectors(p2a, p2b, u);
      this.tourCamTarget.lerpVectors(t2a, t2b, u);
    } else if (t < 4.15) {
      const u = smoothstep((t - 3.8) / 0.35);
      this.tourCamPos.lerpVectors(p2b, p3a, u);
      this.tourCamTarget.lerpVectors(t2b, t3a, u);
    } else if (t < 5.5) {
      const u = smoothstep((t - 4.15) / 1.35);
      this.tourCamPos.lerpVectors(p3a, p3b, u);
      this.tourCamTarget.lerpVectors(t3a, t3b, u);
    } else {
      const u = smoothstep((t - 5.5) / (this.tourDuration - 5.5));
      this.tourCamPos.lerpVectors(p3b, playPos, u);
      this.tourCamTarget.lerpVectors(t3b, playTarget, u);
    }

    this.camera.position.copy(this.tourCamPos);
    this.camera.lookAt(this.tourCamTarget);
  }

  private stepTour(dt: number): void {
    if (!this.state.tourActive) return;
    this.tourTimer += dt;
    if (this.tourTimer >= this.tourDuration) {
      this.skipTour(true);
      return;
    }
    const step: 1 | 2 | 3 = this.tourTimer < 1.9 ? 1 : this.tourTimer < 3.8 ? 2 : 3;
    if (this.state.tourStep !== step) {
      this.state.tourStep = step;
      this.table.setTourHighlight(step);
    }
    this.applyTourUi(step, (this.tourTimer / this.tourDuration) * 100);
    this.updateTourCamera(this.tourTimer);
  }

  private renderLeaderboardList(container: HTMLElement, highlightRank = -1): void {
    const entries = this.state.leaderboard;
    container.innerHTML = '';
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const row = document.createElement('div');
      row.className = 'lb-row';
      if (i === 0) row.classList.add('top-rank');
      if (i === highlightRank) row.classList.add('highlight');

      const rankEl = document.createElement('span');
      rankEl.className = 'lb-rank';
      rankEl.textContent = `#${i + 1}`;

      const initEl = document.createElement('span');
      initEl.className = 'lb-initials';
      initEl.textContent = e.initials;

      const scoreEl = document.createElement('span');
      scoreEl.className = 'lb-score';
      scoreEl.textContent = e.score.toLocaleString();

      const dateEl = document.createElement('span');
      dateEl.className = 'lb-date';
      dateEl.textContent = e.date;

      row.append(rankEl, initEl, scoreEl, dateEl);
      container.appendChild(row);
    }
  }

  private renderLeaderboards(): void {
    const champ = this.state.leaderboard[0];
    if (champ) {
      this.elTitleChampBadge.textContent = `GRAND CHAMPION: ${champ.initials} • ${champ.score.toLocaleString()}`;
    }
    this.renderLeaderboardList(this.elTitleLbList, -1);
    this.renderLeaderboardList(this.elGoLbList, this.lastSavedRank);
  }

  private updateInitialsUi(): void {
    for (let i = 0; i < 3; i++) {
      const box = this.elInitialCharBoxes[i];
      if (!box) continue;
      box.textContent = this.initialsChars[i];
      box.classList.toggle('active', i === this.initialsCursor);
    }
  }

  private stepInitialSlot(slot: number, dir: 1 | -1): void {
    if (slot < 0 || slot > 2) return;
    this.initialsCursor = slot;
    const code = this.initialsChars[slot].charCodeAt(0) - 65;
    const next = (code + dir + 26) % 26;
    this.initialsChars[slot] = String.fromCharCode(65 + next);
    this.audio.playSfx('target', 0.08, 0.55);
    this.triggerHaptic('target');
    this.updateInitialsUi();
  }

  private submitInitials(overrideInitials?: string): boolean {
    if (!this.state.qualifiesForLeaderboard || this.state.initialsSubmitted) return false;
    const raw = overrideInitials ?? this.initialsChars.join('');
    const clean = sanitizeInitials(raw);
    const { entries, rank } = insertLeaderboardEntry(
      this.state.leaderboard,
      clean,
      this.state.score,
      this.state.storyPoints
    );
    this.state.leaderboard = entries;
    this.state.initialsSubmitted = true;
    this.lastSavedRank = rank;
    if (entries[0] && entries[0].score > this.state.highScore) {
      this.state.highScore = entries[0].score;
      saveHighScore(this.state.highScore);
    }
    void saveLeaderboard(entries);
    this.elInitialsEntry.classList.remove('visible');
    this.renderLeaderboards();
    document.getElementById('go-best')!.textContent = this.state.highScore.toLocaleString();
    this.audio.playSfx('word_bonus', 0.02, 0.9);
    this.triggerHaptic('jackpot');
    return true;
  }

  private handleGameOver(): void {
    this.skipTour(false);
    this.state.epilogueActive = false;
    this.state.ballBonusActive = false;
    this.state.bribeActive = false;
    this.elEpilogueOverlay.classList.remove('visible');
    this.elBallBonusOverlay.classList.remove('visible');
    this.elBribePanel.classList.remove('visible');
    document.body.classList.remove('touch-active', 'modal-open', 'tour-open');
    saveHighScore(this.state.highScore);
    document.getElementById('go-score')!.textContent = this.state.score.toLocaleString();
    document.getElementById('go-best')!.textContent = this.state.highScore.toLocaleString();
    document.getElementById('go-story')!.textContent = String(this.state.storyPoints);
    document.getElementById('go-ramps')!.textContent = String(this.state.rampsCleared);

    const qualifies = qualifiesForLeaderboard(this.state.score, this.state.leaderboard);
    this.state.qualifiesForLeaderboard = qualifies;
    this.state.initialsSubmitted = false;
    this.lastSavedRank = -1;
    if (qualifies) {
      this.initialsChars = ['A', 'A', 'A'];
      this.initialsCursor = 0;
      this.updateInitialsUi();
    }
    this.elInitialsEntry.classList.toggle('visible', qualifies);
    this.renderLeaderboards();
    this.elGameOverOverlay.classList.remove('hidden');
  }

  private showCallout(text: string): void {
    this.elCallout.textContent = text;
    this.elCallout.classList.add('visible');
    this.calloutTimer = 2.4;
  }

  private showWordBonusToast(text: string): void {
    this.elWordBonusToast.textContent = text;
    this.elWordBonusToast.classList.add('visible');
    this.wordBonusTimer = 3.4;
  }

  private showJackpotBanner(title: string, amountText: string, isSuper = false): void {
    this.elJackpotTitle.textContent = `${title}!`;
    this.elJackpotAmount.textContent = amountText;
    this.elJackpotBanner.classList.remove('eerie', 'festive', 'multiball', 'story');
    this.elJackpotBanner.classList.toggle('super', isSuper);
    this.elJackpotBanner.classList.add('visible');
    this.jackpotTimer = isSuper ? 3.2 : 2.6;
  }

  private showSpecialBanner(
    title: string,
    subtitle: string,
    style: 'eerie' | 'festive' | 'multiball' | 'story'
  ): void {
    this.elJackpotTitle.textContent = style === 'story' ? title : `${title}!`;
    this.elJackpotAmount.textContent = subtitle;
    this.elJackpotBanner.classList.remove('super', 'eerie', 'festive', 'multiball', 'story');
    this.elJackpotBanner.classList.add(style, 'visible');
    this.jackpotTimer = style === 'multiball' ? 3.8 : style === 'story' ? 3.5 : 3.2;
  }

  private showSubtitle(text: string, durationSec: number, speaker: VoiceSpeaker = 'vlad'): void {
    this.elSubtitle.textContent = text;
    this.elSubtitle.classList.remove(
      'speaker-vlad',
      'speaker-guard',
      'speaker-townsfolk',
      'speaker-narrator',
      'speaker-corvinus',
      'speaker-pope',
      'speaker-merchant',
      'speaker-printer',
      'speaker-historian',
      'speaker-stephen',
      'speaker-stoker'
    );
    this.elSubtitle.classList.add(`speaker-${speaker}`, 'visible');
    this.subtitleTimer = durationSec;
  }

  private bindInputs(): void {
    this.elStartBtn.addEventListener('click', () => {
      if (!this.elStartBtn.disabled) this.startGame();
    });
    document.getElementById('btn-restart')!.addEventListener('click', () => this.startGame());

    // Title screen High Scores toggle
    this.elTitleLbBtn.addEventListener('click', () => {
      this.audio.unlock();
      const visible = this.elTitleLbPanel.classList.toggle('visible');
      this.elTitleLbBtn.setAttribute('aria-expanded', String(visible));
      if (visible) this.renderLeaderboards();
    });
    document.getElementById('btn-close-title-lb')?.addEventListener('click', () => {
      this.elTitleLbPanel.classList.remove('visible');
      this.elTitleLbBtn.setAttribute('aria-expanded', 'false');
    });

    // Game Over 3-letter arcade initials touch/click controls
    const stepButtons = Array.from(
      document.querySelectorAll<HTMLButtonElement>('#initials-entry .initial-step-btn')
    );
    for (const btn of stepButtons) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.audio.unlock();
        const slot = Number(btn.dataset.slot ?? '0');
        const dir = Number(btn.dataset.dir ?? '1') >= 0 ? 1 : -1;
        this.stepInitialSlot(slot, dir);
      });
    }
    for (let i = 0; i < this.elInitialCharBoxes.length; i++) {
      const box = this.elInitialCharBoxes[i];
      box?.addEventListener('click', (e) => {
        e.preventDefault();
        this.audio.unlock();
        this.initialsCursor = i;
        this.updateInitialsUi();
      });
    }
    this.elSaveInitialsBtn.addEventListener('click', (e) => {
      e.preventDefault();
      this.audio.unlock();
      this.submitInitials();
    });

    this.elToggleGoalsBtn.addEventListener('click', () => {
      const expanded = this.elHudModes.classList.toggle('expanded');
      this.elToggleGoalsBtn.setAttribute('aria-expanded', String(expanded));
    });

    document.getElementById('btn-mute')!.addEventListener('click', (e) => {
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      (e.currentTarget as HTMLButtonElement).textContent = muted ? 'MUTE' : 'SFX';
    });

    this.elCamBtn.addEventListener('click', () => {
      const idx = CAMERA_PRESET_ORDER.indexOf(this.cameraMode);
      const next = CAMERA_PRESET_ORDER[(idx + 1) % CAMERA_PRESET_ORDER.length];
      this.setCameraMode(next, true);
    });

    document.getElementById('btn-zoom-in')!.addEventListener('click', () => {
      this.adjustZoom(-0.18);
    });
    document.getElementById('btn-zoom-out')!.addEventListener('click', () => {
      this.adjustZoom(0.18);
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.cameraMode === 'orbit') return;
        e.preventDefault();
        const delta = Math.sign(e.deltaY) * 0.1;
        this.adjustZoom(delta);
      },
      { passive: false }
    );

    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        if (this.cameraMode === 'orbit' || e.touches.length !== 2) return;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        this.pinchStartDist = Math.hypot(dx, dy);
        this.pinchStartZoom = this.targetZoom;
      },
      { passive: true }
    );
    this.canvas.addEventListener(
      'touchmove',
      (e) => {
        if (this.cameraMode === 'orbit' || e.touches.length !== 2 || this.pinchStartDist < 10) return;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const ratio = this.pinchStartDist / Math.max(10, dist);
        this.targetZoom = Math.max(0.55, Math.min(2.4, this.pinchStartZoom * ratio));
        this.state.cameraZoom = Number(this.targetZoom.toFixed(2));
      },
      { passive: true }
    );

    document.getElementById('btn-bribe-yes')!.addEventListener('click', () => {
      this.physics.acceptBribe();
    });
    document.getElementById('btn-bribe-no')!.addEventListener('click', () => {
      this.physics.declineBribe();
    });
    document.getElementById('btn-ball-bonus-continue')!.addEventListener('click', () => {
      this.physics.dismissBallBonus();
    });
    document.getElementById('btn-epilogue-continue')!.addEventListener('click', () => {
      this.physics.dismissEpilogue();
    });

    this.elSkipTourBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.unlock();
      this.skipTour(true);
    });

    this.canvas.addEventListener('pointerdown', () => {
      if (this.state.screen === 'playing' && this.state.tourActive) {
        this.audio.unlock();
        this.skipTour(true);
      }
    });

    document.getElementById('btn-launch-desktop')!.addEventListener('click', () => {
      this.audio.unlock();
      if (this.state.screen === 'playing') {
        if (this.state.tourActive) {
          this.skipTour(true);
          return;
        }
        if (this.state.ballistaLoaded) {
          this.physics.fireBallista();
          return;
        }
        if (this.state.inShooterLane) {
          this.physics.launchShooterBall(0.66);
        }
      }
    });

    window.addEventListener('keydown', (e) => {
      this.audio.unlock();

      // Arcade 3-letter initials keyboard entry on Game Over
      if (
        this.state.screen === 'gameover' &&
        this.state.qualifiesForLeaderboard &&
        !this.state.initialsSubmitted
      ) {
        if (/^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          this.initialsChars[this.initialsCursor] = e.key.toUpperCase();
          this.initialsCursor = Math.min(2, this.initialsCursor + 1);
          this.audio.playSfx('target', 0.08, 0.55);
          this.updateInitialsUi();
          return;
        }
        if (e.code === 'ArrowUp') {
          e.preventDefault();
          this.stepInitialSlot(this.initialsCursor, 1);
          return;
        }
        if (e.code === 'ArrowDown') {
          e.preventDefault();
          this.stepInitialSlot(this.initialsCursor, -1);
          return;
        }
        if (e.code === 'ArrowLeft') {
          e.preventDefault();
          this.initialsCursor = (this.initialsCursor + 2) % 3;
          this.updateInitialsUi();
          return;
        }
        if (e.code === 'ArrowRight') {
          e.preventDefault();
          this.initialsCursor = (this.initialsCursor + 1) % 3;
          this.updateInitialsUi();
          return;
        }
        if (e.code === 'Backspace') {
          e.preventDefault();
          this.initialsCursor = Math.max(0, this.initialsCursor - 1);
          this.initialsChars[this.initialsCursor] = 'A';
          this.updateInitialsUi();
          return;
        }
        if (e.code === 'Enter') {
          e.preventDefault();
          this.submitInitials();
          return;
        }
        return;
      }

      if (e.code === 'KeyC' && !e.repeat) {
        const idx = CAMERA_PRESET_ORDER.indexOf(this.cameraMode);
        const next = CAMERA_PRESET_ORDER[(idx + 1) % CAMERA_PRESET_ORDER.length];
        this.setCameraMode(next, true);
        return;
      }
      if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        this.adjustZoom(-0.15);
        return;
      }
      if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        this.adjustZoom(0.15);
        return;
      }

      if (this.state.screen === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
        if (!this.elStartBtn.disabled) this.startGame();
        return;
      }
      if (this.state.screen !== 'playing') return;

      if (this.state.tourActive) {
        if (
          e.code === 'Space' ||
          e.code === 'Enter' ||
          e.code === 'Escape' ||
          e.code === 'ArrowDown' ||
          e.code === 'KeyZ' ||
          e.code === 'KeyX' ||
          e.code === 'KeyA' ||
          e.code === 'KeyD' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight' ||
          e.code === 'Slash'
        ) {
          e.preventDefault();
          this.skipTour(true);
          return;
        }
      }

      if (this.state.epilogueActive) {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          this.physics.dismissEpilogue();
        }
        return;
      }

      if (this.state.ballBonusActive) {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          this.physics.dismissBallBonus();
        }
        return;
      }

      if (this.state.bribeActive) {
        if (e.code === 'KeyB' || e.code === 'Enter') {
          e.preventDefault();
          this.physics.acceptBribe();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          this.physics.declineBribe();
        }
        return;
      }

      if (e.code === 'KeyZ' || e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.physics.leftPressed = true;
      }
      if (e.code === 'KeyX' || e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Slash') {
        this.physics.rightPressed = true;
      }
      if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') {
        e.preventDefault();
        if (this.state.ballistaLoaded && !e.repeat) {
          this.physics.fireBallista();
          return;
        }
        this.physics.plungerHeld = true;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (!e.repeat) {
          const dir = e.code === 'ShiftLeft' ? 1 : e.code === 'ShiftRight' ? -1 : 0;
          this.physics.nudgeTable(dir);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyZ' || e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.physics.leftPressed = false;
      }
      if (e.code === 'KeyX' || e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'Slash') {
        this.physics.rightPressed = false;
      }
      if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') {
        if (this.physics.plungerHeld && this.state.inShooterLane) {
          this.physics.launchShooterBall();
        }
        this.physics.plungerHeld = false;
      }
    });

    const bindHoldBtn = (
      el: HTMLElement,
      onDown: () => void,
      onUp: () => void
    ) => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.unlock();
        el.classList.add('pressed');
        onDown();
      });
      const release = (e: Event) => {
        e.preventDefault();
        el.classList.remove('pressed');
        onUp();
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('pointerleave', release);
    };

    bindHoldBtn(
      document.getElementById('btn-left-flipper')!,
      () => {
        if (this.state.tourActive) {
          this.skipTour(true);
          return;
        }
        this.physics.leftPressed = true;
      },
      () => {
        this.physics.leftPressed = false;
      }
    );
    bindHoldBtn(
      document.getElementById('btn-right-flipper')!,
      () => {
        if (this.state.tourActive) {
          this.skipTour(true);
          return;
        }
        this.physics.rightPressed = true;
      },
      () => {
        this.physics.rightPressed = false;
      }
    );
    document.getElementById('btn-touch-nudge')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      if (this.state.screen === 'playing') {
        this.physics.nudgeTable(0);
      }
    });

    // Touch Plunger supporting Tap, Hold-to-Charge, and Pull-Down Drag
    let launchPointerId: number | null = null;
    let launchStartY = 0;
    let launchStartMs = 0;
    let launchDragged = false;
    this.elTouchLaunch.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      if (this.state.tourActive) {
        this.skipTour(true);
        return;
      }
      if (this.state.ballistaLoaded) {
        this.physics.fireBallista();
        return;
      }
      launchPointerId = e.pointerId;
      launchStartY = e.clientY;
      launchStartMs = performance.now();
      launchDragged = false;
      this.elTouchLaunch.classList.add('pressed');
      try {
        this.elTouchLaunch.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic pointer events may not support capture
      }
      this.physics.plungerHeld = true;
    });
    this.elTouchLaunch.addEventListener('pointermove', (e) => {
      if (launchPointerId !== e.pointerId || !this.state.inShooterLane) return;
      const pullPx = e.clientY - launchStartY;
      if (pullPx > 8) {
        launchDragged = true;
        this.physics.plungerHeld = false;
        this.state.plungerCharge = Math.max(0.24, Math.min(1.0, pullPx / 110));
      }
    });
    const finishTouchLaunch = (e: PointerEvent) => {
      if (launchPointerId !== e.pointerId) return;
      e.preventDefault();
      launchPointerId = null;
      this.elTouchLaunch.classList.remove('pressed');
      if (this.state.inShooterLane) {
        const elapsedMs = performance.now() - launchStartMs;
        if (launchDragged) {
          this.physics.launchShooterBall(this.state.plungerCharge);
        } else if (elapsedMs < 160 && this.state.plungerCharge < 0.3) {
          this.physics.launchShooterBall(0.64);
        } else {
          this.physics.launchShooterBall();
        }
      }
      this.physics.plungerHeld = false;
    };
    this.elTouchLaunch.addEventListener('pointerup', finishTouchLaunch);
    this.elTouchLaunch.addEventListener('pointercancel', finishTouchLaunch);
  }

  private pollHardwareGamepad(): void {
    const pads = navigator.getGamepads?.();
    if (!pads) return;
    const pad = pads[0];
    if (!pad || this.state.screen !== 'playing') return;

    const left = Boolean(pad.buttons[4]?.pressed || pad.buttons[6]?.pressed || pad.buttons[14]?.pressed);
    const right = Boolean(pad.buttons[5]?.pressed || pad.buttons[7]?.pressed || pad.buttons[15]?.pressed);
    const launch = Boolean(pad.buttons[0]?.pressed);
    const bribe = Boolean(pad.buttons[1]?.pressed || pad.buttons[2]?.pressed);

    if (this.state.tourActive) {
      const anyNewPress =
        (left && !this.prevGamepadButtons.left) ||
        (right && !this.prevGamepadButtons.right) ||
        (launch && !this.prevGamepadButtons.launch) ||
        (bribe && !this.prevGamepadButtons.bribe);
      if (anyNewPress) this.skipTour(true);
      this.prevGamepadButtons = { left, right, launch, bribe };
      return;
    }

    if (left !== this.prevGamepadButtons.left) this.physics.leftPressed = left;
    if (right !== this.prevGamepadButtons.right) this.physics.rightPressed = right;
    if (launch && !this.prevGamepadButtons.launch) {
      if (this.state.ballistaLoaded) {
        this.physics.fireBallista();
      } else {
        this.physics.plungerHeld = true;
      }
    }
    if (!launch && this.prevGamepadButtons.launch) {
      if (this.state.inShooterLane) this.physics.launchShooterBall();
      this.physics.plungerHeld = false;
    }
    if (bribe && !this.prevGamepadButtons.bribe && this.state.bribeActive) {
      this.physics.acceptBribe();
    }

    this.prevGamepadButtons = { left, right, launch, bribe };
  }

  private updateHud(): void {
    this.elScore.textContent = this.state.score.toLocaleString();
    this.elStory.textContent = this.state.storyPoints.toLocaleString();
    this.elBall.textContent = `${this.state.ballNumber} / ${this.state.maxBalls}`;
    this.elBallAct.textContent = this.state.ballActTitle;
    const totalMult =
      this.state.multiplier *
      (this.state.storyHoardTimer > 0 ? 2 : 1) *
      (this.state.wordBonusDoubleTimer > 0 ? 2 : 1) *
      (this.state.wizardModeActive ? 3 : 1) *
      (this.state.modernLegacyActive ? 2 : 1);
    this.elMult.textContent = `${totalMult}x`;
    this.elPillLegacy.style.display = this.state.modernLegacyActive ? '' : 'none';

    // DRACULA letter tracker bar
    for (let i = 0; i < this.elDraculaLetters.length; i++) {
      this.elDraculaLetters[i].classList.toggle('lit', Boolean(this.state.draculaLetters[i]));
    }
    const awardedSet = new Set(this.state.draculaBonusWordsAwarded);
    for (const chip of this.elDraculaWordChips) {
      const word = chip.dataset.word as typeof this.state.draculaBonusWordsAwarded[number] | undefined;
      const isAwarded = Boolean(word && awardedSet.has(word));
      chip.classList.toggle('awarded', isAwarded);
      const isDualActive = word === 'DUAL' && this.state.wordBonusDoubleTimer > 0;
      chip.classList.toggle('active-2x', isDualActive);
      if (word === 'DUAL') {
        chip.textContent = isDualActive
          ? `DUAL 2x (${Math.ceil(this.state.wordBonusDoubleTimer)}s)`
          : 'DUAL';
      }
    }
    const isUnlockedOrMulti = this.state.towerUnlocked || this.state.multiballActive;
    this.elDraculaStrip.classList.toggle('unlocked', isUnlockedOrMulti);
    if (this.state.multiballActive) {
      this.elDraculaStatus.textContent = this.state.multiballJackpotLit
        ? 'JACKPOT LIT!'
        : 'RE-LIGHT JACKPOT';
    } else if (this.state.towerUnlocked) {
      const secs = Math.max(0, Math.ceil(this.state.towerUnlockTimer));
      this.elDraculaStatus.textContent = `LOCK ${this.state.towerMultiballLocks}/2 (${secs}s)`;
    } else {
      this.elDraculaStatus.textContent = `LOCKED ${this.state.draculaCollectedCount}/7`;
    }

    // Skill Shot: Visegrád Tower
    if (this.elPillSkillShot) {
      const targetDef = TABLE_LAYOUT.upperRollovers[this.state.skillShotLane];
      const laneName = targetDef ? targetDef.label : 'Visegrád Tower';
      if (this.state.skillShotActive && this.state.inShooterLane) {
        this.elPillSkillShot.textContent = `Skill Shot: ${laneName}`;
        this.elPillSkillShot.className = 'mode-pill active-gold';
      } else if (this.state.skillShotActive && this.state.skillShotTimer > 0) {
        this.elPillSkillShot.textContent = `Skill Shot ${Math.ceil(this.state.skillShotTimer)}s: ${laneName}`;
        this.elPillSkillShot.className = 'mode-pill active-gold';
      } else if (this.state.skillShotsHit > 0) {
        this.elPillSkillShot.textContent = `Visegrád Lock ×${this.state.skillShotsHit}`;
        this.elPillSkillShot.className = 'mode-pill active-silver';
      } else {
        const litCount = this.state.upperRollovers.filter(Boolean).length;
        this.elPillSkillShot.textContent = `Visegrád Arch ${litCount}/3`;
        this.elPillSkillShot.className = litCount > 0 ? 'mode-pill active-gold' : 'mode-pill';
      }
    }

    // The Forged Letter (Royal Seal Spinner)
    if (this.state.mode1ForgedLetterComplete) {
      this.elPillMode1.textContent = 'Forged Letter ✓';
      this.elPillMode1.className = 'mode-pill active-gold';
    } else if (this.state.mode1ForgedLetterSpins > 0) {
      this.elPillMode1.textContent = `Royal Seal (${Math.min(FORGED_LETTER_SPINS_REQUIRED, this.state.mode1ForgedLetterSpins)}/${FORGED_LETTER_SPINS_REQUIRED})`;
      this.elPillMode1.className = 'mode-pill active-silver';
    } else {
      this.elPillMode1.textContent = 'Forged Letter';
      this.elPillMode1.className = 'mode-pill';
    }

    // Saxon Merchants' Revenge (Brașov Market Bumpers)
    if (this.state.mode2SaxonRevengeComplete) {
      this.elPillMode2.textContent = 'Brașov Super Jets ✓';
      this.elPillMode2.className = 'mode-pill active-gold';
    } else if (this.state.mode2BrasovHits > 0) {
      this.elPillMode2.textContent = `Brașov (${Math.min(BRASOV_BUMPER_HITS_REQUIRED, this.state.mode2BrasovHits)}/${BRASOV_BUMPER_HITS_REQUIRED})`;
      this.elPillMode2.className = 'mode-pill active-silver';
    } else {
      this.elPillMode2.textContent = 'Brașov Market';
      this.elPillMode2.className = 'mode-pill';
    }

    // Pamphlet Exaggerations (Nuremberg Press Ramp)
    if (this.state.mode3PamphletComplete) {
      this.elPillMode3.textContent = 'Myth Debunked ✓';
      this.elPillMode3.className = 'mode-pill active-gold';
    } else if (this.state.mode3NurembergRamps > 0) {
      this.elPillMode3.textContent = `Nuremberg (${Math.min(NUREMBERG_RAMPS_REQUIRED, this.state.mode3NurembergRamps)}/${NUREMBERG_RAMPS_REQUIRED})`;
      this.elPillMode3.className = 'mode-pill active-silver';
    } else {
      this.elPillMode3.textContent = 'Nuremberg Press';
      this.elPillMode3.className = 'mode-pill';
    }

    // Silver Stake Townsfolk Objective
    if (this.state.silverStakeSecured) {
      this.elPillStake.textContent = 'Silver Stake Secured ✓';
      this.elPillStake.className = 'mode-pill active-gold';
    } else {
      this.elPillStake.textContent = 'Silver Stake';
      this.elPillStake.className = 'mode-pill active-silver';
    }

    // Guard Bribe escalating cost & per-ball availability pill
    if (this.state.bribeUsedThisBall) {
      this.elPillBribe.textContent = 'Bribe: Used (1/Ball)';
      this.elPillBribe.className = 'mode-pill';
    } else if (this.state.storyPoints >= this.state.bribeCost) {
      this.elPillBribe.textContent = `Bribe Ready: ${this.state.bribeCost.toLocaleString()}`;
      this.elPillBribe.className = 'mode-pill active-gold';
    } else {
      this.elPillBribe.textContent = `Bribe: ${this.state.bribeCost.toLocaleString()}`;
      this.elPillBribe.className = 'mode-pill';
    }

    // Left Outlane Kickback status pill (earned only by spelling DRACULA)
    if (this.state.kickbackArmed) {
      this.elPillOutlane.textContent = 'Kickback: Left';
      this.elPillOutlane.className = 'mode-pill active-gold';
    } else {
      this.elPillOutlane.textContent = 'Kickback: Off';
      this.elPillOutlane.className = 'mode-pill';
    }

    // Multiball / Progressive Jackpot status pill
    const nextJackpotM = (this.state.currentJackpotValue / 1000000).toFixed(0);
    if (this.state.multiballActive) {
      const jpTag = this.state.multiballJackpotLit ? `${nextJackpotM}M LIT` : 'RE-LIGHT JP';
      this.elPillTower.textContent = `MULTIBALL (${this.state.activeBalls}) • ${jpTag}`;
      this.elPillTower.className = this.state.nightOfTheLivingActive
        ? 'mode-pill active-eerie'
        : 'mode-pill active-crimson';
    } else if (this.state.moldavianAllianceHits > 0) {
      this.elPillTower.textContent = `Alliance ${this.state.moldavianAllianceHits}/5 • ${nextJackpotM}M`;
      this.elPillTower.className = 'mode-pill active-crimson';
    } else {
      this.elPillTower.textContent = `Jackpot: ${nextJackpotM}M`;
      this.elPillTower.className = 'mode-pill';
    }

    // Right Ramp: Night of the Living (15 Hits -> 2-Ball Multiball)
    if (this.state.nightOfTheLivingActive) {
      this.elPillNightLiving.textContent = 'NIGHT OF THE LIVING!';
      this.elPillNightLiving.className = 'mode-pill active-eerie';
    } else {
      this.elPillNightLiving.textContent = `Right Ramp ${this.state.rightRampHits}/15`;
      this.elPillNightLiving.className =
        this.state.rightRampHits >= 12
          ? 'mode-pill active-eerie'
          : this.state.rightRampHits > 0
            ? 'mode-pill active-silver'
            : 'mode-pill';
    }

    // Left Ramp: 3x in a Row -> Romani Music Bonus
    if (this.state.romaniMusicActive) {
      this.elPillRomani.textContent = `Romani Music ${Math.ceil(this.state.romaniMusicTimer)}s`;
      this.elPillRomani.className = 'mode-pill active-gold';
    } else {
      this.elPillRomani.textContent = `Left 3× (${this.state.leftRampStreak}/3)`;
      this.elPillRomani.className =
        this.state.leftRampStreak > 0 ? 'mode-pill active-gold' : 'mode-pill';
    }

    // Bram Stoker's Library (1890s) via Center Whitby Abbey Scoop
    const modesDone =
      (this.state.mode1ForgedLetterComplete ? 1 : 0) +
      (this.state.mode2SaxonRevengeComplete ? 1 : 0) +
      (this.state.mode3PamphletComplete ? 1 : 0);
    this.elToggleGoalsBtn.textContent = `GOALS ${modesDone}/3`;
    if (this.state.wizardModeActive) {
      this.elPillWizard.textContent = `Stoker's Library ${Math.ceil(this.state.wizardModeTimer)}s`;
      this.elPillWizard.className = 'mode-pill active-crimson';
    } else if (this.state.whitbyAbbeyLit) {
      this.elPillWizard.textContent = 'SHOOT WHITBY ABBEY!';
      this.elPillWizard.className = 'mode-pill active-gold';
    } else {
      this.elPillWizard.textContent = `Whitby Abbey (${modesDone}/3)`;
      this.elPillWizard.className = 'mode-pill';
    }

    // Crow Save Limit (1/Game)
    if (this.state.ravenReady && !this.state.ravenUsedThisBall) {
      this.elPillRaven.textContent = 'Crow: 1 Left';
      this.elPillRaven.className = 'mode-pill active-silver';
    } else {
      this.elPillRaven.textContent = 'Crow: Used';
      this.elPillRaven.className = 'mode-pill';
    }

    // Primed Ball 2 / Ball 3 Timed Story Combo pill (hidden unless active)
    if (this.state.ball3ThirdReignComboTimer > 0 && this.state.ballNumber === 3) {
      this.elPillStoryCombo.style.display = '';
      this.elPillStoryCombo.textContent = `The Return ${Math.ceil(this.state.ball3ThirdReignComboTimer)}s`;
      this.elPillStoryCombo.className = 'mode-pill active-crimson';
    } else if (this.state.ball2EscapeComboTimer > 0 && this.state.ballNumber === 2) {
      this.elPillStoryCombo.style.display = '';
      this.elPillStoryCombo.textContent = `Visegrad Escape ${Math.ceil(this.state.ball2EscapeComboTimer)}s`;
      this.elPillStoryCombo.className = 'mode-pill active-gold';
    } else {
      this.elPillStoryCombo.style.display = 'none';
    }

    // Active Timed Feature Countdown Bar (Ball 2 Nuremberg Press Frenzy / Ball 3 1476 Wallachian Campaign)
    if (this.state.wallachianCampaignActive && this.state.wallachianCampaignTimer > 0) {
      const secs = Math.max(0, this.state.wallachianCampaignTimer);
      const pct = Math.max(0, Math.min(100, (secs / 25.0) * 100));
      const nextStrike = Math.min(150000, 25000 * (this.state.wallachianCampaignHits + 1));
      this.elTimedFeatureName.textContent = '1476 WALLACHIAN CAMPAIGN';
      this.elTimedFeatureTimer.textContent = `${secs.toFixed(1)}s`;
      this.elTimedFeatureDetail.textContent = `Lit Ramps & Tower Escalate • Next Strike +${(nextStrike / 1000).toFixed(0)}K`;
      this.elTimedFeatureFill.style.width = `${pct}%`;
      this.elTimedFeatureBar.classList.remove('theme-press');
      this.elTimedFeatureBar.classList.add('theme-campaign', 'visible');
    } else if (this.state.nurembergFrenzyActive && this.state.nurembergFrenzyTimer > 0) {
      const secs = Math.max(0, this.state.nurembergFrenzyTimer);
      const pct = Math.max(0, Math.min(100, (secs / 20.0) * 100));
      this.elTimedFeatureName.textContent = 'NUREMBERG PRESS FRENZY';
      this.elTimedFeatureTimer.textContent = `${secs.toFixed(1)}s`;
      this.elTimedFeatureDetail.textContent = `Ramps +6K & Bumpers +2.5K • ${this.state.nurembergFrenzyHits} Hits`;
      this.elTimedFeatureFill.style.width = `${pct}%`;
      this.elTimedFeatureBar.classList.remove('theme-campaign');
      this.elTimedFeatureBar.classList.add('theme-press', 'visible');
    } else {
      this.elTimedFeatureBar.classList.remove('visible', 'theme-press', 'theme-campaign');
    }

    // Dynamic shot guidance text
    this.elShotGuideText.textContent = this.state.activeShotPrompt;

    // Bribe the Guard prompt
    this.elBribePanel.classList.toggle('visible', this.state.bribeActive);
    if (this.state.bribeActive) {
      this.elBribeCostText.textContent = this.state.bribeCost.toLocaleString();
      const pct = Math.max(0, Math.min(100, (this.state.bribeTimer / 4.5) * 100));
      this.elBribeFill.style.width = `${pct}%`;
    }

    // Ball 3 Post-Multiball Historical Epilogue Overlay
    this.elEpilogueOverlay.classList.toggle('visible', this.state.epilogueActive);
    if (this.state.epilogueActive) {
      this.elEpilogueEffectBadge.textContent = this.state.ballBonusActive
        ? 'LEGACY CHRONICLE SEALED: +50,000 BONUS • GOTHIC NIGHTFALL AWAKENED'
        : 'MODERN LEGACY AWAKENED: +50,000 BONUS • 2X SCORING & GOTHIC NIGHTFALL ACTIVE';
    }
    const hasFullModal = this.state.epilogueActive || this.state.ballBonusActive;
    document.body.classList.toggle('modal-open', hasFullModal);
    document.body.classList.toggle('tour-open', this.state.tourActive);

    // End-of-Ball Bonus Breakdown Overlay
    if (this.state.bribeActive || this.state.ballBonusActive || this.state.epilogueActive) {
      this.jackpotTimer = 0;
      this.elJackpotBanner.classList.remove('visible');
    }
    this.elBallBonusOverlay.classList.toggle(
      'visible',
      this.state.ballBonusActive && !this.state.epilogueActive
    );
    if (this.state.ballBonusActive && this.state.ballBonusSummary) {
      const s = this.state.ballBonusSummary;
      this.elBbHeader.textContent = `BALL ${s.ballNumber} BONUS`;
      this.elBbSub.textContent = s.ballActTitle.toUpperCase();
      this.elBbTownsfolk.textContent = `${s.townsfolkHits} × 1,500 = +${s.townsfolkPoints.toLocaleString()}`;
      this.elBbStory.textContent = `${s.storyPointsThisBall.toLocaleString()} × 10 = +${s.storyBonusPoints.toLocaleString()}`;
      this.elBbWords.textContent = s.wordsSpelled.length > 0 ? s.wordsSpelled.join(' • ') : 'None';
      this.elBbWordsPts.textContent = `+${s.wordsPoints.toLocaleString()}`;
      this.elBbStake.textContent = s.silverStakeSecured
        ? 'Secured (+10,000)'
        : 'Not Secured (+0)';
      this.elBbMult.textContent = `×${s.bonusMultiplier}`;
      this.elBbTotal.textContent = `+${s.grandTotal.toLocaleString()}`;
    }

    const showPlunger =
      this.state.screen === 'playing' &&
      (this.state.inShooterLane || this.state.ballistaLoaded) &&
      !this.state.bribeActive &&
      !this.state.ballBonusActive &&
      !this.state.epilogueActive &&
      !this.state.tourActive;
    this.elPlungerMeter.classList.toggle('visible', showPlunger);
    this.elTouchLaunch.classList.toggle('visible', showPlunger);
    const launchBtnDesktop = document.getElementById('btn-launch-desktop');
    const plungerLabel = this.elPlungerMeter.querySelector('.stat-label');
    if (this.state.ballistaLoaded) {
      if (plungerLabel) plungerLabel.textContent = 'Ballista Aim';
      if (launchBtnDesktop) launchBtnDesktop.textContent = 'FIRE [SPACE]';
      this.elTouchLaunch.textContent = 'FIRE BALLISTA';
      const gb = TABLE_LAYOUT.guardBallista;
      const aimPct = ((this.state.ballistaAimAngle - gb.minAngle) / (gb.maxAngle - gb.minAngle)) * 100;
      this.elPlungerFill.style.width = `${Math.max(4, Math.min(100, Math.round(aimPct)))}%`;
      if (this.elPlungerSweetspot) {
        this.elPlungerSweetspot.style.left = '42%';
      }
    } else {
      if (plungerLabel) plungerLabel.textContent = 'Plunger';
      if (launchBtnDesktop) launchBtnDesktop.textContent = 'LAUNCH';
      this.elTouchLaunch.textContent = 'HOLD / DRAG LAUNCH';
      this.elPlungerFill.style.width = `${Math.round(this.state.plungerCharge * 100)}%`;
      if (this.elPlungerSweetspot) {
        const targetDef = TABLE_LAYOUT.upperRollovers[this.state.skillShotLane];
        const sweetPct = targetDef ? Math.round(targetDef.sweetPower * 100) - 8 : 58;
        this.elPlungerSweetspot.style.left = `${Math.max(4, Math.min(82, sweetPct))}%`;
      }
    }
  }

  private simFixed(seconds: number): void {
    const stepDt = 1 / 60;
    const steps = Math.max(1, Math.round(seconds / stepDt));
    for (let i = 0; i < steps; i++) {
      this.elapsed += stepDt;
      if (this.state.tourActive) {
        this.stepTour(stepDt);
      }
      this.physics.step(stepDt);
    }
    this.audio.update();
    this.state.lastVoiceKey = this.audio.lastVoiceKey;
    this.state.lastVoiceVariantId = this.audio.lastVoiceVariantId;
    this.state.voiceTriggerCount = this.audio.voiceTriggerCount;
    this.table.updateVisuals(
      stepDt,
      this.elapsed,
      this.physics.leftFlipperAngle,
      this.physics.rightFlipperAngle,
      this.physics.upperFlipperAngle,
      this.state.plungerCharge
    );
    this.updateHud();
  }

  private registerWindowHandle(): void {
    window.game = {
      state: this.state,
      sim: (seconds: number) => this.simFixed(seconds),
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      startGame: () => this.startGame(),
      startTour: () => this.startTour(),
      skipTour: () => this.skipTour(false),
      launchBall: (power = 0.66) => {
        if (this.state.tourActive) this.skipTour(false);
        this.physics.launchShooterBall(power);
      },
      triggerSkillShot: () => this.physics.triggerSkillShotDirect(),
      triggerTowerRamp: () => this.physics.triggerTowerRampDirect(),
      triggerRamp: (id: RampId = 'tower') => this.physics.triggerRampDirect(id),
      testWeakRampShot: (id: RampId = 'tower', entrySpeed?: number) =>
        this.physics.testWeakRampShotDirect(id, entrySpeed),
      triggerCave: (id?: CaveId) => this.physics.triggerCaveDirect(id),
      triggerTrap: (id: TrapId = 'pillory') => this.physics.triggerTrapDirect(id),
      triggerBribePrompt: () => this.physics.triggerBribePromptDirect(),
      acceptBribe: () => this.physics.acceptBribe(),
      triggerNearDrain: () => this.physics.triggerNearDrainDirect(),
      triggerRavenSave: () => this.physics.triggerRavenSaveDirect(),
      triggerLightning: (intensity = 1.2) => {
        this.lastThunderTime = -10;
        this.triggerThunderEffect(intensity, intensity >= 1.25 ? 'multiball' : 'tower');
        this.state.stormIntensity = this.table.getStormIntensity();
        this.state.lightningActive = this.table.isLightningActive();
      },
      triggerStoryBeat: (theme: StoryBeatTheme = 'act') => {
        this.handleStoryBeat(
          theme,
          theme === 'act' ? 'ACT II: CONFINEMENT' : 'DRAMATIC STORY BEAT',
          'Thunder rolls across Sighisoara'
        );
        this.lastThunderTime = -10;
        this.triggerThunderEffect(1.15, 'story');
      },
      triggerBallista: () => this.physics.triggerBallistaDirect(),
      fireBallista: (angle?: number) => {
        this.physics.fireBallista(angle);
      },
      hitHouseTarget: (index = 0) => this.physics.hitHouseTargetDirect(index),
      collectAllDracula: () => this.physics.collectAllDraculaDirect(),
      hitTownsfolkHazard: (index = 0) => this.physics.hitTownsfolkHazardDirect(index),
      hitSilverStake: () => this.physics.hitSilverStakeDirect(),
      dismissBallBonus: () => this.physics.dismissBallBonus(),
      triggerEpilogue: () => this.physics.triggerEpilogueDirect(),
      dismissEpilogue: () => this.physics.dismissEpilogue(),
      triggerDrain: () => this.physics.triggerDrainDirect(),
      triggerMode1Spinner: () => this.physics.triggerMode1SpinnerDirect(),
      triggerMode2Bumper: () => this.physics.triggerMode2BumperDirect(),
      triggerMode3Ramp: () => this.physics.triggerMode3RampDirect(),
      hitMoldavianAlliance: () => this.physics.hitMoldavianAllianceDirect(),
      triggerWhitbyAbbey: () => this.physics.triggerWhitbyAbbeyDirect(),
      setBallNumber: (ballNumber: 1 | 2 | 3) => {
        this.physics.setBallNumberDirect(ballNumber);
        this.updateHud();
      },
      triggerNurembergFrenzy: () => {
        this.physics.triggerNurembergFrenzyDirect();
        this.updateHud();
      },
      triggerWallachianCampaign: () => {
        this.physics.triggerWallachianCampaignDirect();
        this.updateHud();
      },
      triggerGameOver: () => this.physics.triggerGameOverDirect(),
      triggerWitnessVoice: () => this.physics.triggerWitnessVoiceDirect(),
      submitLeaderboardInitials: (initials: string) => this.submitInitials(initials),
      getLeaderboard: (): LeaderboardEntry[] => this.state.leaderboard.map((e) => ({ ...e })),
      setCameraMode: (mode: CameraPreset) => this.setCameraMode(mode, false),
      setCameraZoom: (zoom: number) => this.setCameraZoom(zoom),
      getPlayedNonRepeatingVoices: () => this.audio.getPlayedNonRepeatingVoices(),
      getPlayedAllVoiceVariants: () => this.audio.getPlayedAllVoiceVariants(),
    };
  }

  private loop(time: number): void {
    requestAnimationFrame((t) => this.loop(t));
    this.timer.update(time);
    const dt = Math.min(this.timer.getDelta(), 0.05);
    if (this.paused) return;

    this.elapsed += dt;
    this.pollHardwareGamepad();
    this.audio.update();
    this.state.lastVoiceKey = this.audio.lastVoiceKey;
    this.state.lastVoiceVariantId = this.audio.lastVoiceVariantId;
    this.state.voiceTriggerCount = this.audio.voiceTriggerCount;

    if (this.state.screen === 'playing') {
      if (this.state.tourActive) {
        this.stepTour(dt);
      }
      const fixedStep = 1 / 60;
      this.accumulator += dt;
      let substeps = 0;
      while (this.accumulator >= fixedStep && substeps < 4) {
        this.physics.step(fixedStep);
        this.accumulator -= fixedStep;
        substeps++;
      }
    } else if (this.state.screen === 'title' && this.cameraMode !== 'orbit') {
      const sway = Math.sin(this.elapsed * 0.35) * 1.4;
      this.applyCameraFraming();
      this.camera.position.x += sway;
      this.camera.lookAt(0.05, 0.8, -1.2);
    }

    if (this.cameraMode === 'orbit') {
      this.controls.update();
    } else if (!this.state.tourActive) {
      if (Math.abs(this.targetZoom - this.cameraZoom) > 0.001) {
        this.cameraZoom += (this.targetZoom - this.cameraZoom) * Math.min(1, dt * 10);
        this.applyCameraFraming();
      }
      const hasCabinetMotion =
        this.shakeIntensity > 0.002 ||
        this.thunderShakeTimer > 0.002 ||
        Math.abs(this.nudgeOffsetX) > 0.002 ||
        Math.abs(this.nudgeOffsetZ) > 0.002;
      if (hasCabinetMotion && this.state.screen === 'playing') {
        this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.15);
        const damp = Math.exp(-dt * 12.0);
        this.nudgeOffsetX *= damp;
        this.nudgeOffsetZ *= damp;

        let rumbleX = 0;
        let rumbleY = 0;
        let rumbleZ = 0;
        let rumbleRoll = 0;
        if (this.thunderShakeTimer > 0) {
          this.thunderShakeTimer = Math.max(0, this.thunderShakeTimer - dt);
          const env = Math.pow(
            this.thunderShakeTimer / Math.max(0.1, this.thunderShakeDuration),
            1.35
          );
          const amp = this.thunderShakePower * env;
          // Deep rolling thunder wave + secondary aftershock harmonics
          const wave1 = Math.sin(this.elapsed * 29.0);
          const wave2 = Math.sin(this.elapsed * 47.0 + 1.3);
          const wave3 = Math.cos(this.elapsed * 19.0 + 0.7);
          rumbleX = (wave1 * 0.65 + wave2 * 0.35) * amp;
          rumbleY = (wave3 * 0.55 + wave2 * 0.45) * amp * 0.75;
          rumbleZ = wave1 * amp * 0.45;
          rumbleRoll = wave3 * amp * 0.032;
          if (this.thunderShakeTimer <= 0.002) {
            this.thunderShakePower = 0;
          }
        }

        this.applyCameraFraming();
        this.camera.position.x +=
          this.nudgeOffsetX + rumbleX + (Math.random() - 0.5) * this.shakeIntensity;
        this.camera.position.y +=
          rumbleY + (Math.random() - 0.5) * this.shakeIntensity * 0.6;
        this.camera.position.z += this.nudgeOffsetZ + rumbleZ;
        if (Math.abs(rumbleRoll) > 0.0001) {
          this.camera.rotation.z += rumbleRoll;
        }
      }
    }

    if (this.atmosphereFlashTimer > 0) {
      this.atmosphereFlashTimer -= dt;
      if (this.atmosphereFlashTimer <= 0 && this.elAtmosphereFlash) {
        this.elAtmosphereFlash.classList.remove('flash-storm', 'flash-crimson', 'flash-gold');
      }
    }

    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.elCallout.classList.remove('visible');
    }
    if (this.wordBonusTimer > 0) {
      this.wordBonusTimer -= dt;
      if (this.wordBonusTimer <= 0) this.elWordBonusToast.classList.remove('visible');
    }
    if (this.jackpotTimer > 0) {
      this.jackpotTimer -= dt;
      if (this.jackpotTimer <= 0) this.elJackpotBanner.classList.remove('visible');
    }
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.elSubtitle.classList.remove('visible');
    }

    this.table.updateVisuals(
      dt,
      this.elapsed,
      this.physics.leftFlipperAngle,
      this.physics.rightFlipperAngle,
      this.physics.upperFlipperAngle,
      this.state.plungerCharge
    );
    this.updateHud();
    this.composer.render();
  }
}

new TowerExilePinballApp();
