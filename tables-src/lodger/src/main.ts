import * as THREE from 'three';
import { SoundManager, type DialogueLine } from './audio';
import { HudController } from './hud';
import {
  BONUS_BELL_POS,
  BORDER_POS,
  BOOKSHELF_SWITCH_POS,
  CEDAR_LOG_POS,
  CEILING_FAN_POS,
  CENTER_ANGEL_POS,
  COFFEE_TARGET_POS,
  DIARY_POS,
  DONUT_POS,
  FOOTBALL_POS,
  GOLDEN_PEARL_POS,
  GOTTA_LIGHT_POS,
  LOCKER_DOOR_POS,
  LOCKER_EJECT_POS,
  MEALS_EDGE_POS,
  MYSTERY_TARGET_POS,
  OWL_CAVE_POS,
  PERCOLATOR_POS,
  PinballPhysics,
  PORTAL_POS,
  RAILCAR_TARGET_POS,
  ROADHOUSE_BOOTH_POS,
  SLOT_MACHINE_POS,
  STOPLIGHT_POS,
  TRACKER_POS,
  WELCOME_SIGN_POS,
  WHISPERER_POS,
  WHITE_HORSE_POS,
} from './physics';
import {
  addLeaderboardEntry,
  hasSeenPhotoNotice,
  loadHighScore,
  loadLastInitials,
  loadLeaderboard,
  loadReduceFlashing,
  markPhotoNoticeSeen,
  registerAutoSave,
  sanitizeInitials,
  saveHighScore,
  saveLastInitials,
  saveLeaderboard,
  saveReduceFlashing,
  type LeaderboardEntry,
} from './platform';
import { STORY_ELEMENTS, STORY_TOTAL, type StoryTrigger } from './storyElements';
import { TableScene, TOUR_STOPS } from './tableScene';
import { XRKit, type XRHapticPattern, type XRHapticSide } from '../../xrkit/xrkit';
import type {
  ActiveMode,
  BallEntity,
  Bumper,
  CalloutAccent,
  CameraPresetId,
  DifficultyMode,
  DropTarget,
  HideawayScoop,
  LodgeFurnitureTarget,
  PinballState,
  RampId,
  RolloverLane,
  StandupTarget,
} from './types';

const MYSTERY_WORD = 'MYSTERY';

const TV_SECRETS = [
  { value: 17500, label: 'OWL FREQUENCY' },
  { value: 25000, label: 'VELVET SIGNAL' },
  { value: 33000, label: 'PINECREST DINER CODE' },
  { value: 45000, label: 'SAWMILL DISPATCH' },
];

const RAMP_COMBO_NAMES = [
  { min: 5, name: 'MOUNTAIN SYZYGY', bonus: 100000 },
  { min: 4, name: 'ASTRAL CONVERGENCE', bonus: 75000 },
  { min: 3, name: 'DIVINATION', bonus: 45000 },
  { min: 2, name: 'BEAUTIFUL DAY', bonus: 25000 },
];

const RAMP_ESCALATION_STEP = 4000;

const SHERIFF_PHONE_DIALOGUE: DialogueLine[] = [
  {
    audioPath: 'assets/audio/story/phone_sheriff_1.mp3',
    speaker: 'Sheriff Desk',
    category: 'SHERIFF LINE 1/4',
    text: "Alder County Sheriff's Station. Go ahead, caller. I've got a pen.",
    telephoneFilter: false,
    pauseAfterSec: 0.22,
  },
  {
    audioPath: 'assets/audio/story/phone_sheriff_2.mp3',
    speaker: 'Phone Caller',
    category: 'SHERIFF LINE 2/4',
    text: 'Listen carefully. Watch the elevated ramps. Five, seven, and thirteen.',
    telephoneFilter: true,
    pauseAfterSec: 0.24,
  },
  {
    audioPath: 'assets/audio/story/phone_sheriff_3.mp3',
    speaker: 'Sheriff Desk',
    category: 'SHERIFF LINE 3/4',
    text: 'Five, seven, thirteen. Got it. What about the Town Clock?',
    telephoneFilter: false,
    pauseAfterSec: 0.22,
  },
  {
    audioPath: 'assets/audio/story/phone_sheriff_4.mp3',
    speaker: 'Phone Caller',
    category: 'SHERIFF LINE 4/4',
    text: 'Watch the Town Clock at 2:37 and 3:17. Shoot the cellar scoop. Light all seven petals.',
    telephoneFilter: true,
    pauseAfterSec: 0.35,
  },
];

class LodgerPinball {
  private physics = new PinballPhysics();
  private audio = new SoundManager();
  private hud = new HudController();
  private scene3D: TableScene;
  private timer = new THREE.Timer();

  private canvas: HTMLCanvasElement;
  public state: PinballState;
  private paused = false;
  private plungerHeld = false;
  private plungerHoldDuration = 0;
  private calloutQueue: Array<{
    title: string;
    subtitle: string;
    accent: CalloutAccent;
    duration: number;
    priority: number;
  }> = [];
  private activeCalloutPriority = 0;
  private recentShotTimes: number[] = [];
  private gameClockSec = 0;
  private portalEligibleHits = 0;
  private modeAwardsPaid = new Set<string>();
  private tvCooldown = 16.0;
  private itSpiritCooldown = 34.0;
  private stageSingerCooldown = 42.0;
  private clockTickTimer = 4.5;
  private ceilingFanCycleTimer = 14.0;
  private angelCycleTimer = 22.0;
  private outlanePostCycleTimer = 14.0;
  private nudgeCooldown = 0;
  private featuresCompleted = 0;
  private discoveredTargets = new Set<string>();
  private sealSources = new Set<string>();
  private playedStoryIds = new Set<string>();
  private recorderCooldown = 0;
  private gottaLightPendingTimer = -1;
  private pearlClaimedThisMultiball = false;
  private prevLodgeFurnitureActive = false;
  private prevRedLodgeOpen = false;
  private lodgePopupTimer = 0;
  private ballWasInTimberStudy = false;
  private tourTimer = 0;
  private gamepadLeftPrev = false;
  private gamepadRightPrev = false;
  private gamepadPlungerPrev = false;
  private gamepadBlocked = false;
  private accumulator = 0;
  private audioUnlocked = false;
  private flipperInputDirty = false;
  private leftKeysHeld = new Set<string>();
  private rightKeysHeld = new Set<string>();
  private leaderboard: LeaderboardEntry[] = [];
  private lastInitials = '';
  private scoreSavedThisRun = false;
  private savedRankThisRun = -1;
  private savedInitialsThisRun = '';
  private lastStrobeFlashTime = -10;

  constructor() {
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    if (!canvas) {
      throw new Error('Missing #game-canvas element');
    }
    this.canvas = canvas;
    this.scene3D = new TableScene(canvas, this.physics);
    this.state = this.createInitialState(0);
    this.timer.connect(document);

    loadHighScore().then((best) => {
      if (best > this.state.highScore) {
        this.state.highScore = best;
      }
    });
    loadLeaderboard().then((entries) => {
      this.leaderboard = entries;
      if (entries.length > 0 && entries[0].score > this.state.highScore) {
        this.state.highScore = entries[0].score;
      }
      this.refreshGameOverLeaderboard();
    });
    loadLastInitials().then((initials) => {
      this.lastInitials = initials;
    });
    registerAutoSave(() => this.state.highScore);

    this.bindUI();
    this.bindInput(canvas);

    // Spawn attract-mode ball in shooter lane so the live 3D table looks ready
    this.physics.spawnBallInShooter();
    this.hud.update(this.state, true);
    this.scene3D.syncAndRender(0, this.state);

    this.setUpXR();
    // setAnimationLoop runs on the page's frames and, in a headset, on the headset's frames
    this.scene3D.renderer.setAnimationLoop((t) => this.loop(t));
  }

  /** VR: the shared XR kit (tables-src/xrkit) with Lodger's diorama machine, valley, controls and score panel. */
  private setUpXR(): void {
    const s3 = this.scene3D;
    const MACHINE_W = 26.55; // the cedar skirt's outer width
    this.scene3D.xr = new XRKit({
      renderer: s3.renderer,
      scene: s3.scene,
      playfield: { frontCenter: new THREE.Vector3(0, 0, 15.22), width: 14.4, length: 36.4, cabinetWidth: MACHINE_W },
      room: {
        floorDepth: 1.35, // the valley floor
        table: s3.tableRoot,
        // cedar legs under the diorama's ground block, down to the valley floor
        stand: { topY: -0.75, corners: [[-12.2, -20.6], [12.2, -20.6], [-12.2, 14.4], [12.2, 14.4]], legSize: 0.9, legColor: 0x3b281c },
      },
      stances: [
        // the machine (side rooms included) is 0.75 m wide here, so the whole diorama fits the Meta VR Glasses' design area
        { name: 'Cabinet', playfieldWidthM: 0.41, frontHeightM: 0.9, standM: 0.35 },
        // sized and placed so the whole table sits inside the Meta VR Glasses' recommended 58° x 54° view
        { name: 'Tabletop', playfieldWidthM: 0.65, frontHeightM: 0.8, standM: 0.95 },
        { name: 'Overlook', playfieldWidthM: 1.6, frontHeightM: 0.5, standM: 0.2 },
      ],
      flipper: (side, down) => {
        if (down) this.safeUnlockAudio();
        this.setFlipperSide(side, down);
      },
      plunger: (down) => {
        if (this.state.screen !== 'playing') return;
        if (down) this.plungerHeld = true;
        else if (this.plungerHeld) this.releasePlunger();
      },
      // hand plunger: the knob's pull sets the launch power (a soft pull rolls to the diner, like a tap)
      plungerPull: (pull) => {
        if (this.state.screen !== 'playing' || this.plungerHeld) return;
        this.state.plungerCharge = pull ?? 0;
      },
      plungerFire: (power) => {
        if (this.state.screen !== 'playing') return;
        this.state.plungerCharge = power;
        this.plungerHoldDuration = 1;
        this.releasePlunger();
      },
      nudge: () => this.nudgeTable(0, -1),
      start: () => {
        if (this.state.screen === 'playing') return;
        this.safeUnlockAudio();
        this.state.howToPlayOpen = false;
        this.state.creditsOpen = false;
        this.startGame();
      },
      hud: () => {
        const st = this.state;
        const playing = st.screen === 'playing';
        return {
          title: 'LODGER',
          score: st.score.toLocaleString('en-US'),
          accent: '#e8c46a',
          playing,
          lines: playing
            ? [
                { text: `BALL ${st.ballNumber}   COFFEE ${st.coffeeMultiplier}X`, color: '#e8c46a' },
                { text: `SAPPHIRE CLUES ${st.sapphireClues}/21`, color: '#7fd6ff' },
                { text: st.dmdTitle.toUpperCase(), color: '#ff7a7a' },
                { text: st.dmdSubtitle.toUpperCase(), color: '#d9c8ff' },
              ]
            : [
                { text: st.screen === 'gameover' ? 'GAME OVER' : 'ART & DESIGN BY EVO', color: '#e8c46a' },
                { text: 'START: PANEL, A BUTTON OR PULL THE KNOB', color: '#f2ead8' },
                { text: 'B / Y: SWITCH VIEW', color: '#f2ead8' },
              ],
          message: st.calloutTimer > 0 ? st.calloutTitle : '',
        };
      },
      onActiveChange: (active) => document.body.classList.toggle('in-xr', active),
      fonts: { display: 'Spectral, Georgia, serif', body: 'SpaceMono, ui-monospace, monospace' },
    });

    // controller rumble, from the table's own sound events (each fires at the moment it should be felt)
    const sfx: Record<string, XRHapticPattern | [XRHapticPattern, number, XRHapticSide?]> = {
      bumper_hit: 'bumper',
      slingshot: 'slingshot',
      drop_target: 'drop_target',
      electric_zap: 'target',
      diner_chime: 'rollover',
      plunger_release: ['launch', 1, 'right'],
      ball_save: 'ball_save',
      ball_drain: 'drain',
      jackpot_fanfare: 'jackpot',
      slot_spin: 'spinner',
    };
    this.scene3D.xr.tap(this.audio, {
      play: (key: string) =>
        key === 'nudge'
          ? this.state.tilted || this.state.tiltWarnings >= 3
            ? 'tilt'
            : this.state.tiltWarnings >= 2
              ? 'tilt_warning'
              : 'nudge'
          : (sfx[key] ?? null),
    });
  }

  private getTownTargetCount(): number {
    return (
      this.physics.bumpers.length +
      this.physics.dropTargets.length +
      this.physics.standupTargets.length +
      this.physics.lodgeFurniture.length +
      this.physics.rolloverLanes.length +
      this.physics.hideaways.length +
      5
    );
  }

  private createInitialState(highScore: number): PinballState {
    return {
      screen: 'title',
      score: 0,
      highScore,
      lives: 3,
      ballNumber: 1,
      activeBalls: 1,
      coffeeMultiplier: 1,
      pieDoubleTimer: 0,
      skillShotTimer: 0,
      upperSkillShotTimer: 0,
      dinerTargetsLit: 0,
      sheriffLoops: 0,
      timberlineLoops: 0,
      stageLoops: 0,
      totalRampHits: 0,
      rampEscalationBonus: 0,
      rampCascadeTimer: 0,
      rampMilestonesReached: [],
      rampComboCount: 0,
      rampComboTimer: 0,
      rampComboName: '',
      lastComboRamp: null,
      nextComboRamps: [],
      lastHitId: '',
      consecutiveHitCount: 0,
      sameRampStreakId: null,
      sameRampStreakCount: 0,
      sameRampProgressiveBonus: 0,
      echoesMultiballCount: 0,
      sapphireClues: 0,
      sapphireCluesRequired: 21,
      sapphireReady: false,
      finaleJackpotsHit: 0,
      shotComboCount: 0,
      shotComboTimer: 0,
      shotComboMultiplier: 1,
      owlCaveVisits: 0,
      treeLocks: 0,
      owlLockLit: false,
      lodgeComboHits: 0,
      lodgeComboTimer: 0,
      lodgeFurnitureActive: false,
      lodgeFurnitureHits: 0,
      slotSevens: 0,
      slotHitsProgress: 0,
      slotSpinTimer: 0,
      ballSaveTimer: 0,
      ceilingFanSaveActive: false,
      angelSaveActive: false,
      clueChainSteps: [],
      clueChainCompletions: 0,
      footballHits: 0,
      footballTouchdowns: 0,
      borderHits: 0,
      borderCrossings: 0,
      sideCluesFound: 0,
      bookshelfOpenTimer: 0,
      studyCluesFound: 0,
      mirrorSeals: 0,
      mirrorLocks: 0,
      mirrorPortalUnlocked: false,
      mysteryLetters: 0,
      bumperClueHits: 0,
      mysteryPortalOpen: false,
      itSpiritActive: false,
      itSpiritTimer: 0,
      itSpiritHitsRemaining: 0,
      railcarCluesFound: 0,
      mealsOnWheelsTimer: 0,
      mealsOnWheelsUsedThisBall: false,
      gottaLightUsedThisBall: false,
      mirrorTwinUsedThisBall: false,
      outlanePostsActive: [false, false],
      outlanePostsUsedThisBall: [false, false],
      shooterIdleTimer: 0,
      shooterAutoLaunchIn: 0,
      dreamyModeTimer: 0,
      stageSingerTimer: 0,
      stagePerformerIndex: 0,
      extraBallHits: 0,
      extraBallHitsRequired: 8,
      extraBallClockRequired: 2,
      extraBallsAwarded: 0,
      clockMinutes: 145, // 2:25 — advances toward 2:37 (Velvet Portal) & 3:17 (Study & Owl Portal)
      clockPortalsOpened: 0,
      noirStrobeTimer: 0,
      sweepingBonusCount: 0,
      goldenPearlAvailable: false,
      goldenPearlSpaceTimer: 0,
      goldenPearlsCollected: 0,
      pieLanesLit: 0,
      pieTimeTimer: 0,
      lockersCleared: 0,
      lockerHits: 0,
      lockerDoorRevealed: false,
      townTargetsHit: 0,
      townTargetsTotal: this.getTownTargetCount(),
      hideawaysFound: 0,
      jukeboxDanceTimer: 0,
      mode: 'normal',
      modeTimer: 0,
      tvStaticTimer: 0,
      tvSecretValue: 0,
      tvSecretLabel: '',
      lavenderWashTimer: 0,
      lodgeCurtainTimer: 0,
      lodgeCurtainsClosedThisBall: false,
      strobeFlashTimer: 0,
      lightningBoltTimer: 0,
      lightningFrom: { x: PORTAL_POS.x, z: PORTAL_POS.z },
      lightningTo: { x: 2.0, z: -4.5 },
      spectralOwlActive: false,
      spectralOwlTimer: 0,
      playIntroTimer: 0,
      nextMilestone: 100000,
      plungerCharge: 0,
      tiltWarnings: 0,
      tilted: false,
      dmdTitle: 'LODGER PINBALL',
      dmdSubtitle: 'PULL PLUNGER FOR COFFEE OR P-I-E SKILL SHOT',
      dmdHoldTimer: 0,
      calloutTitle: '',
      calloutSubtitle: '',
      calloutAccent: 'gold',
      calloutTimer: 0,
      howToPlayOpen: false,
      creditsOpen: false,
      recorderText: '',
      recorderSpeaker: '',
      recorderCategory: '',
      recorderTimer: 0,
      recorderTapeIndex: 0,
      storiesHeardCount: 0,
      storiesTotal: STORY_TOTAL,
      cameraZoom: 1.0,
      cameraPreset: 'full',
      tourIndex: 0,
      tourPaused: false,
      totalMultiplier: 1,
      difficulty: 'standard',
      nightShiftActive: false,
      nightShiftTimer: 0,
      nightShiftShots: 0,
      nextGoal: 'lodge_escape',
      lodgeEscapeDone: false,
      owlLockDone: false,
      mysteryDone: false,
      solveMysteryReady: false,
      modesCompletedCount: 0,
      lodgeHitsRequired: 4,
      owlHitsRequired: 3,
      sanctumNeedsRelight: false,
      sanctumRelightHits: 0,
      allPhonesRingTimer: 0,
      singlePhoneRingTimer: 0,
      ballSaveArmedThisBall: false,
      reduceFlashing: loadReduceFlashing(),
      photoNoticeVisible: !hasSeenPhotoNotice(),
      player: { x: 6.55, y: 0.36, z: 11.45 },
    };
  }

  private setReduceFlashing(enabled: boolean): void {
    this.state.reduceFlashing = enabled;
    if (enabled) {
      this.state.strobeFlashTimer = 0;
    }
    saveReduceFlashing(enabled);
    this.hud.update(this.state, this.physics.hasBallInShooter());
  }

  private triggerCameraBulbFlash(duration = 0.16): void {
    if (this.state.reduceFlashing) {
      this.state.strobeFlashTimer = 0;
      this.state.lavenderWashTimer = Math.max(this.state.lavenderWashTimer, 0.9);
      return;
    }
    // Enforce minimum 0.38s spacing (~2.63 Hz max, strictly <= 3 Hz)
    if (this.gameClockSec - this.lastStrobeFlashTime < 0.38) return;
    this.lastStrobeFlashTime = this.gameClockSec;
    this.state.strobeFlashTimer = duration;
  }

  private safeUnlockAudio(): void {
    if (this.audioUnlocked) return;
    this.audioUnlocked = true;
    try {
      this.audio.unlock();
    } catch {
      // Never block gameplay if audio initialization is restricted
    }
  }

  private focusGame(): void {
    try {
      window.focus();
      this.canvas.focus({ preventScroll: true });
    } catch {
      // Ignore focus errors in restricted frames
    }
  }

  private syncCameraState(): void {
    this.state.cameraZoom = Number(this.scene3D.getZoom().toFixed(2));
    this.state.cameraPreset = this.scene3D.getCameraPreset();
  }

  private setTourStop(idx: number, pauseAuto = true): void {
    const count = TOUR_STOPS.length;
    this.state.tourIndex = ((idx % count) + count) % count;
    this.tourTimer = 0;
    if (pauseAuto) this.state.tourPaused = true;
    this.hud.update(this.state, this.physics.hasBallInShooter());
  }

  private dismissHowToPlay(): void {
    if (!this.state.howToPlayOpen) return;
    this.state.howToPlayOpen = false;
    this.focusGame();
    this.hud.update(this.state, this.physics.hasBallInShooter());
  }

  private bindUI(): void {
    const triggerStart = (e?: Event) => {
      if (this.state.screen === 'playing') return;
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      try {
        this.hud.btnStart?.blur();
        this.hud.btnRestart?.blur();
      } catch {
        // Ignore blur errors
      }
      this.safeUnlockAudio();
      this.startGame();
      this.focusGame();
    };

    const bindStartControl = (el: HTMLElement | null) => {
      if (!el) return;
      el.addEventListener('pointerdown', triggerStart);
      el.addEventListener('click', triggerStart);
      el.addEventListener('touchend', triggerStart, { passive: false });
    };

    bindStartControl(this.hud.btnStart);
    bindStartControl(this.hud.btnRestart);

    // Leaderboard arcade initials submission on Game Over screen
    const submitScore = (e?: Event) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (this.state.screen !== 'gameover' || this.scoreSavedThisRun) return;
      const raw = this.hud.inputInitials?.value ?? this.lastInitials;
      const cleanInitials = sanitizeInitials(raw);
      this.lastInitials = cleanInitials;
      if (this.hud.inputInitials) {
        this.hud.inputInitials.value = cleanInitials;
        this.hud.inputInitials.blur();
      }
      const res = addLeaderboardEntry(this.leaderboard, cleanInitials, this.state.score);
      this.leaderboard = res.entries;
      this.scoreSavedThisRun = true;
      this.savedRankThisRun = res.rank;
      this.savedInitialsThisRun = cleanInitials;
      if (this.state.score > this.state.highScore) {
        this.state.highScore = this.state.score;
      }
      saveHighScore(this.state.highScore);
      saveLeaderboard(this.leaderboard);
      saveLastInitials(cleanInitials);
      this.refreshGameOverLeaderboard();
      this.hud.update(this.state, this.physics.hasBallInShooter());
    };

    if (this.hud.btnSaveScore) {
      this.hud.btnSaveScore.addEventListener('click', submitScore);
    }
    if (this.hud.inputInitials) {
      this.hud.inputInitials.addEventListener('keydown', (e) => {
        if (e.code === 'Enter' || e.key === 'Enter') {
          submitScore(e);
        }
      });
      this.hud.inputInitials.addEventListener('input', () => {
        if (!this.hud.inputInitials) return;
        const cleaned = this.hud.inputInitials.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 8);
        if (this.hud.inputInitials.value !== cleaned) {
          this.hud.inputInitials.value = cleaned;
        }
      });
    }

    // Info / Table & Narrative Guide tab switching (inside #credits-overlay)
    for (const tabBtn of this.hud.infoTabBtns) {
      tabBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const tabId = tabBtn.dataset.infoTab || 'playfield';
        this.hud.setInfoTab(tabId);
      });
    }

    // Opening Screen Interactive Table Tour controls
    if (this.hud.btnTourPrev) {
      this.hud.btnTourPrev.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.safeUnlockAudio();
        this.setTourStop(this.state.tourIndex - 1, true);
      });
    }
    if (this.hud.btnTourNext) {
      this.hud.btnTourNext.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.safeUnlockAudio();
        this.setTourStop(this.state.tourIndex + 1, true);
      });
    }
    this.hud.tourDots.forEach((dot, idx) => {
      dot.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.safeUnlockAudio();
        this.setTourStop(idx, true);
      });
    });

    // Modes Guide & Credits buttons on Title Screen
    if (this.hud.btnTitleModes) {
      this.hud.btnTitleModes.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.safeUnlockAudio();
        this.state.creditsOpen = false;
        this.state.howToPlayOpen = !this.state.howToPlayOpen;
        this.hud.update(this.state, this.physics.hasBallInShooter());
      });
    }
    if (this.hud.btnTitleCredits) {
      this.hud.btnTitleCredits.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.safeUnlockAudio();
        this.state.howToPlayOpen = false;
        this.state.creditsOpen = !this.state.creditsOpen;
        this.hud.update(this.state, this.physics.hasBallInShooter());
      });
    }

    // In-Game Camera Zoom & Section Preset Bar
    if (this.hud.btnZoomIn) {
      this.hud.btnZoomIn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.hud.btnZoomIn?.blur();
        this.scene3D.adjustZoom(0.32);
        this.syncCameraState();
        this.focusGame();
      });
    }
    if (this.hud.btnZoomOut) {
      this.hud.btnZoomOut.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.hud.btnZoomOut?.blur();
        this.scene3D.adjustZoom(-0.32);
        this.syncCameraState();
        this.focusGame();
      });
    }
    for (const btn of this.hud.camPresetBtns) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.blur();
        const preset = (btn.dataset.camPreset as CameraPresetId) || 'full';
        this.scene3D.setCameraPreset(preset);
        this.syncCameraState();
        this.focusGame();
      });
    }

    // Modes & Activation Guide Overlay dismiss & toggle
    const howToOverlay = document.getElementById('howto-overlay');
    const closeHowTo = (e?: Event) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      this.safeUnlockAudio();
      this.dismissHowToPlay();
    };
    if (this.hud.btnHowToClose) {
      this.hud.btnHowToClose.addEventListener('click', closeHowTo);
      this.hud.btnHowToClose.addEventListener('pointerdown', closeHowTo);
    }
    if (howToOverlay) {
      howToOverlay.addEventListener('click', (e) => {
        if (e.target === howToOverlay) closeHowTo(e);
      });
    }
    if (this.hud.btnHelp) {
      this.hud.btnHelp.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.hud.btnHelp?.blur();
        this.state.creditsOpen = false;
        this.state.howToPlayOpen = !this.state.howToPlayOpen;
        this.hud.update(this.state, this.physics.hasBallInShooter());
      });
    }

    // Info / Credits Overlay dismiss & toggle
    const creditsOverlay = document.getElementById('credits-overlay');
    const closeCredits = (e?: Event) => {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      this.state.creditsOpen = false;
      this.hud.update(this.state, this.physics.hasBallInShooter());
      this.focusGame();
    };
    if (this.hud.btnCreditsClose) {
      this.hud.btnCreditsClose.addEventListener('click', closeCredits);
      this.hud.btnCreditsClose.addEventListener('pointerdown', closeCredits);
    }
    if (creditsOverlay) {
      creditsOverlay.addEventListener('click', (e) => {
        if (e.target === creditsOverlay) closeCredits(e);
      });
    }
    if (this.hud.btnCredits) {
      this.hud.btnCredits.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.hud.btnCredits?.blur();
        this.state.howToPlayOpen = false;
        this.state.creditsOpen = !this.state.creditsOpen;
        this.hud.update(this.state, this.physics.hasBallInShooter());
      });
    }

    this.hud.btnMute.addEventListener('click', () => {
      this.hud.btnMute.blur();
      this.safeUnlockAudio();
      const muted = this.audio.toggleMute();
      this.hud.setMuted(muted);
      this.focusGame();
    });

    const btnDifficulty = document.getElementById('btn-difficulty');
    if (btnDifficulty) {
      btnDifficulty.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btnDifficulty.blur();
        const order: DifficultyMode[] = ['casual', 'standard', 'tournament'];
        const nextIdx = (order.indexOf(this.state.difficulty) + 1) % order.length;
        this.setDifficulty(order[nextIdx]);
        this.hud.update(this.state, this.physics.hasBallInShooter());
        this.focusGame();
      });
    }

    const bindReduceFlashBtn = (btn: HTMLButtonElement | null) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.blur();
        this.setReduceFlashing(!this.state.reduceFlashing);
        this.focusGame();
      });
    };
    bindReduceFlashBtn(this.hud.btnReduceFlash);
    bindReduceFlashBtn(this.hud.btnTitleReduceFlash);

    if (this.hud.btnPhotoReduce) {
      this.hud.btnPhotoReduce.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        markPhotoNoticeSeen();
        this.state.photoNoticeVisible = false;
        this.setReduceFlashing(true);
      });
    }
    if (this.hud.btnPhotoDismiss) {
      this.hud.btnPhotoDismiss.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        markPhotoNoticeSeen();
        this.state.photoNoticeVisible = false;
        this.hud.update(this.state, this.physics.hasBallInShooter());
      });
    }

    if (this.hud.btnLaunch) {
      let launchPointerId: number | null = null;
      let launchedViaPointer = false;
      this.hud.btnLaunch.addEventListener('pointerdown', (e) => {
        if (this.state.screen !== 'playing' || !this.physics.hasBallInShooter()) return;
        e.preventDefault();
        e.stopPropagation();
        this.safeUnlockAudio();
        this.focusGame();
        launchPointerId = e.pointerId;
        launchedViaPointer = true;
        this.plungerHeld = true;
      });
      const finishLaunch = (e: PointerEvent) => {
        if (launchPointerId === null || e.pointerId !== launchPointerId) return;
        launchPointerId = null;
        if (this.plungerHeld) this.releasePlunger();
      };
      window.addEventListener('pointerup', finishLaunch);
      window.addEventListener('pointercancel', finishLaunch);
      this.hud.btnLaunch.addEventListener('click', (e) => {
        if (launchedViaPointer) {
          launchedViaPointer = false;
          return;
        }
        if (this.state.screen !== 'playing' || !this.physics.hasBallInShooter()) return;
        e.preventDefault();
        e.stopPropagation();
        this.safeUnlockAudio();
        this.focusGame();
        this.state.plungerCharge = Math.max(0.75, this.state.plungerCharge);
        this.releasePlunger();
      });
    }
  }

  private bindInput(canvas: HTMLCanvasElement): void {
    const handledKeyEvents = new WeakSet<KeyboardEvent>();
    const isStartKey = (e: KeyboardEvent): boolean =>
      e.code === 'Enter' ||
      e.code === 'NumpadEnter' ||
      e.key === 'Enter' ||
      e.code === 'KeyN' ||
      e.key === 'n' ||
      e.key === 'N' ||
      e.code === 'Space' ||
      e.key === ' ';

    const isLeftFlipperKey = (e: KeyboardEvent): boolean =>
      e.code === 'ShiftLeft' ||
      e.code === 'ControlLeft' ||
      e.code === 'KeyZ' ||
      e.code === 'KeyA' ||
      e.code === 'ArrowLeft' ||
      e.key === 'z' ||
      e.key === 'Z';

    const isRightFlipperKey = (e: KeyboardEvent): boolean =>
      e.code === 'ShiftRight' ||
      e.code === 'ControlRight' ||
      e.code === 'Slash' ||
      e.code === 'KeyD' ||
      e.code === 'ArrowRight' ||
      e.key === '/';

    const isTextInputFocused = (): boolean => {
      const el = document.activeElement;
      return Boolean(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (handledKeyEvents.has(e)) return;
      handledKeyEvents.add(e);

      // Never hijack typing inside the Game Over arcade initials input
      if (isTextInputFocused()) {
        if (e.code === 'Escape') {
          (document.activeElement as HTMLElement)?.blur();
        }
        return;
      }

      // Zero-delay fast path for flipper keystrokes during active gameplay
      if (this.state.screen === 'playing' && !this.state.howToPlayOpen && !this.state.creditsOpen) {
        if (isLeftFlipperKey(e)) {
          e.preventDefault();
          if (e.repeat) return;
          const keyId = e.code || e.key;
          this.leftKeysHeld.add(keyId);
          this.safeUnlockAudio();
          this.setFlipperSide('left', true);
          return;
        }
        if (isRightFlipperKey(e)) {
          e.preventDefault();
          if (e.repeat) return;
          const keyId = e.code || e.key;
          this.rightKeysHeld.add(keyId);
          this.safeUnlockAudio();
          this.setFlipperSide('right', true);
          return;
        }
      }

      if (this.state.creditsOpen) {
        if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          this.state.creditsOpen = false;
          this.hud.update(this.state, this.physics.hasBallInShooter());
          this.focusGame();
          return;
        }
      }

      if (this.state.howToPlayOpen) {
        if (e.code === 'Escape' || e.code === 'KeyM' || e.code === 'KeyH' || e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          this.dismissHowToPlay();
          return;
        }
      }

      if (this.state.screen !== 'playing') {
        if (this.state.screen === 'title' && (e.code === 'ArrowRight' || e.code === 'KeyD')) {
          e.preventDefault();
          this.setTourStop(this.state.tourIndex + 1, true);
          return;
        }
        if (this.state.screen === 'title' && (e.code === 'ArrowLeft' || e.code === 'KeyA')) {
          e.preventDefault();
          this.setTourStop(this.state.tourIndex - 1, true);
          return;
        }
        if (this.state.screen === 'title' && (e.code === 'KeyM' || e.code === 'KeyH')) {
          e.preventDefault();
          this.state.howToPlayOpen = !this.state.howToPlayOpen;
          this.hud.update(this.state, this.physics.hasBallInShooter());
          return;
        }
        if (!e.repeat && isStartKey(e)) {
          e.preventDefault();
          try {
            this.hud.btnStart?.blur();
            this.hud.btnRestart?.blur();
          } catch {
            // Ignore blur errors
          }
          this.safeUnlockAudio();
          this.startGame();
          this.focusGame();
        }
        return;
      }

      this.safeUnlockAudio();
      if (e.code === 'KeyM' || e.code === 'KeyH') {
        e.preventDefault();
        this.state.howToPlayOpen = !this.state.howToPlayOpen;
        this.hud.update(this.state, this.physics.hasBallInShooter());
        return;
      } else if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        e.preventDefault();
        this.scene3D.adjustZoom(0.28);
        this.syncCameraState();
        return;
      } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        this.scene3D.adjustZoom(-0.28);
        this.syncCameraState();
        return;
      } else if (e.code === 'Digit0' || e.code === 'Numpad0' || e.code === 'KeyR') {
        e.preventDefault();
        this.scene3D.resetCamera();
        this.syncCameraState();
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Enter') {
        e.preventDefault();
        this.plungerHeld = true;
      } else if (e.code === 'KeyW' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (!e.repeat) this.nudgeTable(0, -1);
      } else if (e.code === 'KeyQ') {
        if (!e.repeat) this.nudgeTable(-1, -0.4);
      } else if (e.code === 'KeyE') {
        if (!e.repeat) this.nudgeTable(1, -0.4);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (handledKeyEvents.has(e)) return;
      handledKeyEvents.add(e);

      if (isTextInputFocused()) return;

      if (isLeftFlipperKey(e)) {
        if (this.state.screen === 'playing') e.preventDefault();
        const keyId = e.code || e.key;
        this.leftKeysHeld.delete(keyId);
        if (this.leftKeysHeld.size === 0) {
          this.setFlipperSide('left', false);
        }
      } else if (isRightFlipperKey(e)) {
        if (this.state.screen === 'playing') e.preventDefault();
        const keyId = e.code || e.key;
        this.rightKeysHeld.delete(keyId);
        if (this.rightKeysHeld.size === 0) {
          this.setFlipperSide('right', false);
        }
      } else if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Enter') {
        if (this.state.screen === 'playing') e.preventDefault();
        if (this.plungerHeld) this.releasePlunger();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', () => {
      this.leftKeysHeld.clear();
      this.rightKeysHeld.clear();
      this.setFlipperSide('left', false);
      this.setFlipperSide('right', false);
      if (this.plungerHeld) this.releasePlunger();
    });

    // Mouse Wheel Zoom on the 3D Pinball Table
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.state.screen !== 'playing' || this.state.howToPlayOpen) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.22 : -0.22;
        this.scene3D.adjustZoom(delta);
        this.syncCameraState();
      },
      { passive: false }
    );
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Direct touch / pointer controls (flippers, plunger, pinch-to-zoom, and drag-to-pan when zoomed!)
    const activePointers = new Map<
      number,
      { role: 'left' | 'right' | 'plunger' | 'pan'; startX: number; startY: number; lastX: number; lastY: number }
    >();
    let lastPinchDist = 0;

    canvas.addEventListener('pointerdown', (e) => {
      if (this.state.screen !== 'playing') return;
      if (this.state.howToPlayOpen) {
        this.dismissHowToPlay();
        return;
      }
      this.safeUnlockAudio();
      this.focusGame();

      // Right or middle mouse button always pans when zoomed
      if (e.button === 1 || e.button === 2) {
        activePointers.set(e.pointerId, {
          role: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
        });
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;

      if (this.physics.hasBallInShooter() && rx > 0.62 && ry > 0.52) {
        activePointers.set(e.pointerId, {
          role: 'plunger',
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
        });
        this.plungerHeld = true;
      } else if (rx < 0.5) {
        activePointers.set(e.pointerId, {
          role: 'left',
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
        });
        this.setFlipperSide('left', true);
      } else {
        activePointers.set(e.pointerId, {
          role: 'right',
          startX: e.clientX,
          startY: e.clientY,
          lastX: e.clientX,
          lastY: e.clientY,
        });
        this.setFlipperSide('right', true);
      }
    });

    window.addEventListener('pointermove', (e) => {
      const entry = activePointers.get(e.pointerId);
      if (!entry) return;
      const dx = e.clientX - entry.lastX;
      const dy = e.clientY - entry.lastY;
      entry.lastX = e.clientX;
      entry.lastY = e.clientY;

      // Two-finger pinch zoom on touch screens
      if (activePointers.size === 2 && e.pointerType === 'touch') {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[1].lastX - pts[0].lastX, pts[1].lastY - pts[0].lastY);
        if (lastPinchDist > 0) {
          this.scene3D.adjustZoom((dist - lastPinchDist) * 0.006);
          this.syncCameraState();
        }
        lastPinchDist = dist;
        return;
      }

      // If zoomed in and dragging > 10px, smoothly pan across the table
      const zoom = this.scene3D.getZoom();
      if (entry.role === 'pan' || (zoom > 1.05 && Math.hypot(e.clientX - entry.startX, e.clientY - entry.startY) > 10)) {
        if (entry.role === 'left') this.setFlipperSide('left', false);
        if (entry.role === 'right') this.setFlipperSide('right', false);
        entry.role = 'pan';
        const scale = 0.035 / Math.max(1, zoom * 0.7);
        this.scene3D.panBy(-dx * scale, -dy * scale);
      }
    });

    const releasePointer = (e: PointerEvent) => {
      const entry = activePointers.get(e.pointerId);
      if (!entry) return;
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) lastPinchDist = 0;
      if (entry.role === 'plunger') {
        this.releasePlunger();
      } else if (entry.role === 'left') {
        if (!Array.from(activePointers.values()).some((p) => p.role === 'left')) this.setFlipperSide('left', false);
      } else if (entry.role === 'right') {
        if (!Array.from(activePointers.values()).some((p) => p.role === 'right')) this.setFlipperSide('right', false);
      }
    };

    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);

    // Ensure ambient/feature music unlocks immediately on the very first tap/click/key anywhere (even on title screen)
    const unlockOnFirstGesture = () => {
      this.safeUnlockAudio();
    };
    window.addEventListener('pointerdown', unlockOnFirstGesture, { passive: true, capture: true });
    window.addEventListener('keydown', unlockOnFirstGesture, { passive: true, capture: true });
    window.addEventListener('touchstart', unlockOnFirstGesture, { passive: true, capture: true });
  }

  private pollGamepad(): void {
    if (this.gamepadBlocked || this.state.screen !== 'playing' || !navigator.getGamepads) return;
    let pads: (Gamepad | null)[];
    try {
      pads = navigator.getGamepads();
    } catch {
      this.gamepadBlocked = true;
      return;
    }
    let left = false;
    let right = false;
    let plunger = false;
    for (const p of pads) {
      if (!p) continue;
      if (p.buttons[4]?.pressed || p.buttons[6]?.pressed || p.buttons[14]?.pressed) left = true;
      if (p.buttons[5]?.pressed || p.buttons[7]?.pressed || p.buttons[15]?.pressed) right = true;
      if (p.buttons[0]?.pressed || p.buttons[13]?.pressed) plunger = true;
    }
    if (left !== this.gamepadLeftPrev) {
      this.gamepadLeftPrev = left;
      this.setFlipperSide('left', left);
    }
    if (right !== this.gamepadRightPrev) {
      this.gamepadRightPrev = right;
      this.setFlipperSide('right', right);
    }
    if (plunger !== this.gamepadPlungerPrev) {
      this.gamepadPlungerPrev = plunger;
      if (plunger) this.plungerHeld = true;
      else this.releasePlunger();
    }
  }

  public startGame(skipHowTo = false): void {
    void skipHowTo;
    const best = this.state.highScore;
    const keepReduceFlash = this.state.reduceFlashing;
    const keepDifficulty = this.state.difficulty;
    this.physics.resetTable();
    this.discoveredTargets.clear();
    this.sealSources.clear();
    this.playedStoryIds.clear();
    this.leftKeysHeld.clear();
    this.rightKeysHeld.clear();
    this.scoreSavedThisRun = false;
    this.savedRankThisRun = -1;
    this.lastStrobeFlashTime = -10;
    if (this.hud.inputInitials) {
      this.hud.inputInitials.value = '';
    }
    if (this.state.photoNoticeVisible) {
      markPhotoNoticeSeen();
    }
    Object.assign(this.state, this.createInitialState(best));
    this.state.reduceFlashing = keepReduceFlash;
    this.state.difficulty = keepDifficulty;
    this.state.photoNoticeVisible = false;
    this.state.screen = 'playing';
    this.state.howToPlayOpen = false;
    this.state.creditsOpen = false;
    this.plungerHeld = false;
    this.gameClockSec = 0;
    this.portalEligibleHits = 0;
    this.tvCooldown = 16.0;
    this.itSpiritCooldown = 34.0;
    this.recorderCooldown = 0;
    this.featuresCompleted = 0;
    this.pearlClaimedThisMultiball = false;
    this.prevLodgeFurnitureActive = false;
    this.prevRedLodgeOpen = false;
    this.lodgePopupTimer = 0;
    this.ballWasInTimberStudy = false;
    this.physics.outlanePostsActive = [false, false];
    this.outlanePostCycleTimer = 14.0;
    this.ceilingFanCycleTimer = 14.0;
    this.angelCycleTimer = 22.0;
    this.scene3D.resetCamera();
    this.syncCameraState();

    this.audio.stopDialogueSequence();
    this.sheriffPhoneClueHeard = false;
    this.phoneHitCount = 0;
    this.phoneEventCooldown = 0;
    this.audio.setBetweenGamesMusic(false);
    this.audio.setStaticElectricalMusic(false);
    this.audio.setPieTimeSolo(false);
    this.state.playIntroTimer = 0.85;
    this.scene3D.triggerStoplightHit();
    this.audio.play('owl_hoot', 0.56, 0.04);
    this.physics.spawnBallInShooter();
    this.setDmd('BALL 1 READY', 'PULL PLUNGER FOR SKILL SHOT');
    this.triggerStory('start', false);
    this.scheduleGottaLightCallout(0.95);
    this.hud.update(this.state, true);
  }

  private refreshGameOverLeaderboard(): void {
    this.hud.renderLeaderboard(this.leaderboard, {
      savedThisRun: this.scoreSavedThisRun,
      savedRank: this.savedRankThisRun,
      savedInitials: this.savedInitialsThisRun,
      defaultInitials: this.lastInitials,
      canSave: this.state.screen === 'gameover',
    });
  }

  private canOpenPortal(force = false): boolean {
    if (force) return true;
    return this.gameClockSec >= 60.0 && this.portalEligibleHits >= 12;
  }

  private recordPortalProgressHit(weight = 1): void {
    if (this.state.screen !== 'playing') return;
    this.portalEligibleHits += weight;
  }

  private phoneHitCount = 0;
  private phoneEventCooldown = 0;
  private sheriffPhoneClueHeard = false;

  private playSideVanishStatic(durationSec = 2.6): void {
    this.audio.play('electric_zap', 0.64, 0.05);
    this.audio.play('tv_static', 0.46, 0.06);
    this.audio.pulseStaticElectricalMusic(durationSec);
  }

  private playSheriffStationPhoneDialogue(initialDelaySec = 0.48): void {
    if (this.audio.isDialoguePlaying()) return;
    this.sheriffPhoneClueHeard = true;
    this.recorderCooldown = 14.0;
    this.audio.playDialogueSequence(
      SHERIFF_PHONE_DIALOGUE,
      initialDelaySec,
      (line, _idx, _total, durationSec) => {
        this.state.recorderCategory = line.category;
        this.state.recorderSpeaker = line.speaker;
        this.state.recorderText = line.text;
        this.state.recorderTimer = Math.max(4.5, durationSec + 1.2);
        this.recorderCooldown = Math.max(this.recorderCooldown, durationSec + 1.5);
      },
      () => {
        this.recorderCooldown = 2.0;
      }
    );
  }

  private scheduleGottaLightCallout(delaySec = 0.35): void {
    this.gottaLightPendingTimer = Math.max(0.05, delaySec);
  }

  private triggerTelephoneEvent(
    x: number,
    z: number,
    roomLabel: string,
    forceMode?: 'all' | 'single' | 'sheriff_clue'
  ): void {
    if (!forceMode && this.phoneEventCooldown > 0) return;
    this.phoneHitCount += 1;
    this.phoneEventCooldown = 2.6;

    const triggerAllPhones =
      forceMode === 'all' ||
      (forceMode !== 'single' &&
        forceMode !== 'sheriff_clue' &&
        this.phoneHitCount > 1 &&
        (this.phoneHitCount % 3 === 0 || Math.random() < 0.38));

    const playSheriffCall =
      forceMode === 'sheriff_clue' ||
      roomLabel === "SHERIFF'S STATION" ||
      !this.sheriffPhoneClueHeard ||
      triggerAllPhones ||
      this.phoneHitCount % 2 === 1;

    if (triggerAllPhones) {
      this.state.allPhonesRingTimer = 5.5;
      this.state.singlePhoneRingTimer = 0;
      if (!this.audio.isDialoguePlaying()) {
        this.audio.playPhoneRing(true);
        this.playSheriffStationPhoneDialogue(1.02);
      }
      const bonus = this.addScore(30000, true);
      this.awardSapphireClue(x, z, 'ALL PHONES RINGING');
      this.scene3D.emitSparks(x, 0.72, z, 18);
      this.scene3D.triggerShake(0.14);
      this.showCallout(
        'ALL PHONES RINGING!',
        `SHERIFF'S STATION LINE CONNECTED • +${bonus.toLocaleString()}`,
        'crimson',
        4.2,
        3
      );
      this.popupAt(x, 1.15, z, `SHERIFF LINE CLUES! +${bonus.toLocaleString()}`, 'crimson');
      this.setDmd("SHERIFF'S STATION LINE", 'LISTEN TO THE FULL CLUE CALL!', 4.5);
    } else if (playSheriffCall) {
      this.state.singlePhoneRingTimer = 2.4;
      if (!this.audio.isDialoguePlaying()) {
        this.audio.playPhoneRing(false);
        this.playSheriffStationPhoneDialogue(0.48);
      }
      const pts = this.addScore(15000, true);
      this.scene3D.emitSparks(x, 0.65, z, 14);
      this.showCallout(
        "SHERIFF'S STATION PHONE",
        `INCOMING CLUE CALL • +${pts.toLocaleString()}`,
        'cyan',
        3.4,
        2
      );
      this.popupAt(x, 1.05, z, `SHERIFF PHONE +${pts.toLocaleString()}`, 'cyan');
      this.setDmd("SHERIFF'S STATION LINE", `${roomLabel} PATCHED THROUGH • +${pts.toLocaleString()}`, 3.2);
    } else {
      this.state.singlePhoneRingTimer = 2.4;
      if (!this.audio.isDialoguePlaying()) {
        this.audio.playPhoneRing(false);
        window.setTimeout(() => {
          if (!this.audio.isDialoguePlaying() && this.state.screen === 'playing') {
            this.audio.speakCallout("Where's Billy?", 'diner');
          }
        }, 480);
      }
      const pts = this.addScore(12000, true);
      this.scene3D.emitSparks(x, 0.65, z, 12);
      this.showCallout(
        "WHERE'S BILLY?",
        `${roomLabel} TELEPHONE • +${pts.toLocaleString()}`,
        'cyan',
        3.2,
        2
      );
      this.popupAt(x, 1.05, z, `"WHERE'S BILLY?" +${pts.toLocaleString()}`, 'cyan');
      this.setDmd("WHERE'S BILLY?", `${roomLabel} LINE RINGING • +${pts.toLocaleString()}`, 2.8);
    }
  }

  private setFlipperSide(side: 'left' | 'right', pressed: boolean): void {
    if (this.state.tilted && pressed) return;
    const changed = this.physics.setFlippers(side, pressed);
    if (changed) {
      this.flipperInputDirty = true;
      this.audio.play(pressed ? 'flipper_up' : 'flipper_down', pressed ? 0.72 : 0.45, 0.05);
      // Immediate zero-buffer physics step so flipper snap & ball impulse apply on the exact keystroke
      if (this.state.screen === 'playing' && !this.paused && !this.state.howToPlayOpen && !this.state.creditsOpen) {
        this.stepSimulation(1 / 120);
      }
    }
  }

  private setDifficulty(diff: DifficultyMode): void {
    this.state.difficulty = diff;
    if (diff === 'casual') {
      this.physics.outlanePostRadius = 0.30;
    } else if (diff === 'standard') {
      this.physics.outlanePostRadius = 0.24;
    } else {
      this.physics.outlanePostsActive = [false, false];
      this.state.outlanePostsActive = [false, false];
      this.physics.outlanePostRadius = 0.24;
    }
    const label = diff === 'casual' ? 'CASUAL' : diff === 'tournament' ? 'TOURNAMENT' : 'STANDARD';
    this.setDmd(
      `DIFFICULTY: ${label}`,
      diff === 'tournament'
        ? 'NO BALL SAVE • OPEN OUTLANES • STRICT TILT'
        : diff === 'casual'
          ? 'EXTENDED BALL SAVE • TIMED OUTLANE POSTS'
          : '10s/6s/4s BALL SAVE • TIMED 1X OUTLANE POSTS',
      2.4
    );
  }

  private getBallSaveDuration(): number {
    if (this.state.difficulty === 'tournament') return 0;
    const b = this.state.ballNumber;
    const base = b <= 1 ? 10 : b === 2 ? 6 : 4;
    return this.state.difficulty === 'casual' ? base + 4 : base;
  }

  private getTiltLimit(): number {
    return this.state.difficulty === 'casual' ? 6 : this.state.difficulty === 'tournament' ? 2 : 4;
  }

  private updateNextGoal(): void {
    if (this.state.mode === 'finale_multiball') {
      this.state.nextGoal = 'finale';
    } else if (this.state.solveMysteryReady || this.state.sapphireReady) {
      this.state.nextGoal = 'solve_mystery';
    } else if (!this.state.lodgeEscapeDone) {
      this.state.nextGoal = 'lodge_escape';
    } else if (!this.state.owlLockDone) {
      this.state.nextGoal = 'owl_lock';
    } else if (!this.state.mysteryDone) {
      this.state.nextGoal = 'mystery';
    } else {
      this.state.solveMysteryReady = true;
      this.state.nextGoal = 'solve_mystery';
    }
  }

  private markModeCompleted(which: 'lodge_escape' | 'owl_lock' | 'mystery'): void {
    let newlyDone = false;
    if (which === 'lodge_escape' && !this.state.lodgeEscapeDone) {
      this.state.lodgeEscapeDone = true;
      newlyDone = true;
    } else if (which === 'owl_lock' && !this.state.owlLockDone) {
      this.state.owlLockDone = true;
      newlyDone = true;
    } else if (which === 'mystery' && !this.state.mysteryDone) {
      this.state.mysteryDone = true;
      newlyDone = true;
    }
    if (newlyDone) {
      this.state.modesCompletedCount += 1;
      // Each completed mode makes the next one need one more hit
      this.state.lodgeHitsRequired = Math.min(7, 4 + this.state.modesCompletedCount);
      this.state.owlHitsRequired = Math.min(6, 3 + this.state.modesCompletedCount);
      if (this.state.lodgeEscapeDone && this.state.owlLockDone && this.state.mysteryDone && !this.state.solveMysteryReady) {
        this.state.solveMysteryReady = true;
        this.state.mysteryPortalOpen = true;
        this.audio.play('jackpot_fanfare', 0.92, 0.02);
        this.showCallout(
          'SOLVE THE MYSTERY!',
          'ALL 3 MODES DONE • SHOOT LODGE PORTAL FOR WIZARD FINALE!',
          'lavender',
          4.2,
          3
        );
        this.setDmd('SOLVE THE MYSTERY READY!', 'SHOOT LODGE PORTAL FOR FINALE WIZARD MODE!', 4.5);
      }
    }
    this.updateNextGoal();
  }

  private registerFastShot(x: number, z: number): void {
    const now = this.gameClockSec;
    this.recentShotTimes.push(now);
    while (this.recentShotTimes.length > 0 && now - this.recentShotTimes[0] > 6.0) {
      this.recentShotTimes.shift();
    }
    this.state.nightShiftShots = this.recentShotTimes.length;
    if (this.recentShotTimes.length >= 3) {
      const wasActive = this.state.nightShiftActive;
      this.state.nightShiftActive = true;
      this.state.nightShiftTimer = 6.0;
      this.audio.setNightShiftTempo(true);
      if (!wasActive) {
        this.audio.play('jackpot_fanfare', 0.72, 0.04);
        this.popupAt(x, 1.35, z, 'NIGHT SHIFT 2X!', 'gold');
        this.showCallout('NIGHT SHIFT!', 'FAST STREAK • 2X SHOTS & WARM LIGHTS', 'gold', 2.8, 2);
        this.setDmd('NIGHT SHIFT ACTIVE!', 'FAST STREAK • DOUBLE SCORING UNTIL STREAK BREAKS', 3.2);
      }
    }
  }

  private releasePlunger(): void {
    if (this.state.pieTimeTimer > 0) {
      this.plungerHeld = false;
      this.plungerHoldDuration = 0;
      this.state.plungerCharge = 0;
      return;
    }
    // Quick tap (< 0.22s) performs a calibrated soft launch straight into Pinecrest Diner!
    const isTap = this.plungerHoldDuration > 0 && this.plungerHoldDuration < 0.22;
    const charge = isTap ? 0.22 : Math.max(0.18, this.state.plungerCharge);
    this.plungerHeld = false;
    this.plungerHoldDuration = 0;
    this.state.plungerCharge = 0;
    this.state.shooterIdleTimer = 0;
    this.state.shooterAutoLaunchIn = 0;
    if (this.physics.launchShooterBalls(charge)) {
      this.gottaLightPendingTimer = -1;
      this.audio.play('plunger_release', 0.85, 0.04);
      this.scene3D.emitSparks(6.55, 0.5, 11.2, 10);
      this.state.skillShotTimer = 3.6;
      // Switch to FULL camera when the ball launches unless player chose FULL TILTED
      if (this.scene3D.getCameraPreset() !== 'full_tilted') {
        this.scene3D.setCameraPreset('full');
      }
      this.syncCameraState();
      // Rising difficulty ball save: arms ONCE per ball at first plunge (Standard 10s/6s/4s, Casual +4s, Tournament 0s)
      const shouldArmBallSave = !this.state.ballSaveArmedThisBall;
      this.state.ballSaveArmedThisBall = true;
      const saveSec = shouldArmBallSave ? this.getBallSaveDuration() : 0;
      if (saveSec > 0 && this.state.ballSaveTimer <= 0) {
        this.state.ballSaveTimer = saveSec;
      }
      this.setDmd(
        isTap || charge < 0.4 ? 'SOFT LAUNCH → DINER!' : 'SKILL SHOT ARMED',
        isTap || charge < 0.4
          ? 'ROUTING TO PINECREST DINER SIDE ROOM'
          : saveSec > 0
            ? `BALL SAVE ${saveSec}s • TOP ARCH & COFFEE`
            : 'TOP ARCH • COFFEE • OWL CAVE',
        2.8
      );
    }
  }

  private autoLaunchIdleShooterBalls(): void {
    const charge = 0.64 + Math.random() * 0.24;
    this.state.shooterIdleTimer = 0;
    this.state.shooterAutoLaunchIn = 0;
    this.state.plungerCharge = 0;
    if (this.physics.launchShooterBalls(charge)) {
      this.gottaLightPendingTimer = -1;
      this.audio.play('plunger_release', 0.85, 0.04);
      this.scene3D.emitSparks(6.55, 0.55, 11.2, 16);
      this.state.skillShotTimer = 3.6;
      if (this.scene3D.getCameraPreset() !== 'full_tilted') {
        this.scene3D.setCameraPreset('full');
      }
      this.syncCameraState();
      const shouldArmBallSave = !this.state.ballSaveArmedThisBall;
      this.state.ballSaveArmedThisBall = true;
      const saveSec = shouldArmBallSave ? this.getBallSaveDuration() : 0;
      if (saveSec > 0 && this.state.ballSaveTimer <= 0) {
        this.state.ballSaveTimer = saveSec;
      }
      this.popupAt(6.55, 1.15, 10.4, 'AUTO-LAUNCH!', 'gold');
      this.setDmd('AUTO-LAUNCH!', 'BALL FIRED INTO PLAY • WATCH THE TOP ARCH', 2.4);
    }
  }

  private nudgeTable(dx: number, dz: number): void {
    if (this.state.pieTimeTimer > 0) return;
    if (this.nudgeCooldown > 0 || this.state.tilted) return;
    this.nudgeCooldown = 0.35;
    this.state.tiltWarnings += 1;
    this.audio.play('nudge', 0.85, 0.05);
    this.scene3D.triggerShake(0.24, dx, dz);
    this.physics.nudge(dx, dz);

    const limit = this.getTiltLimit();
    if (this.state.tiltWarnings >= limit) {
      this.state.tilted = true;
      this.physics.setFlippers('left', false);
      this.physics.setFlippers('right', false);
      this.setDmd('TILT! FLIPPERS LOCKED', 'WAIT FOR NEXT BALL', 4.0);
      this.showCallout('TILT!', 'FLIPPERS LOCKED UNTIL NEXT BALL', 'crimson', 3.2, 3);
    } else if (this.state.tiltWarnings === limit - 1) {
      this.setDmd('DANGER — TILT WARNING', 'EASY ON THE CABINET!', 2.0);
    }
  }

  private setDmd(title: string, subtitle: string, holdSec = 2.6): void {
    this.state.dmdTitle = title;
    this.state.dmdSubtitle = subtitle;
    this.state.dmdHoldTimer = holdSec;
  }

  private showCallout(
    title: string,
    subtitle: string,
    accent: CalloutAccent = 'gold',
    durationSec = 2.6,
    priority = 1
  ): void {
    // Priority-queued center banner: show only ONE banner at a time, deduplicating repeats
    if (this.state.calloutTimer <= 0 || priority > this.activeCalloutPriority) {
      this.state.calloutTitle = title;
      this.state.calloutSubtitle = subtitle;
      this.state.calloutAccent = accent;
      this.state.calloutTimer = durationSec;
      this.activeCalloutPriority = priority;
      return;
    }
    if (this.state.calloutTitle === title) return;
    if (this.calloutQueue.some((item) => item.title === title)) return;
    this.calloutQueue.push({ title, subtitle, accent, duration: durationSec, priority });
    this.calloutQueue.sort((a, b) => b.priority - a.priority);
    if (this.calloutQueue.length > 3) {
      this.calloutQueue.length = 3;
    }
  }

  private popupAt(
    x: number,
    y: number,
    z: number,
    text: string,
    variant: 'gold' | 'cyan' | 'lavender' | 'emerald' | 'crimson' = 'gold'
  ): void {
    const p = this.scene3D.projectToScreen(x, y, z);
    if (p.visible) {
      this.hud.spawnScorePopup(p.x, p.y, text, variant);
    }
  }

  private registerTownTarget(targetId: string): void {
    this.recordPortalProgressHit(1);
    if (!this.discoveredTargets.has(targetId)) {
      this.discoveredTargets.add(targetId);
      this.state.townTargetsHit = this.discoveredTargets.size;
      if (this.state.townTargetsHit >= 6 && !this.sealSources.has('town_explore')) {
        this.awardMirrorSeal('town_explore', 'TOWN CLUES');
      }
      if (this.state.townTargetsHit === 20) {
        this.addScore(50000);
        this.state.lavenderWashTimer = 2.0;
        this.setDmd('20 TOWN LANDMARKS FOUND!', '+50,000 VALLEY EXPLORER BONUS', 3.5);
        this.showCallout('VALLEY EXPLORER!', '+50,000 • 20 LANDMARKS FOUND', 'lavender', 3.0);
        this.triggerNextUnplayedStory(true);
      }
    }
  }

  private awardSapphireClue(x: number, z: number, sourceLabel: string, force = false): void {
    if (this.state.mode === 'finale_multiball' || this.state.sapphireReady) return;
    if (this.state.sapphireClues >= this.state.sapphireCluesRequired) return;
    const total = this.state.sapphireCluesRequired;
    if (this.state.sapphireClues + 1 >= total && !this.canOpenPortal(force)) {
      this.popupAt(x, 1.18, z, `SAPPHIRE ROSE ${this.state.sapphireClues}/${total}`, 'cyan');
      void sourceLabel;
      return;
    }
    this.state.sapphireClues += 1;
    const count = this.state.sapphireClues;
    const cluesPerPetal = Math.max(1, Math.round(total / 7));
    this.scene3D.emitSparks(-0.71, 0.35, 7.45, 10);

    if (count >= total) {
      this.state.sapphireReady = true;
      this.state.mysteryPortalOpen = true;
      this.state.mirrorPortalUnlocked = true;
      this.triggerCameraBulbFlash(0.16);
      this.audio.play('electric_zap', 0.85, 0.03);
      this.audio.play('jackpot_fanfare', 0.9, 0.02);
      this.popupAt(-0.71, 1.0, 7.45, 'SAPPHIRE ROSE COMPLETE!', 'cyan');
      this.setDmd(
        'SAPPHIRE ROSE COMPLETE!',
        'SHOOT THE LODGE PORTAL TO SOLVE THE MYSTERY!',
        4.6
      );
      this.showCallout(
        'SAPPHIRE ROSE MASTERED!',
        'SHOOT THE LODGE PORTAL FOR FINALE JACKPOT MULTIBALL!',
        'cyan',
        4.4
      );
    } else if (count % cluesPerPetal === 0) {
      const petalsLit = Math.floor(count / cluesPerPetal);
      this.popupAt(x, 1.18, z, `SAPPHIRE ROSE PETAL ${petalsLit}/7!`, 'cyan');
      this.setDmd(`SAPPHIRE ROSE PETAL ${petalsLit}/7`, `${count}/${total} CLUES • KEEP INVESTIGATING`, 2.6);
      void sourceLabel;
    } else {
      this.popupAt(x, 1.18, z, `SAPPHIRE ROSE ${count}/${total}`, 'cyan');
      void sourceLabel;
    }
  }

  private triggerFinaleMultiball(): void {
    this.state.mode = 'finale_multiball';
    this.state.modeTimer = 30.0;
    this.state.sapphireReady = false;
    this.state.sapphireClues = 0;
    this.state.finaleJackpotsHit = 0;
    this.state.mysteryPortalOpen = false;
    this.state.mirrorPortalUnlocked = false;
    this.state.mysteryLetters = 0;
    this.state.ballSaveTimer = Math.max(this.state.ballSaveTimer, 12.0);
    this.triggerCameraBulbFlash(0.22);
    this.state.nextComboRamps = ['sheriff', 'timberline', 'roadhouse'];
    this.pearlClaimedThisMultiball = false;
    this.state.goldenPearlAvailable = true;
    this.featuresCompleted++;

    this.audio.play('jackpot_fanfare', 0.95, 0.01);
    this.audio.play('electric_zap', 0.85, 0.03);
    this.audio.playCinematicCallout('vo_big_jackpots', 0.98, 0.14);
    this.scene3D.triggerShake(0.42, 0, 0);
    this.scene3D.emitSparks(-0.71, 0.55, 7.45, 24);
    this.scene3D.emitSparks(PORTAL_POS.x, 0.55, PORTAL_POS.z, 22);

    // Launch any ball waiting in the shooter lane
    for (const b of this.physics.balls) {
      if (!b.pendingRemoval && b.inShooterLane) {
        b.vz = -44.0;
      }
    }

    // Spawn up to 4 active balls for an explosive Finale Multiball!
    const finaleSpawns = [
      { x: -3.2, z: -4.6, vx: 5.5, vz: 9.8 },
      { x: 2.3, z: -4.4, vx: -5.5, vz: 9.8 },
      { x: -1.1, z: -6.5, vx: (Math.random() - 0.5) * 6.0, vz: 10.6 },
    ];
    let spIdx = 0;
    while (this.physics.getActiveBallCount() < 4 && spIdx < finaleSpawns.length) {
      const sp = finaleSpawns[spIdx++];
      this.scene3D.emitSparks(sp.x, 0.5, sp.z, 16);
      this.physics.spawnExtraBall(
        sp.x + (Math.random() - 0.5) * 0.4,
        sp.z + (Math.random() - 0.5) * 0.4,
        sp.vx,
        sp.vz
      );
    }

    const pts = this.addScore(100000, true);
    this.popupAt(-0.71, 1.35, 7.45, `+${pts.toLocaleString()} FINALE MULTIBALL!`, 'gold');
    this.setDmd(
      'MYSTERY SOLVED — FINALE MULTIBALL!',
      '4X SCORING • ALL FIRE RAMPS & PORTAL = SUPER JACKPOT!',
      5.0
    );
    this.showCallout(
      'BIG JACKPOTS! FINALE MULTIBALL!',
      `ALL RAMPS BLAZING • +${pts.toLocaleString()} • 30s`,
      'gold',
      4.6
    );
  }

  private awardFinaleJackpot(x: number, z: number, label: string): void {
    this.state.finaleJackpotsHit += 1;
    this.triggerCameraBulbFlash(0.16);
    this.audio.play('jackpot_fanfare', 0.92, 0.02);
    this.audio.playCinematicCallout('vo_big_jackpots', 0.98, 0.06);
    this.scene3D.triggerShake(0.3, 0, 0);
    this.scene3D.emitSparks(x, 0.75, z, 24);
    const pts = this.addScore(100000, true);
    this.popupAt(x, 1.25, z, `BIG JACKPOT! +${pts.toLocaleString()}`, 'gold');
    this.setDmd(
      `FINALE SUPER JACKPOT #${this.state.finaleJackpotsHit}!`,
      `${label} • +${pts.toLocaleString()}`,
      3.4
    );
    this.showCallout(
      'BIG JACKPOTS!',
      `${label} • +${pts.toLocaleString()}`,
      'gold',
      2.8
    );
  }

  private awardMysteryLetter(x: number, z: number, sourceLabel: string, force = false): void {
    this.awardSapphireClue(x, z, sourceLabel, force);
    if (this.state.mysteryPortalOpen || this.state.mode === 'mirror_multiball' || this.state.mode === 'finale_multiball') return;
    if (this.state.mysteryLetters >= MYSTERY_WORD.length) return;
    // Never open the Mystery Portal during the first minute or first few hits
    if (this.state.mysteryLetters >= MYSTERY_WORD.length - 1 && !this.canOpenPortal(force)) {
      this.audio.play('diner_chime', 0.75, 0.05);
      this.popupAt(x, 0.9, z, `MYSTERY CHARGING (${this.state.mysteryLetters}/7)`, 'cyan');
      this.setDmd(
        `MYSTERY CHARGING (${this.state.mysteryLetters}/7)`,
        'KEEP SHOOTING — PORTAL AWAKENS LATER IN PLAY',
        2.4
      );
      return;
    }
    const letter = MYSTERY_WORD[this.state.mysteryLetters];
    this.state.mysteryLetters += 1;
    this.audio.play('diner_chime', 0.8, 0.05);
    this.popupAt(x, 0.9, z, `CLUE '${letter}' (${this.state.mysteryLetters}/7)`, 'cyan');

    if (this.state.mysteryLetters >= MYSTERY_WORD.length) {
      this.state.mysteryPortalOpen = true;
      this.state.mirrorPortalUnlocked = true;
      this.audio.play('electric_zap', 0.85, 0.03);
      this.audio.play('jackpot_fanfare', 0.78, 0.02);
      this.setDmd('M-Y-S-T-E-R-Y SPELLED!', 'SHOOT THE MIRROR PORTAL FOR MULTIBALL!', 4.2);
      this.showCallout('MYSTERY PORTAL OPEN!', 'SHOOT THE VELVET PORTAL FOR MIRROR-BALL MULTIBALL', 'cyan', 3.8);
      this.triggerStory('portal', true);
    } else {
      this.setDmd(
        `CLUE FOUND: '${letter}' (${this.state.mysteryLetters}/7)`,
        `${sourceLabel} • SPELL M-Y-S-T-E-R-Y TO OPEN PORTAL`,
        2.4
      );
    }
  }

  private awardMirrorSeal(sourceKey: string, label: string): void {
    if (this.state.mirrorSeals >= 3) return;
    if (this.sealSources.has(sourceKey)) return;
    this.sealSources.add(sourceKey);
    this.state.mirrorSeals = Math.min(3, this.sealSources.size);
    const portalReady = this.canOpenPortal();
    this.state.mirrorPortalUnlocked =
      portalReady && (this.state.mysteryPortalOpen || this.state.mirrorSeals > this.state.mirrorLocks);
    this.audio.play('diner_chime', 0.85, 0.03);
    if (this.state.mirrorSeals >= 3 && portalReady) {
      this.setDmd(
        `MIRROR LOCK ${this.state.mirrorLocks + 1} LIT! (ALL SEALS OPEN)`,
        `SHOOT VELVET PORTAL TO LOCK BALL (${this.state.mirrorLocks}/3 LOCKED)`,
        3.6
      );
    } else {
      this.setDmd(
        `MIRROR SEAL ${this.state.mirrorSeals}/3`,
        `${label} • SPELL MYSTERY OR LOCK BALLS AT PORTAL`,
        2.6
      );
    }
  }

  private triggerItSpirit(): void {
    if (this.state.itSpiritActive || this.state.goldenPearlSpaceTimer > 0) return;
    this.state.itSpiritActive = true;
    this.state.itSpiritTimer = 20.0;
    this.state.itSpiritHitsRemaining = 3;
    this.audio.play('vinyl_crackle', 0.78, 0.02);
    this.setDmd('IT APPROACHES FROM THE PASS!', 'DARK MIST RISES • HIT 3 TARGETS TO BANISH IT', 4.0);
    this.showCallout('IT IS IN THE MIST...', 'HIT 3 TARGETS OR RAMPS TO BANISH THE DARKNESS', 'crimson', 3.6);
    if (!this.triggerStory('it_spirit', true)) {
      this.audio.playVoiceLine('vo_it_spirit', 0.9, 0.15);
    }
  }

  private damageItSpirit(x: number, z: number): void {
    if (!this.state.itSpiritActive) return;
    this.state.itSpiritHitsRemaining = Math.max(0, this.state.itSpiritHitsRemaining - 1);
    if (this.state.itSpiritHitsRemaining <= 0) {
      this.state.itSpiritActive = false;
      this.state.itSpiritTimer = 0;
      this.itSpiritCooldown = 42.0;
      this.state.lavenderWashTimer = 1.8;
      this.audio.play('jackpot_fanfare', 0.85, 0.02);
      const pts = this.addScore(40000);
      this.popupAt(x, 1.1, z, `+${pts.toLocaleString()} IT BANISHED!`, 'lavender');
      this.setDmd('DARKNESS BANISHED! +40,000', 'THE MOUNTAIN PASS CLEARS', 3.4);
      this.showCallout('IT BANISHED!', `+${pts.toLocaleString()} MOUNTAIN PASS CLEARED`, 'lavender', 3.0);
    } else {
      this.popupAt(x, 0.85, z, `IT: ${this.state.itSpiritHitsRemaining} LEFT`, 'crimson');
    }
  }

  private triggerMealsOnWheels(): void {
    if (this.state.mealsOnWheelsUsedThisBall) {
      return;
    }
    this.state.mealsOnWheelsUsedThisBall = true;
    for (const st of this.physics.standupTargets) {
      if (st.zone === 'meals_edge') st.down = true;
    }
    this.state.mealsOnWheelsTimer = 14.0;
    this.scene3D.emitSparks(MEALS_EDGE_POS.x, 0.55, MEALS_EDGE_POS.z, 18);
    this.scene3D.triggerShake(0.22, 0, 0);
    this.audio.play('diner_chime', 0.72, 0.02);
    const pts = this.addScore(18000, true);
    this.popupAt(MEALS_EDGE_POS.x, 1.0, MEALS_EDGE_POS.z, `+${pts.toLocaleString()} MEALS ON WHEELS!`, 'emerald');
    this.setDmd('MEALS ON WHEELS EDGE SHOT!', 'ALL TARGETS AWARD 2X + BONUS (14s • 1X/BALL)', 3.8);
    this.showCallout('MEALS ON WHEELS!', 'TIGHT EDGE SHOT • 2X BONUS FOR 14s (1X/BALL)', 'emerald', 3.4);
    if (!this.triggerStory('meals_on_wheels', true)) {
      this.audio.playVoiceLine('vo_meals_wheels', 0.9, 0.08);
    }
  }

  private handleSlotMachineHit(x: number, z: number): void {
    this.scene3D.triggerSlotHit();
    this.scene3D.emitSparks(x, 0.6, z, 14);
    this.scene3D.triggerShake(0.16, -0.5, 0);
    this.audio.play('slot_spin', 0.85, 0.04);
    this.state.slotSpinTimer = 1.15;

    if (this.state.slotHitsProgress >= 5) {
      this.state.slotHitsProgress = 0;
      this.state.slotSevens = 0;
    }
    this.state.slotHitsProgress = Math.min(5, this.state.slotHitsProgress + 1);
    // Skill-tuned: hits 1-2 prime the reels, hits 3-5 lock each '7'
    this.state.slotSevens = Math.max(0, this.state.slotHitsProgress - 2);

    if (this.state.slotHitsProgress >= 5) {
      this.state.slotSevens = 3;
      this.state.ballSaveTimer = Math.max(this.state.ballSaveTimer, 14.0);
      this.state.lavenderWashTimer = 1.8;
      this.audio.play('ball_save', 0.85, 0.02);
      this.audio.play('jackpot_fanfare', 0.85, 0.02);
      this.audio.playCinematicCallout('vo_big_jackpots', 0.96, 0.12);
      const pts = this.addScore(50000, true);
      this.popupAt(x, 1.15, z, `7-7-7! BALL SAVE + LODGE ESCAPE!`, 'gold');
      this.triggerLodgeEscape();
      this.setDmd('7-7-7 SLOT JACKPOT!', `BALL SAVE (14s) + LODGE ESCAPE! +${pts.toLocaleString()}`, 4.4);
      this.showCallout('7-7-7 JACKPOT!', 'BALL SAVE ACTIVATED + LODGE ESCAPE MODE!', 'gold', 4.0);
      this.triggerStory('slot_777', true);
    } else {
      const pts = this.addScore(6000 + this.state.slotHitsProgress * 2000, true);
      const reels =
        this.state.slotSevens === 0
          ? '[SPIN]'
          : this.state.slotSevens === 1
            ? '[7 - -]'
            : '[7 7 -]';
      this.popupAt(x, 1.0, z, `SLOT ${reels} (${this.state.slotHitsProgress}/5) +${pts.toLocaleString()}`, 'gold');
      this.setDmd(
        `777 SLOT MACHINE (${this.state.slotHitsProgress}/5)`,
        '5 PRECISION HITS FOR 777: BALL SAVE + LODGE ESCAPE!',
        2.6
      );
      this.triggerStory('slot_machine', true);
    }
  }

  private handleFootballChallenge(x: number, z: number): void {
    this.state.footballHits += 1;
    this.scene3D.emitSparks(x, 0.65, z, 14);
    this.scene3D.triggerShake(0.16, 0, 0);
    this.registerFastShot(x, z);
    if (this.state.footballHits >= 3) {
      this.state.footballHits = 0;
      this.state.footballTouchdowns += 1;
      this.featuresCompleted++;
      this.state.lavenderWashTimer = 1.6;
      this.audio.play('jackpot_fanfare', 0.85, 0.02);
      const pts = this.addScore(45000, true);
      this.popupAt(x, 1.15, z, `SAWMILL RUN! +${pts.toLocaleString()}`, 'gold');
      this.setDmd('SAWMILL RUN COMPLETE!', `+${pts.toLocaleString()} TIMBER FLUME CLEARED`, 3.4);
      this.showCallout('SAWMILL RUN!', `TIMBER FLUME CLEARED • +${pts.toLocaleString()}`, 'gold', 2.8, 2);
      this.awardMysteryLetter(x, z, 'SAWMILL RUN');
      this.triggerStory('school', true);
    } else {
      this.audio.play('diner_chime', 0.65, 0.05);
      const stage = this.state.footballHits === 1 ? 'TIMBER TRAIL' : 'MILL FLUME';
      const pts = this.addScore(10000, true);
      this.popupAt(x, 0.95, z, `+${pts.toLocaleString()} ${stage}`, 'gold');
      this.setDmd(`SAWMILL RUN: ${stage} (${this.state.footballHits}/3)`, 'CLEAR THE MILL FLUME FOR CLUE BONUS', 2.2);
    }
  }

  private handleBorderChallenge(x: number, z: number): void {
    this.state.borderHits += 1;
    this.scene3D.emitSparks(x, 0.65, z, 14);
    this.scene3D.triggerShake(0.16, 0, 0);
    this.registerFastShot(x, z);
    if (this.state.borderHits >= 3) {
      this.state.borderHits = 0;
      this.state.borderCrossings += 1;
      this.featuresCompleted++;
      this.state.lavenderWashTimer = 1.8;
      this.audio.play('jackpot_fanfare', 0.85, 0.02);
      const pts = this.addScore(55000, true);
      this.popupAt(x, 1.15, z, `WATERFALL CROSSING! +${pts.toLocaleString()}`, 'cyan');
      this.setDmd('WATERFALL CROSSING COMPLETE!', `+${pts.toLocaleString()} BEYOND CEDAR RIDGE`, 3.6);
      this.showCallout('WATERFALL CROSSING!', `RIDGE OVERLOOK CLEARED • +${pts.toLocaleString()}`, 'cyan', 2.8, 2);
      this.awardMirrorSeal('border', 'WATERFALL CROSSING');
      this.awardMysteryLetter(x, z, 'WATERFALL CROSSING');
      this.triggerStory('timberline', true);
    } else {
      this.audio.play('diner_chime', 0.65, 0.05);
      const stage = this.state.borderHits === 1 ? 'RIVER OVERLOOK' : 'FALLS TRAIL';
      const pts = this.addScore(12000, true);
      this.popupAt(x, 0.95, z, `+${pts.toLocaleString()} ${stage}`, 'cyan');
      this.setDmd(`WATERFALL CROSSING: ${stage} (${this.state.borderHits}/3)`, 'SHOOT RIDGE OVERLOOK FOR CLUE', 2.2);
    }
  }

  private openTimberStudyBookshelf(sourceLabel: string): void {
    const wasClosed = this.state.bookshelfOpenTimer <= 0;
    this.state.bookshelfOpenTimer = 20.0;
    this.scene3D.emitSparks(BOOKSHELF_SWITCH_POS.x, 0.7, BOOKSHELF_SWITCH_POS.z, 14);
    this.scene3D.triggerShake(0.14, -0.3, 0);
    if (wasClosed) {
      this.audio.play('recorder_click', 0.85, 0.02);
      this.audio.play('diner_chime', 0.75, 0.04);
      this.audio.playForestWindGustAndOwls(false);
      this.setDmd('TIMBER STUDY OPEN!', `BOOKSHELF ROTATED OPEN BY ${sourceLabel} (20s)`, 3.6);
      this.showCallout('SECRET BOOKSHELF OPEN!', 'SHOOT BACK-LEFT INTO THE TIMBER STUDY CABIN', 'gold', 3.4);
    } else {
      this.audio.play('diner_chime', 0.55, 0.06);
      this.setDmd('TIMBER STUDY EXTENDED (20s)', 'SHOOT BEHIND THE ROTATING BOOKSHELF FOR CLUES!', 2.4);
    }
  }

  private handleTimberStudyClue(label: string, x: number, z: number): void {
    this.state.sideCluesFound += 1;
    this.scene3D.emitSparks(x, 0.65, z, 16);
    this.scene3D.triggerShake(0.14, 0, 0);
    const remaining = this.physics.standupTargets.filter((t) => t.zone === 'timber_study' && !t.down).length;
    this.state.studyCluesFound = 3 - remaining;

    if (remaining === 0) {
      this.state.studyCluesFound = 0;
      this.featuresCompleted++;
      this.state.lavenderWashTimer = 2.0;
      this.audio.play('jackpot_fanfare', 0.88, 0.02);
      this.audio.playCinematicCallout('vo_big_jackpots', 0.96, 0.12);
      const pts = this.addScore(75000, true);
      this.popupAt(x, 1.15, z, `+${pts.toLocaleString()} TIMBER STUDY CLEARED!`, 'lavender');
      this.setDmd('TIMBER STUDY SECRET JACKPOT!', `+${pts.toLocaleString()} ALL CABIN CLUES UNCOVERED`, 4.0);
      this.showCallout('TIMBER STUDY MASTERED!', `+${pts.toLocaleString()} • SECRET CABIN CLEARED`, 'lavender', 3.5);
      this.awardMirrorSeal('timber_study', 'TIMBER STUDY');
      this.awardMysteryLetter(x, z, 'TIMBER STUDY');
      this.physics.resetStandupTargets('timber_study');
      this.triggerStory('timber_study_clue', true);
    } else {
      this.audio.play('diner_chime', 0.72, 0.04);
      const pts = this.addScore(20000, true);
      this.popupAt(x, 1.0, z, `+${pts.toLocaleString()} ${label}`, 'gold');
      this.setDmd(
        `TIMBER STUDY: ${label} (${3 - remaining}/3)`,
        `+${pts.toLocaleString()} • ${remaining} HIDDEN CABIN CLUE${remaining > 1 ? 'S' : ''} LEFT`,
        3.0
      );
      this.triggerStory('timber_study_clue', true);
    }
  }

  private handleSlotSecretClue(label: string, x: number, z: number): void {
    this.state.sideCluesFound += 1;
    this.scene3D.emitSparks(x, 0.6, z, 14);
    const remaining = this.physics.standupTargets.filter((t) => t.zone === 'slot_secret' && !t.down).length;
    if (remaining === 0) {
      this.audio.play('jackpot_fanfare', 0.82, 0.02);
      const pts = this.addScore(40000, true);
      this.popupAt(x, 1.1, z, `+${pts.toLocaleString()} SLOT ALCOVE BONUS!`, 'gold');
      this.setDmd('LEFT SLOT ALCOVE CLEARED!', `+${pts.toLocaleString()} • SLOT MACHINE PRIMED!`, 3.4);
      this.showCallout('SLOT ALCOVE SECRET!', `+${pts.toLocaleString()} • CASINO CLUES COLLECTED`, 'gold', 3.0);
      this.physics.resetStandupTargets('slot_secret');
      this.awardMysteryLetter(x, z, 'SLOT ALCOVE');
    } else {
      this.audio.play('diner_chime', 0.66, 0.04);
      const pts = this.addScore(16000, true);
      this.popupAt(x, 0.95, z, `+${pts.toLocaleString()} ${label}`, 'gold');
      this.setDmd(`SLOT ALCOVE: ${label}`, `+${pts.toLocaleString()} • HIT 777 & SECOND CLUE FOR BONUS`, 2.8);
    }
    this.triggerStory('slot_machine', true);
  }

  private handleSidePlayfieldClue(label: string, x: number, z: number, isDinerSide: boolean): void {
    this.state.sideCluesFound += 1;
    this.scene3D.emitSparks(x, 0.6, z, 14);
    const remaining = isDinerSide
      ? this.physics.standupTargets.filter((t) => t.zone === 'diner_secret' && !t.down).length
      : 1;
    if (isDinerSide && remaining === 0) {
      this.audio.play('jackpot_fanfare', 0.85, 0.02);
      const pts = this.addScore(50000, true);
      this.popupAt(x, 1.15, z, `+${pts.toLocaleString()} DINER BACKROOM!`, 'emerald');
      this.setDmd('SECRET DINER BACKROOM CLEARED!', `+${pts.toLocaleString()} ALL 3 SECRET CLUES FOUND`, 3.8);
      this.showCallout('DINER BACKROOM CLEARED!', `+${pts.toLocaleString()} SECRET CLUE JACKPOT`, 'emerald', 3.2);
      this.awardMysteryLetter(x, z, 'DINER BACKROOM');
      this.physics.resetStandupTargets('diner_secret');
    } else {
      this.audio.play('diner_chime', 0.62, 0.05);
      const pts = this.addScore(16000, true);
      this.popupAt(x, 1.0, z, `+${pts.toLocaleString()} ${label}`, isDinerSide ? 'emerald' : 'cyan');
      this.setDmd(
        isDinerSide ? `SECRET DINER ROOM: ${label}` : `FOREST ALCOVE: ${label}`,
        `+${pts.toLocaleString()} SIDE PLAYFIELD CLUE (#${this.state.sideCluesFound})`,
        3.0
      );
      if (this.state.sideCluesFound % 2 === 0) {
        this.awardMysteryLetter(x, z, label);
      }
    }
    this.triggerStory(isDinerSide ? 'diner' : 'cedar_log', true);
  }

  private handleSpecialPropHit(
    propId: 'cedar_log' | 'diary' | 'donut',
    label: string,
    x: number,
    z: number
  ): void {
    const isSkillWindow = this.state.skillShotTimer > 0 || this.state.upperSkillShotTimer > 0;
    const basePts = isSkillWindow ? 22000 : 9000;
    const pts = this.addScore(basePts, true);
    this.audio.play('diner_chime', 0.65, 0.04);
    this.scene3D.emitSparks(x, 0.55, z, 14);
    this.popupAt(
      x,
      0.95,
      z,
      isSkillWindow ? `+${pts.toLocaleString()} ${label} SKILL!` : `+${pts.toLocaleString()} ${label}`,
      'cyan'
    );

    if (!this.state.clueChainSteps.includes(propId)) {
      this.state.clueChainSteps = [...this.state.clueChainSteps, propId];
    }

    if (this.state.clueChainSteps.length >= 3) {
      const ordered =
        this.state.clueChainSteps[0] === 'cedar_log' &&
        this.state.clueChainSteps[1] === 'diary' &&
        this.state.clueChainSteps[2] === 'donut';
      this.state.clueChainCompletions += 1;
      this.state.clueChainSteps = [];
      this.featuresCompleted++;
      this.state.lavenderWashTimer = 2.0;
      this.audio.play('jackpot_fanfare', 0.85, 0.02);
      const chainBonus = this.addScore(ordered ? 85000 : 50000, true);
      this.awardMysteryLetter(x, z, 'CLUE CHAIN');
      this.popupAt(x, 1.2, z, `+${chainBonus.toLocaleString()} CLUE CHAIN!`, 'lavender');
      this.setDmd(
        ordered ? 'ORDERED CLUE CHAIN! +85,000' : 'TOWN CLUE CHAIN! +50,000',
        'LOG • NOTEBOOK • DONUT LINKED!',
        3.8
      );
      this.showCallout(
        ordered ? 'PERFECT CLUE CHAIN!' : 'TOWN CLUE CHAIN!',
        `LOG → NOTEBOOK → DONUT • +${chainBonus.toLocaleString()}`,
        'lavender',
        3.5
      );
      this.triggerStory('clue_chain', true);
    } else {
      this.awardSapphireClue(x, z, label);
      this.setDmd(
        `${label} CLUE (${this.state.clueChainSteps.length}/3)`,
        'COLLECT LOG, NOTEBOOK & DONUT!',
        2.6
      );
      this.triggerStory(propId, true);
    }
  }

  private handleLodgeFurnitureHit(target: LodgeFurnitureTarget): void {
    this.audio.play('drop_target', 0.72, 0.04);
    this.audio.play('diner_chime', 0.55, 0.07);
    this.scene3D.emitSparks(target.x, 0.55, target.z, 12);
    this.scene3D.triggerShake(0.14, 0, 0);

    const pts = this.addScore(15000, true);
    this.popupAt(target.x, 0.95, target.z, `+${pts.toLocaleString()} ${target.label}!`, 'crimson');

    const hitCount = this.physics.lodgeFurniture.filter((f) => f.hit).length;
    this.state.lodgeFurnitureHits = hitCount;

    if (hitCount >= 3) {
      const bonus = this.addScore(60000, true);
      this.state.lavenderWashTimer = 2.0;
      this.audio.play('jackpot_fanfare', 0.85, 0.02);
      this.physics.resetLodgeFurniture();
      this.state.lodgeFurnitureHits = 0;
      this.popupAt(target.x, 1.2, target.z, `+${bonus.toLocaleString()} LODGE SANCTUM!`, 'lavender');
      this.setDmd(`LODGE SANCTUM! +${bonus.toLocaleString()}`, 'CHAIR, LAMP & STATUE STRUCK!', 3.6);
      this.showCallout('LODGE SANCTUM!', `CHAIR • LAMP • STATUE • +${bonus.toLocaleString()}`, 'crimson', 3.4);
      this.triggerStory('lodge_furniture_all', true);
    } else {
      this.setDmd(
        `${target.label} HIT (${hitCount}/3)`,
        'HIT CHAIR, LAMP & STATUE!',
        2.4
      );
      this.triggerStory(target.id, true);
    }
  }

  private triggerDreamyMode(): void {
    this.state.dreamyModeTimer = 18.0;
    this.state.jukeboxDanceTimer = 18.0;
    this.audio.setDreamyMusic(true);
    this.audio.play('diner_chime', 0.65, 0.02);
    const pts = this.addScore(10000, true);
    this.popupAt(9.15, 1.0, 5.55, `+${pts.toLocaleString()} DINER JAZZ!`, 'lavender');
    this.setDmd('PINECREST JUKEBOX!', 'DREAMY JAZZ & HALF-SPEED FLOAT (18s)', 3.8);
    this.showCallout('PINECREST JUKEBOX!', 'DREAMY JAZZ • FLOATING PHYSICS', 'lavender', 3.4);
    this.triggerStory('jukebox', true);
  }

  private triggerSweepingBonus(): void {
    this.state.sweepingBonusCount += 1;
    this.state.stageSingerTimer = 14.0;
    this.audio.play('jackpot_fanfare', 0.72, 0.03);
    this.scene3D.emitSparks(ROADHOUSE_BOOTH_POS.x, 0.65, ROADHOUSE_BOOTH_POS.z, 14);
    const pts = this.addScore(35000, true);
    this.popupAt(ROADHOUSE_BOOTH_POS.x, 1.05, ROADHOUSE_BOOTH_POS.z, `+${pts.toLocaleString()} SWEEPING!`, 'crimson');
    this.setDmd('SWEEPING SKILLSHOT!', `VELVET STAGE BONUS • +${pts.toLocaleString()}`, 3.6);
    this.showCallout('SWEEPING SKILLSHOT!', `VELVET STAGE • +${pts.toLocaleString()}`, 'crimson', 3.2);
    this.triggerStory('roadhouse', true);
  }

  private triggerNoirStrobe(): void {
    if (this.state.noirStrobeTimer > 0) return;
    this.state.noirStrobeTimer = 4.6;
    this.audio.play('vinyl_crackle', 0.92, 0.02);
    this.audio.play('electric_zap', 0.68, 0.03);
    this.scene3D.triggerShake(0.22, 0, 0);
    this.setDmd('NOIR STROBE!', 'TIME FROZEN • BALLS FLOATING', 4.2);
    this.showCallout('NOIR STROBE!', 'THE LODGE • TIME SUSPENDED', 'lavender', 3.8);
  }

  private advanceClock(deltaMinutes = 1, force = false): void {
    if (this.state.screen !== 'playing' || deltaMinutes <= 0) return;
    const prev = this.state.clockMinutes;
    let next = prev + deltaMinutes;
    // Portals cannot open during the first 60s of active gameplay or before sufficient playfield hits
    const portalAllowed = this.canOpenPortal(force);
    if (!portalAllowed) {
      if (prev < 157 && next >= 157) {
        next = 156;
      } else if (prev < 197 && next >= 197) {
        next = 196;
      }
    }
    // Cycle clock smoothly between 2:00 (120) and 3:59 (239) so 2:37 (157) and 3:17 (197) recur cleanly
    const crossed237 = portalAllowed && prev < 157 && next >= 157;
    const crossed317 = portalAllowed && prev < 197 && next >= 197;
    if (next >= 240) {
      next = 120 + (next - 240);
    }
    this.state.clockMinutes = next;

    if (crossed237) {
      this.state.clockMinutes = 157; // Hold exact 2:37 moment
      this.state.clockPortalsOpened += 1;
      this.state.mysteryPortalOpen = true;
      this.state.mirrorPortalUnlocked = true;
      this.audio.play('diner_chime', 0.85, 0.02);
      this.audio.play('electric_zap', 0.82, 0.03);
      this.setDmd('2:37 — VELVET PORTAL OPEN!', 'SHOOT CENTER PORTAL • NOIR STROBE!', 4.2);
      this.showCallout('2:37 PORTAL OPEN!', 'VELVET MIRROR PORTAL UNLOCKED', 'cyan', 3.6);
      this.triggerStory('portal', true);
      this.triggerNoirStrobe();
    } else if (crossed317) {
      this.state.clockMinutes = 197; // Hold exact 3:17 moment
      this.state.clockPortalsOpened += 1;
      this.state.bookshelfOpenTimer = Math.max(this.state.bookshelfOpenTimer, 24.0);
      this.state.owlLockLit = true;
      this.audio.play('owl_hoot', 0.88, 0.02);
      this.audio.play('jackpot_fanfare', 0.78, 0.02);
      this.setDmd('3:17 — STUDY & OWL PORTAL!', 'BOOKSHELF OPEN + OWL LOCK LIT!', 4.2);
      this.showCallout('3:17 PORTAL OPEN!', 'TIMBER STUDY + OWL LOCK LIT', 'gold', 3.6);
    }
  }

  private handleExtraBallTargetHit(label: string, x: number, z: number): void {
    this.state.extraBallHits += 1;
    this.advanceClock(2);
    this.scene3D.emitSparks(x, 0.65, z, 14);
    const pts = this.addScore(12000, true);
    const hitsNeeded = this.state.extraBallHitsRequired;
    const clockNeeded = this.state.extraBallClockRequired;
    const hitsReady = this.state.extraBallHits >= hitsNeeded;
    const clockReady = this.state.clockPortalsOpened >= clockNeeded;

    if (hitsReady && clockReady) {
      this.state.extraBallHits = 0;
      this.state.extraBallsAwarded += 1;
      // Hard escalating requirements: more clock portals + more precision target hits for each extra ball!
      this.state.extraBallHitsRequired = 8 + this.state.extraBallsAwarded * 3;
      this.state.extraBallClockRequired = 2 + this.state.extraBallsAwarded;
      this.state.lives += 1;
      this.state.lavenderWashTimer = 2.0;
      this.audio.play('jackpot_fanfare', 0.88, 0.02);
      this.popupAt(x, 1.15, z, 'EXTRA BALL AWARDED!', 'gold');
      this.setDmd('EXTRA BALL AWARDED!', '+1 BALL • CLOCK & TARGETS MASTERED!', 4.0);
      this.showCallout('EXTRA BALL!', `+1 BALL • MASTERED ${hitsNeeded} HITS + ${clockNeeded} PORTALS`, 'gold', 3.6);
      this.triggerStory('extra_ball', true);
    } else {
      this.audio.play('diner_chime', 0.68, 0.04);
      const clockStatus = `${Math.min(this.state.clockPortalsOpened, clockNeeded)}/${clockNeeded} PORTALS`;
      const hitsStatus = `${Math.min(this.state.extraBallHits, hitsNeeded)}/${hitsNeeded} HITS`;
      this.popupAt(x, 1.0, z, `EXTRA BALL: ${hitsStatus} • ${clockStatus}`, 'gold');
      this.setDmd(
        `EXTRA BALL (${hitsStatus} • ${clockStatus})`,
        clockReady ? 'HIT EXTRA BALL TARGETS TO CLAIM!' : 'ADVANCE CLOCK TO 2:37 & 3:17 + HIT TARGETS!',
        3.0
      );
      void label;
      void pts;
    }
  }

  private triggerGoldenPearlJackpot(): void {
    this.pearlClaimedThisMultiball = true;
    this.state.goldenPearlAvailable = false;
    this.state.goldenPearlsCollected += 1;
    this.state.goldenPearlSpaceTimer = 24.0;
    this.state.mode = 'golden_pearl';
    this.state.modeTimer = 24.0;
    this.state.lavenderWashTimer = 3.0;
    this.featuresCompleted++;
    this.audio.play('jackpot_fanfare', 0.95, 0.01);
    this.audio.playCinematicCallout('vo_big_jackpots', 0.98, 0.12);
    this.scene3D.triggerShake(0.38, 0, 0);
    this.scene3D.emitSparks(GOLDEN_PEARL_POS.x, 0.65, GOLDEN_PEARL_POS.z, 26);
    const pts = this.addScore(250000, true);
    this.popupAt(GOLDEN_PEARL_POS.x, 1.2, GOLDEN_PEARL_POS.z, `+${pts.toLocaleString()} GOLDEN PEARL!`, 'lavender');
    this.setDmd('GOLDEN PEARL JACKPOT!', 'THE TOWER IN THE LAVENDER NEON SEA AWAKENS', 4.8);
    this.showCallout('GOLDEN PEARL JACKPOT!', `+${pts.toLocaleString()} • OUTER SPACE LAVENDER SEA`, 'lavender', 4.5);
    if (!this.triggerStory('golden_pearl', true)) {
      this.audio.playVoiceLine('vo_golden_pearl', 0.95, 0.12);
    }
  }

  private canPlayPortalOpeningQuote(): boolean {
    const portalOpen =
      this.state.mysteryPortalOpen ||
      this.state.clockPortalsOpened > 0 ||
      this.state.mirrorPortalUnlocked;
    return this.gameClockSec >= 60.0 && portalOpen;
  }

  private triggerStory(trigger: StoryTrigger, playAudio = true): boolean {
    if (playAudio && (this.recorderCooldown > 0 || this.audio.isDialoguePlaying())) return false;
    const allowPortalOpening = this.canPlayPortalOpeningQuote();
    const candidate = STORY_ELEMENTS.find(
      (el) =>
        !this.playedStoryIds.has(el.id) &&
        el.triggers.includes(trigger) &&
        (el.id !== 'story_72' || allowPortalOpening)
    );
    if (!candidate) return false;

    this.playedStoryIds.add(candidate.id);
    this.state.storiesHeardCount = this.playedStoryIds.size;
    this.state.recorderTapeIndex = candidate.index - 1;
    this.state.recorderSpeaker = candidate.speaker;
    this.state.recorderCategory = candidate.categoryLabel;
    this.state.recorderText = candidate.text;
    this.state.recorderTimer = 8.0;

    if (playAudio) {
      this.recorderCooldown = 4.2;
      this.audio.playStoryAudio(candidate.audioPath, 0.9, 0.1);
    }
    return true;
  }

  private triggerNextUnplayedStory(playAudio = false): boolean {
    const allowPortalOpening = this.canPlayPortalOpeningQuote();
    const candidate = STORY_ELEMENTS.find(
      (el) => !this.playedStoryIds.has(el.id) && (el.id !== 'story_72' || allowPortalOpening)
    );
    if (!candidate) return false;
    return this.triggerStory(candidate.triggers[0], playAudio);
  }

  private registerShotCombo(x: number, z: number, step = 1): void {
    this.registerFastShot(x, z);
    if (this.state.sanctumNeedsRelight) {
      this.state.sanctumRelightHits += 1;
      if (this.state.sanctumRelightHits >= 2) {
        this.state.sanctumNeedsRelight = false;
        this.state.sanctumRelightHits = 0;
        this.modeAwardsPaid.clear();
        this.popupAt(x, 1.25, z, 'SANCTUM RE-LIT!', 'cyan');
      }
    }
    const prevMult = this.state.shotComboMultiplier;
    this.state.shotComboCount = this.state.shotComboTimer > 0 ? this.state.shotComboCount + step : step;
    this.state.shotComboTimer = 7.5;
    this.state.shotComboMultiplier = Math.min(4, 1 + Math.floor(this.state.shotComboCount / 2));
    if (this.state.shotComboMultiplier > prevMult) {
      this.audio.play('diner_chime', 0.65, 0.03);
      // Minor combo steps show as small floating score popups (no center banner spam!)
      this.popupAt(x, 1.15, z, `COMBO +${this.state.shotComboMultiplier - 1}X`, 'lavender');
    }
  }

  private addScore(basePoints: number, claimTvSecret = false): number {
    // Flattened additive multiplier capped cleanly at 6x
    let mult = 1;
    mult += Math.max(0, this.state.coffeeMultiplier - 1);
    mult += Math.max(0, this.state.shotComboMultiplier - 1);
    if (this.state.pieDoubleTimer > 0) mult += 1;
    if (this.state.mealsOnWheelsTimer > 0) mult += 1;
    if (this.state.rampCascadeTimer > 0) mult += 1;
    if (this.state.nightShiftActive) mult += 1;
    if (this.state.mode === 'lodge_escape' || this.state.mode === 'echoes_multiball') mult += 2;
    else if (this.state.mode === 'finale_multiball') mult += 3;
    else if (
      this.state.mode === 'mystery_jackpot' ||
      this.state.mode === 'mirror_multiball' ||
      this.state.mode === 'golden_pearl'
    ) {
      mult += 1;
    }
    mult = Math.min(6, mult);
    this.state.totalMultiplier = mult;

    const mealsExtra = this.state.mealsOnWheelsTimer > 0 ? 1500 : 0;
    const nightShiftBase = this.state.nightShiftActive ? basePoints * 2 : basePoints;
    let awarded = Math.round((nightShiftBase + mealsExtra) * mult);

    if (claimTvSecret && this.state.tvStaticTimer > 0) {
      awarded += this.state.tvSecretValue;
      this.state.tvStaticTimer = 0;
      this.audio.play('diner_chime', 0.85, 0.03);
      this.setDmd(`TV BONUS +${this.state.tvSecretValue.toLocaleString()}`, this.state.tvSecretLabel, 2.4);
    }

    this.state.score += awarded;
    if (this.state.score > this.state.highScore) {
      this.state.highScore = this.state.score;
      saveHighScore(this.state.highScore);
    }

    if (this.state.score >= this.state.nextMilestone) {
      this.state.lavenderWashTimer = 2.2;
      this.audio.play('jackpot_fanfare', 0.8, 0.02);
      this.setDmd(`MILESTONE ${this.state.nextMilestone.toLocaleString()}`, 'SCORE MILESTONE', 2.8);
      this.state.nextMilestone =
        this.state.nextMilestone < 250000
          ? 250000
          : this.state.nextMilestone < 500000
            ? 500000
            : this.state.nextMilestone + 500000;
    }
    return awarded;
  }

  private isRedLodgeOpen(): boolean {
    return (
      this.state.noirStrobeTimer > 0 ||
      this.state.mode === 'finale_multiball' ||
      this.state.mode === 'lodge_escape' ||
      this.state.mode === 'mirror_multiball' ||
      this.state.mode === 'echoes_multiball' ||
      this.state.mode === 'golden_pearl' ||
      this.state.mysteryPortalOpen ||
      this.state.mirrorLocks > 0 ||
      this.state.lodgeCurtainTimer > 0
    );
  }

  private triggerLodgeCurtainsOncePerBall(): void {
    if (this.state.lodgeCurtainsClosedThisBall) return;
    this.state.lodgeCurtainsClosedThisBall = true;
    this.state.lodgeCurtainTimer = 2.8;
  }

  private triggerLodgeEscape(): void {
    if (this.modeAwardsPaid.has('lodge_escape') && this.state.sanctumNeedsRelight) {
      const pts = this.addScore(8000);
      this.popupAt(-1.3, 1.0, 3.2, `+${pts.toLocaleString()} (RE-LIGHT)`, 'crimson');
      this.setDmd('SANCTUM NEEDS RE-LIGHT', 'HIT 2 RAMPS OR SHOTS TO RE-LIGHT AWARD', 2.4);
      return;
    }
    this.modeAwardsPaid.add('lodge_escape');
    this.state.sanctumNeedsRelight = true;
    this.state.sanctumRelightHits = 0;
    this.state.mode = 'lodge_escape';
    this.state.modeTimer = 18.0;
    this.triggerLodgeCurtainsOncePerBall();
    this.state.lodgeComboHits = 0;
    this.state.lodgeComboTimer = 0;
    this.featuresCompleted++;
    this.audio.play('vinyl_crackle', 0.92, 0.02);
    this.scene3D.triggerShake(0.28, 0, 0);
    this.setDmd('LODGE ESCAPE MODE!', '+2X BONUS • CLEAR ALL VELVET CURTAINS', 3.5);
    this.showCallout('LODGE ESCAPE!', '+2X BONUS • CLEAR THE VELVET CURTAINS', 'crimson', 3.0, 2);
    this.physics.resetDropTargets('lodge');
    const popped = this.physics.popUpNextLodgeCurtain(2);
    for (const pt of popped) {
      this.scene3D.emitSparks(pt.x, 0.35, pt.z, 8);
    }
    this.prevRedLodgeOpen = true;
    this.lodgePopupTimer = 2.4;
    this.markModeCompleted('lodge_escape');
  }

  private autoServeAfterLock(): void {
    if (this.physics.getActiveBallCount() > 0) return;
    const nextBall = this.physics.spawnBallInShooter();
    // Auto-plunge cleanly onto the playfield with clear visual cue so players track the new ball immediately!
    nextBall.vz = -43.5;
    nextBall.vx = (Math.random() - 0.5) * 0.28;
    this.state.shooterIdleTimer = 0;
    this.state.shooterAutoLaunchIn = 0;
    this.audio.play('plunger_release', 0.85, 0.04);
    this.scene3D.emitSparks(6.55, 0.55, 11.2, 18);
    this.popupAt(6.55, 1.2, 10.2, 'NEW BALL LAUNCHED!', 'gold');
    if (this.scene3D.getCameraPreset() !== 'full_tilted') {
      this.scene3D.setCameraPreset('full');
    }
    this.syncCameraState();
  }

  private lockForestBall(ball: BallEntity, target: DropTarget): void {
    // Locks only count after a flipper has hit the ball (fixes plunge-to-lock loop!)
    if (!ball.touchedFlipper) {
      const pts = this.addScore(2500);
      this.popupAt(target.x, 0.9, target.z, `+${pts.toLocaleString()} FLIP TO LOCK`, 'emerald');
      return;
    }
    this.state.treeLocks = Math.min(3, this.state.treeLocks + 1);
    this.triggerLodgeCurtainsOncePerBall();
    this.scene3D.emitSparks(target.x, 0.5, target.z, 14);
    this.scene3D.triggerShake(0.16, 0, 0);
    const pts = this.addScore(10000, true);
    this.popupAt(target.x, 0.9, target.z, `+${pts.toLocaleString()} OWL LOCK`, 'emerald');

    if (this.state.treeLocks < 3) {
      this.audio.play('diner_chime', 0.88, 0.03);
      this.audio.play('owl_hoot', 0.55, 0.06);
      this.audio.playCinematicCallout('vo_its_locked', 0.96, 0.06);
      this.physics.removeBall(ball);
      const nextLock = this.state.treeLocks + 1;
      const lockedCount = this.state.treeLocks;
      this.autoServeAfterLock();
      this.setDmd(
        `BALL ${lockedCount} LOCKED! (${lockedCount}/3)`,
        nextLock === 3
          ? 'OWL LOCK 3 LIT • ONE MORE FOR OWL SWARM MULTIBALL!'
          : `AUTO-LAUNCHED NEXT BALL • OWL LOCK ${nextLock} LIT`,
        3.4
      );
      this.showCallout(`BALL ${lockedCount} LOCKED!`, `${lockedCount}/3 OWL LOCKS • NEXT BALL LAUNCHED`, 'emerald', 2.4, 2);
    } else {
      this.audio.playCinematicCallout('vo_its_locked', 0.96, 0.04);
      this.markModeCompleted('owl_lock');
      this.triggerOwlSwarm(ball);
    }
  }

  private lockMirrorBall(ball: BallEntity): void {
    // Locks only count after a flipper has hit the ball (fixes plunge-to-lock loop!)
    if (!ball.touchedFlipper) {
      const pts = this.addScore(2500);
      this.popupAt(PORTAL_POS.x, 0.9, PORTAL_POS.z, `+${pts.toLocaleString()} FLIP TO LOCK`, 'cyan');
      return;
    }

    // If Solve the Mystery wizard mode is ready, shooting the portal launches Finale Multiball!
    if (this.state.solveMysteryReady || this.state.sapphireReady) {
      this.triggerFinaleMultiball();
      return;
    }

    // If M-Y-S-T-E-R-Y is spelled, shooting the portal launches Mirror-Ball Multiball right away!
    if (this.state.mysteryPortalOpen) {
      this.markModeCompleted('mystery');
      this.triggerMirrorBall(ball);
      return;
    }

    if (!this.canOpenPortal() || this.state.mirrorSeals <= this.state.mirrorLocks) {
      if (!this.state.mirrorTwinUsedThisBall && this.physics.getActiveBallCount() < 2) {
        this.triggerMirrorTwin(ball);
        return;
      }
      this.audio.play('drop_target', 0.6, 0.05);
      const pts = this.addScore(3000);
      this.popupAt(PORTAL_POS.x, 0.8, PORTAL_POS.z, `+${pts.toLocaleString()}`, 'cyan');
      this.setDmd(
        !this.canOpenPortal()
          ? 'PORTAL DORMANT'
          : `PORTAL SEALED (${this.state.mysteryLetters}/7 MYSTERY)`,
        !this.canOpenPortal()
          ? 'KEEP SHOOTING — PORTALS AWAKEN LATER IN PLAY'
          : 'SPELL M-Y-S-T-E-R-Y WITH CLUES & BUMPERS TO OPEN PORTAL',
        2.8
      );
      return;
    }

    this.state.mirrorLocks = Math.min(3, this.state.mirrorLocks + 1);
    this.triggerLodgeCurtainsOncePerBall();
    this.state.mirrorPortalUnlocked =
      this.canOpenPortal() && (this.state.mysteryPortalOpen || this.state.mirrorSeals > this.state.mirrorLocks);
    this.scene3D.emitSparks(PORTAL_POS.x, 0.45, PORTAL_POS.z, 16);
    this.scene3D.triggerShake(0.2, 0, 0);
    const pts = this.addScore(12000, true);
    this.popupAt(PORTAL_POS.x, 0.9, PORTAL_POS.z, `+${pts.toLocaleString()} MIRROR LOCK`, 'cyan');

    if (this.state.mirrorLocks < 3) {
      this.audio.play('electric_zap', 0.72, 0.05);
      this.audio.play('diner_chime', 0.82, 0.02);
      this.audio.playCinematicCallout('vo_its_locked', 0.96, 0.06);
      this.physics.removeBall(ball);
      const lockedCount = this.state.mirrorLocks;
      const nextLock = lockedCount + 1;
      this.autoServeAfterLock();
      this.setDmd(
        `MIRROR BALL ${lockedCount} LOCKED! (${lockedCount}/3)`,
        `AUTO-LAUNCHED NEXT BALL • LOCK ${nextLock} FOR MULTIBALL`,
        3.4
      );
      this.showCallout(`MIRROR LOCK ${lockedCount}/3!`, 'NEXT BALL AUTO-LAUNCHED', 'cyan', 2.4, 2);
    } else {
      this.audio.playCinematicCallout('vo_its_locked', 0.96, 0.04);
      this.markModeCompleted('mystery');
      this.triggerMirrorBall(ball);
    }
  }

  private triggerMirrorTwin(sourceBall?: BallEntity): void {
    this.state.mirrorTwinUsedThisBall = true;
    this.state.mode = 'mirror_multiball';
    this.state.modeTimer = Math.max(this.state.modeTimer, 18.0);
    this.triggerLodgeCurtainsOncePerBall();
    this.pearlClaimedThisMultiball = false;
    this.state.goldenPearlAvailable = true;

    this.audio.play('electric_zap', 0.92, 0.03);
    this.audio.playCinematicCallout('vo_mirror_twin', 0.98, 0.04);
    this.scene3D.triggerShake(0.28, 0, 0);

    const spawnPoint = { x: 2.15, z: -4.25, vx: -5.2, vz: 9.2 };
    this.state.lightningFrom = { x: PORTAL_POS.x, z: PORTAL_POS.z };
    this.state.lightningTo = { x: spawnPoint.x, z: spawnPoint.z };
    this.state.lightningBoltTimer = 0.85;
    this.scene3D.emitSparks(PORTAL_POS.x, 0.45, PORTAL_POS.z, 18);

    for (const b of this.physics.balls) {
      if (!b.pendingRemoval && b.inShooterLane) {
        b.vz = -43.0;
      }
    }

    if (this.physics.getActiveBallCount() < 2) {
      this.scene3D.emitSparks(spawnPoint.x, 0.45, spawnPoint.z, 16);
      this.physics.spawnExtraBall(
        spawnPoint.x + (Math.random() - 0.5) * 0.5,
        spawnPoint.z + (Math.random() - 0.5) * 0.4,
        spawnPoint.vx + (Math.random() - 0.5) * 2.4,
        spawnPoint.vz
      );
    }
    void sourceBall;

    // Display the spoken "Mirror Twin!" quote and callout
    this.state.recorderSpeaker = 'Lodge Echo';
    this.state.recorderCategory = 'PORTAL ECHO';
    this.state.recorderText = 'Mirror Twin!';
    this.state.recorderTimer = 3.8;
    const pts = this.addScore(20000, true);
    this.popupAt(PORTAL_POS.x, 1.05, PORTAL_POS.z, `+${pts.toLocaleString()} MIRROR TWIN!`, 'cyan');
    this.setDmd('MIRROR TWIN!', '"MIRROR TWIN!" • 2 BALLS ACTIVE ON TABLE!', 3.8);
    this.showCallout('MIRROR TWIN!', '"Mirror Twin!" • 2-BALL PORTAL EVENT!', 'cyan', 3.6, 3);
  }

  private triggerMirrorBall(sourceBall: BallEntity): void {
    if (this.modeAwardsPaid.has('mirror_multiball') && this.state.sanctumNeedsRelight) {
      const pts = this.addScore(10000);
      this.popupAt(PORTAL_POS.x, 1.0, PORTAL_POS.z, `+${pts.toLocaleString()} (RE-LIGHT)`, 'cyan');
      return;
    }
    this.modeAwardsPaid.add('mirror_multiball');
    this.state.sanctumNeedsRelight = true;
    this.state.sanctumRelightHits = 0;
    this.state.mode = 'mirror_multiball';
    this.state.modeTimer = 22.0;
    this.triggerLodgeCurtainsOncePerBall();
    this.pearlClaimedThisMultiball = false;
    this.state.goldenPearlAvailable = true;
    this.featuresCompleted++;
    this.audio.play('electric_zap', 0.9, 0.03);
    this.audio.play('jackpot_fanfare', 0.82, 0.02);
    this.audio.playCinematicCallout('vo_mirror_twin', 0.98, 0.04);
    this.scene3D.triggerShake(0.32, 0, 0);

    const spawnPoints = [
      { x: 2.2, z: -4.2, vx: -5.5, vz: 9.5 },
      { x: -3.2, z: -4.8, vx: 6.0, vz: 9.2 },
    ];
    this.state.lightningFrom = { x: PORTAL_POS.x, z: PORTAL_POS.z };
    this.state.lightningTo = { x: spawnPoints[0].x, z: spawnPoints[0].z };
    this.state.lightningBoltTimer = 0.75;
    this.scene3D.emitSparks(PORTAL_POS.x, 0.4, PORTAL_POS.z, 16);

    for (const b of this.physics.balls) {
      if (!b.pendingRemoval && b.inShooterLane) {
        b.vz = -43.0;
      }
    }

    // Reset MYSTERY letters & Mirror Locks for the next cycle
    this.sealSources.clear();
    this.state.mirrorSeals = 0;
    this.state.mirrorLocks = 0;
    this.state.mysteryLetters = 0;
    this.state.mysteryPortalOpen = false;
    this.state.mirrorPortalUnlocked = false;

    let idx = 0;
    while (this.physics.getActiveBallCount() < 3 && idx < spawnPoints.length) {
      const sp = spawnPoints[idx++];
      this.scene3D.emitSparks(sp.x, 0.4, sp.z, 14);
      this.physics.spawnExtraBall(
        sp.x + (Math.random() - 0.5) * 0.6,
        sp.z + (Math.random() - 0.5) * 0.5,
        sp.vx + (Math.random() - 0.5) * 3.0,
        sp.vz
      );
    }
    void sourceBall;
    this.state.recorderSpeaker = 'Lodge Echo';
    this.state.recorderCategory = 'PORTAL ECHO';
    this.state.recorderText = 'Mirror Twin!';
    this.state.recorderTimer = 3.8;
    this.setDmd('MIRROR TWIN MULTIBALL!', '"MIRROR TWIN!" • SHOOT LODGE FOR GOLDEN PEARL!', 4.0);
    this.showCallout('MIRROR TWIN!', '"Mirror Twin!" • GRAB THE GOLDEN PEARL IN THE LODGE!', 'cyan', 3.8, 3);
    this.addScore(35000, true);
  }

  private triggerOwlSwarm(sourceBall?: BallEntity): void {
    this.state.mode = 'owl_swarm';
    this.state.modeTimer = 22.0;
    this.state.treeLocks = 0;
    this.pearlClaimedThisMultiball = false;
    this.state.goldenPearlAvailable = true;
    this.triggerCameraBulbFlash(0.14);
    this.featuresCompleted++;
    this.audio.play('owl_hoot', 0.92, 0.03);
    this.audio.play('jackpot_fanfare', 0.85, 0.02);
    this.audio.playForestWindGustAndOwls(true);
    this.scene3D.triggerShake(0.32, 0, 0);
    this.physics.resetDropTargets('tree');
    this.triggerStory('owl_swarm', true);

    for (const b of this.physics.balls) {
      if (!b.pendingRemoval && b.inShooterLane) {
        b.vz = -43.0;
      }
    }

    const treeReleasePts = [
      { x: -3.5, z: -6.3, vx: 3.8, vz: 10.2 },
      { x: -0.95, z: -8.6, vx: (Math.random() - 0.5) * 6.0, vz: 10.8 },
      { x: 1.4, z: -5.4, vx: -4.2, vz: 10.0 },
    ];
    let ptIdx = 0;
    while (this.physics.getActiveBallCount() < 3) {
      const pt = treeReleasePts[ptIdx % treeReleasePts.length];
      ptIdx++;
      this.scene3D.emitSparks(pt.x, 0.45, pt.z, 12);
      this.physics.spawnExtraBall(
        pt.x + (Math.random() - 0.5) * 0.4,
        pt.z,
        pt.vx + (Math.random() - 0.5) * 2.5,
        pt.vz
      );
    }
    void sourceBall;
    this.setDmd('OWL SWARM MULTIBALL!', 'JACKPOT LIT! SHOOT GOLDEN PEARL IN CENTER LODGE (+250K)', 4.2);
    this.showCallout('OWL SWARM MULTIBALL!', 'GOLDEN PEARL JACKPOT (+250K) LIT IN CENTER LODGE!', 'lavender', 3.8, 3);
    this.addScore(35000, true);
  }

  private triggerUltimateMysteryJackpot(): void {
    this.state.mode = 'mystery_jackpot';
    this.state.modeTimer = 14.0;
    this.state.spectralOwlActive = true;
    this.state.spectralOwlTimer = 14.0;
    this.state.lavenderWashTimer = 2.4;
    this.audio.play('owl_hoot', 0.9, 0.02);
    this.audio.play('jackpot_fanfare', 0.88, 0.02);
    this.audio.playCinematicCallout('vo_big_jackpots', 0.98, 0.12);
    this.scene3D.triggerShake(0.34, 0, 0);
    const pts = this.addScore(150000, true);
    this.popupAt(MYSTERY_TARGET_POS.x, 1.2, MYSTERY_TARGET_POS.z, `+${pts.toLocaleString()} OWL JACKPOT!`, 'lavender');
    this.setDmd('ULTIMATE MYSTERY JACKPOT!', 'THE SPECTRAL OWL HOVERS ABOVE (+150K)', 4.5);
    this.showCallout('SPECTRAL OWL JACKPOT!', `+${pts.toLocaleString()} MYSTERY BONUS`, 'lavender', 3.6);
  }

  private triggerTvStaticSecret(): void {
    const pick = TV_SECRETS[Math.floor(Math.random() * TV_SECRETS.length)];
    this.state.tvSecretValue = pick.value;
    this.state.tvSecretLabel = pick.label;
    this.state.tvStaticTimer = 5.0;
    this.audio.play('tv_static', 0.68, 0.05);
  }

  private handleRampCombo(rampId: RampId): void {
    if (this.state.rampComboTimer > 0) {
      this.state.rampComboCount += 1;
    } else {
      this.state.rampComboCount = 1;
    }
    // 5-second fire-path ramp combo window!
    this.state.rampComboTimer = 5.0;
    this.state.lastComboRamp = rampId;
    this.state.nextComboRamps =
      this.state.mode === 'finale_multiball'
        ? ['sheriff', 'timberline', 'roadhouse']
        : rampId === 'sheriff'
          ? ['timberline', 'roadhouse']
          : rampId === 'timberline'
            ? ['sheriff', 'roadhouse']
            : ['sheriff', 'timberline'];

    const match = RAMP_COMBO_NAMES.find((c) => this.state.rampComboCount >= c.min);
    if (match) {
      this.state.rampComboName = match.name;
      const bonus = this.addScore(match.bonus, true);
      this.audio.play('jackpot_fanfare', 0.82, 0.03);
      this.scene3D.triggerShake(0.24, 0, 0);
      const px = rampId === 'timberline' ? 2.25 : -4.35;
      this.popupAt(px, 1.3, -3.5, `+${bonus.toLocaleString()} ${match.name}!`, 'gold');
      this.setDmd(
        `${match.name}! (${this.state.rampComboCount}X RAMP COMBO)`,
        `+${bonus.toLocaleString()} • FOLLOW THE FIRE PATH (5s)!`,
        3.8
      );
      this.showCallout(
        `${match.name}!`,
        `${this.state.rampComboCount}X RAMP COMBO • +${bonus.toLocaleString()}`,
        this.state.rampComboCount >= 3 ? 'lavender' : 'gold',
        3.2
      );
    }
  }

  /**
   * Increments total ramp hits across all 3 elevated ramps (Sheriff's Station, Cedar Ridge,
   * Velvet Stage), computes the escalating ramp bonus (+4,000 per ramp hit), and unlocks
   * special feature modes & bonuses at 5, 7, and 13 ramps.
   */
  private recordRampHitAndCheckMilestones(rampId: RampId): number {
    this.state.totalRampHits += 1;
    const count = this.state.totalRampHits;
    const escalation = (count - 1) * RAMP_ESCALATION_STEP;
    this.state.rampEscalationBonus = escalation;

    const px = rampId === 'timberline' ? 2.25 : rampId === 'roadhouse' ? -6.55 : -4.35;
    const pz = -3.4;

    if (count === 5 && !this.state.rampMilestonesReached.includes(5)) {
      this.state.rampMilestonesReached.push(5);
      this.featuresCompleted += 1;
      this.state.rampCascadeTimer = Math.max(this.state.rampCascadeTimer, 20.0);
      this.state.ballSaveTimer = Math.max(this.state.ballSaveTimer, 12.0);
      this.state.coffeeMultiplier = Math.min(5, this.state.coffeeMultiplier + 1);
      const bonus = this.addScore(50000, true);
      this.audio.play('jackpot_fanfare', 0.88, 0.02);
      this.scene3D.emitSparks(px, 1.0, pz, 22);
      this.scene3D.triggerShake(0.24, 0, 0);
      this.popupAt(px, 1.45, pz, `5-RAMP CASCADE! +${bonus.toLocaleString()}`, 'gold');
      this.setDmd(
        '5-RAMP CASCADE UNLOCKED!',
        `20s +1X SURGE • 12s BALL SAVE • +${bonus.toLocaleString()}`,
        4.4
      );
      this.showCallout(
        '5-RAMP CASCADE!',
        `20s SURGE + BALL SAVE + COFFEE ${this.state.coffeeMultiplier}X • +${bonus.toLocaleString()}`,
        'gold',
        4.2,
        3
      );
    } else if (count === 7 && !this.state.rampMilestonesReached.includes(7)) {
      this.state.rampMilestonesReached.push(7);
      this.featuresCompleted += 1;
      this.state.nightShiftActive = true;
      this.state.nightShiftTimer = Math.max(this.state.nightShiftTimer, 22.0);
      this.audio.setNightShiftTempo(true);
      this.state.pieDoubleTimer = Math.max(this.state.pieDoubleTimer, 12.0);
      this.state.lavenderWashTimer = Math.max(this.state.lavenderWashTimer, 2.6);
      this.awardSapphireClue(px, pz, '7-RAMP MYSTERY SURGE');
      if (this.state.mysteryLetters < 7) {
        this.state.mysteryLetters += 1;
        if (this.state.mysteryLetters >= 7) {
          this.state.mysteryPortalOpen = true;
        }
      }
      const bonus = this.addScore(75000, true);
      this.audio.play('jackpot_fanfare', 0.9, 0.02);
      this.audio.play('owl_hoot', 0.56, 0.04);
      this.scene3D.emitSparks(px, 1.1, pz, 26);
      this.scene3D.triggerShake(0.26, 0, 0);
      this.popupAt(px, 1.5, pz, `7-RAMP MYSTERY SURGE! +${bonus.toLocaleString()}`, 'cyan');
      this.setDmd(
        '7-RAMP MYSTERY SURGE!',
        `NIGHT SHIFT 2X + PIE 2X + SAPPHIRE CLUE • +${bonus.toLocaleString()}`,
        4.6
      );
      this.showCallout(
        '7-RAMP MYSTERY SURGE!',
        `NIGHT SHIFT 2X + SAPPHIRE CLUE • +${bonus.toLocaleString()}`,
        'cyan',
        4.4,
        3
      );
    } else if (count === 13 && !this.state.rampMilestonesReached.includes(13)) {
      this.state.rampMilestonesReached.push(13);
      this.featuresCompleted += 1;
      this.state.rampCascadeTimer = Math.max(this.state.rampCascadeTimer, 25.0);
      this.state.ballSaveTimer = Math.max(this.state.ballSaveTimer, 15.0);
      this.state.goldenPearlAvailable = true;
      this.pearlClaimedThisMultiball = false;
      this.state.spectralOwlActive = true;
      this.state.spectralOwlTimer = Math.max(this.state.spectralOwlTimer, 14.0);
      this.state.lavenderWashTimer = Math.max(this.state.lavenderWashTimer, 4.0);
      this.awardSapphireClue(px, pz, '13-RAMP CONVERGENCE');
      this.awardSapphireClue(PORTAL_POS.x, PORTAL_POS.z, '13-RAMP CONVERGENCE');
      if (this.physics.getActiveBallCount() < 3) {
        this.physics.spawnExtraBall(PORTAL_POS.x, PORTAL_POS.z - 0.55, (Math.random() - 0.5) * 6, 10.5);
        this.state.activeBalls = this.physics.getActiveBallCount();
      }
      const bonus = this.addScore(150000, true);
      this.audio.play('jackpot_fanfare', 0.96, 0.01);
      this.audio.playCinematicCallout('vo_big_jackpots', 0.94, 0.08);
      this.scene3D.emitSparks(PORTAL_POS.x, 1.0, PORTAL_POS.z, 34);
      this.scene3D.emitSparks(px, 1.1, pz, 24);
      this.scene3D.triggerShake(0.32, 0, 0);
      this.popupAt(px, 1.55, pz, `13-RAMP CONVERGENCE! +${bonus.toLocaleString()}`, 'lavender');
      this.setDmd(
        '13-RAMP LODGE CONVERGENCE!',
        `MULTIBALL + GOLDEN PEARL LIT + SPECTRAL OWL • +${bonus.toLocaleString()}`,
        5.0
      );
      this.showCallout(
        '13-RAMP LODGE CONVERGENCE!',
        `CONVERGENCE MULTIBALL + GOLDEN PEARL LIT • +${bonus.toLocaleString()}`,
        'lavender',
        4.8,
        3
      );
    }

    return escalation;
  }

  /**
   * Enforces the 10x consecutive hit cap on any single target or ramp.
   * On the 11th+ consecutive hit of the exact same target/ramp without hitting
   * a different target or ramp, blocks repeat scoring and shows a subtle "MAX 10x" cue.
   */
  private registerConsecutiveHit(
    hitId: string,
    x: number,
    z: number,
    isRamp = false
  ): { count: number; capped: boolean } {
    // During Echoes Multiball and Finale Multiball, every ramp shot must always score (never capped at MAX 10x)
    if (isRamp && (this.state.mode === 'echoes_multiball' || this.state.mode === 'finale_multiball')) {
      return { count: 1, capped: false };
    }
    if (this.state.lastHitId === hitId) {
      this.state.consecutiveHitCount += 1;
    } else {
      this.state.lastHitId = hitId;
      this.state.consecutiveHitCount = 1;
      if (!isRamp) {
        this.state.sameRampStreakId = null;
        this.state.sameRampStreakCount = 0;
        this.state.sameRampProgressiveBonus = 0;
      }
    }
    if (this.state.consecutiveHitCount > 10) {
      this.popupAt(x, 1.08, z, 'MAX 10x', 'crimson');
      this.setDmd('MAX 10x — SWITCH SHOTS', 'HIT ANOTHER TARGET OR RAMP TO SCORE AGAIN', 1.8);
      return { count: this.state.consecutiveHitCount, capped: true };
    }
    return { count: this.state.consecutiveHitCount, capped: false };
  }

  /**
   * 10x Same-Ramp Master Easter Egg Multiball ("ECHOES OF THE MILL").
   * Triggered when a player hits the exact same ramp 10 times in a row,
   * paying out the accumulated progressive multiplier bank, a unique clue-themed
   * bonus prize, lighting/audio burst, and 3 balls in play.
   */
  private triggerEchoesMultiball(rampId: RampId): void {
    const px = rampId === 'timberline' ? 2.25 : rampId === 'roadhouse' ? -6.55 : -4.35;
    const pz = -3.4;
    const prizeName =
      rampId === 'timberline'
        ? 'THE MILL LEDGER KEY'
        : rampId === 'roadhouse'
          ? 'THE VELVET BACKSTAGE PASS'
          : 'THE LOST DISPATCH TAPE';

    this.state.mode = 'echoes_multiball';
    this.state.modeTimer = 24.0;
    this.state.echoesMultiballCount += 1;
    this.state.lastHitId = '';
    this.state.consecutiveHitCount = 0;
    this.state.sameRampStreakId = null;
    this.state.sameRampStreakCount = 0;
    this.state.ballSaveTimer = Math.max(this.state.ballSaveTimer, 12.0);
    this.state.bookshelfOpenTimer = Math.max(this.state.bookshelfOpenTimer, 24.0);
    this.state.lavenderWashTimer = Math.max(this.state.lavenderWashTimer, 3.0);
    this.triggerCameraBulbFlash(0.22);
    this.pearlClaimedThisMultiball = false;
    this.state.goldenPearlAvailable = true;
    this.featuresCompleted += 1;

    this.audio.play('jackpot_fanfare', 0.96, 0.01);
    this.audio.play('electric_zap', 0.84, 0.03);
    this.audio.play('owl_hoot', 0.72, 0.04);
    this.audio.playCinematicCallout('vo_big_jackpots', 0.98, 0.12);
    this.scene3D.triggerShake(0.36, 0, 0);
    this.scene3D.emitSparks(px, 0.9, pz, 28);
    this.scene3D.emitSparks(PORTAL_POS.x, 0.65, PORTAL_POS.z, 22);

    // Launch any ball waiting in the shooter lane
    for (const b of this.physics.balls) {
      if (!b.pendingRemoval && b.inShooterLane) {
        b.vz = -43.5;
      }
    }

    // Spawn extra balls so 3 balls are active on the table
    const spawns = [
      { x: -3.2, z: -4.6, vx: 5.2, vz: 9.6 },
      { x: 2.2, z: -4.3, vx: -5.4, vz: 9.5 },
      { x: -1.1, z: -6.4, vx: (Math.random() - 0.5) * 5.0, vz: 10.4 },
    ];
    let sIdx = 0;
    while (this.physics.getActiveBallCount() < 3 && sIdx < spawns.length) {
      const sp = spawns[sIdx++];
      this.scene3D.emitSparks(sp.x, 0.5, sp.z, 16);
      this.physics.spawnExtraBall(
        sp.x + (Math.random() - 0.5) * 0.4,
        sp.z + (Math.random() - 0.5) * 0.4,
        sp.vx,
        sp.vz
      );
    }
    this.state.activeBalls = this.physics.getActiveBallCount();

    // Unique clue-themed bonus prize + progressive bank payout
    const progressivePrize = Math.max(165000, this.state.sameRampProgressiveBonus);
    this.state.sameRampProgressiveBonus = 0;
    const pts = this.addScore(progressivePrize, true);
    this.awardSapphireClue(px, pz, 'ECHOES OF THE MILL');
    this.awardSapphireClue(PORTAL_POS.x, PORTAL_POS.z, prizeName);
    this.awardMysteryLetter(px, pz, 'ECHOES OF THE MILL');

    this.popupAt(px, 1.5, pz, `10x ECHOES MULTIBALL! +${pts.toLocaleString()}`, 'lavender');
    this.setDmd(
      '10x RAMP MASTER — ECHOES OF THE MILL!',
      `${prizeName} • 3-BALL MULTIBALL (+${pts.toLocaleString()})`,
      5.0
    );
    this.showCallout(
      'ECHOES OF THE MILL!',
      `10x RAMP MASTER • ${prizeName} • +${pts.toLocaleString()}`,
      'lavender',
      4.6,
      3
    );
  }

  /**
   * Unified ramp completion handler used by physics collisions.
   * Enforces the 10x consecutive hit cap (bypassed during Echoes/Finale Multiball),
   * accumulates the progressive same-ramp multiplier bonus,
   * and triggers ECHOES OF THE MILL Multiball on the 10th consecutive hit of the same ramp.
   */
  private handleRampComplete(rampId: RampId): void {
    const px = rampId === 'timberline' ? 2.25 : rampId === 'roadhouse' ? -6.55 : -4.35;
    const pz = -3.4;
    const inEchoes = this.state.mode === 'echoes_multiball';
    const hitCheck = this.registerConsecutiveHit(`ramp:${rampId}`, px, pz, true);
    if (hitCheck.capped) {
      this.audio.play('recorder_click', 0.48, 0.04);
      return;
    }

    // Track same-ramp consecutive streak (1..10) & progressive multiplier bank (paused during Echoes Multiball)
    if (!inEchoes) {
      if (this.state.sameRampStreakId === rampId) {
        this.state.sameRampStreakCount = hitCheck.count;
      } else {
        this.state.sameRampStreakId = rampId;
        this.state.sameRampStreakCount = 1;
        this.state.sameRampProgressiveBonus = 0;
      }
    }
    const streakStep = inEchoes ? 0 : this.state.sameRampStreakCount;
    const progressiveStepBonus = streakStep * 3000;
    if (!inEchoes) {
      this.state.sameRampProgressiveBonus += progressiveStepBonus;
    }

    this.registerTownTarget(
      rampId === 'roadhouse' ? 'ramp_roadhouse' : rampId === 'timberline' ? 'ramp_timberline' : 'ramp_sheriff'
    );
    this.audio.play('diner_chime', 0.85, 0.04);
    this.damageItSpirit(px, pz);

    if (this.state.mode === 'finale_multiball') {
      const label =
        rampId === 'timberline'
          ? 'CEDAR RIDGE FIRE JACKPOT'
          : rampId === 'roadhouse'
            ? 'VELVET STAGE FIRE JACKPOT'
            : 'SHERIFF FIRE JACKPOT';
      this.awardFinaleJackpot(px, -3.5, label);
    }

    // During Echoes Multiball, all ramps are lit for an Echoes Ramp Jackpot on top of their base value!
    const echoesJackpotBonus = inEchoes ? 50000 : 0;

    // Rising ramp value + progressive same-ramp multiplier bonus + Echoes Jackpot when active
    const rampNum = this.state.totalRampHits + 1;
    const escalation = this.state.totalRampHits * RAMP_ESCALATION_STEP;
    const sameRampBonus = streakStep >= 2 ? progressiveStepBonus : 0;

    if (rampId === 'roadhouse') {
      this.state.stageLoops += 1;
      this.state.stagePerformerIndex = (this.state.stagePerformerIndex + 1) % 3;
      this.state.stageSingerTimer = 16.0;
      const pts = this.addScore(50000 + escalation + sameRampBonus + echoesJackpotBonus, true);
      const performerNames = ['VELVET SINGER', 'TALL MAN', 'NOIR CROONER'];
      const name = performerNames[this.state.stagePerformerIndex] ?? 'STAGE ACT';
      this.scene3D.emitSparks(-9.65, 2.75, -14.15, 16);
      this.scene3D.emitSparks(-5.80, 0.45, 5.75, 10);
      this.popupAt(
        -6.55,
        1.3,
        -2.55,
        inEchoes
          ? `ECHOES JACKPOT! +${pts.toLocaleString()}`
          : streakStep >= 2
            ? `+${pts.toLocaleString()} VELVET STAGE (${streakStep}/10)`
            : `+${pts.toLocaleString()} VELVET STAGE #${rampNum}`,
        inEchoes ? 'lavender' : 'crimson'
      );
      this.setDmd(
        inEchoes
          ? 'ECHOES VELVET JACKPOT!'
          : streakStep >= 2
            ? `VELVET STAGE STREAK ${streakStep}/10!`
            : `VELVET STAGE: ${name}!`,
        inEchoes
          ? `+${pts.toLocaleString()} • ALL RAMPS LIT FOR JACKPOTS!`
          : streakStep >= 2
            ? `+${pts.toLocaleString()} • PROGRESSIVE BANK ${this.state.sameRampProgressiveBonus.toLocaleString()}`
            : `RAMP #${rampNum} • +${pts.toLocaleString()}`,
        4.0
      );
      if (inEchoes) {
        this.audio.play('jackpot_fanfare', 0.78, 0.04);
      } else if (streakStep < 10) {
        this.showCallout(`VELVET STAGE: ${name}!`, `CURTAINS OPEN • +${pts.toLocaleString()}`, 'crimson', 3.6);
      }
      this.triggerStory('roadhouse', true);
    } else if (rampId === 'timberline') {
      this.state.timberlineLoops += 1;
      const isCombo = this.state.upperSkillShotTimer > 0;
      this.state.upperSkillShotTimer = 0;
      const pts = this.addScore((isCombo ? 42000 : 22000) + escalation + sameRampBonus + echoesJackpotBonus, true);
      this.popupAt(
        2.25,
        1.0,
        -3.0,
        inEchoes
          ? `ECHOES JACKPOT! +${pts.toLocaleString()}`
          : streakStep >= 2
            ? `+${pts.toLocaleString()} CEDAR RIDGE (${streakStep}/10)`
            : `+${pts.toLocaleString()} CEDAR RIDGE #${rampNum}`,
        inEchoes ? 'lavender' : 'gold'
      );
      this.awardMirrorSeal('ramp', 'CEDAR RIDGE RAMP');
      this.triggerStory('timberline', true);
      if (inEchoes) {
        this.audio.play('jackpot_fanfare', 0.78, 0.04);
      }
      this.setDmd(
        inEchoes
          ? 'ECHOES CEDAR RIDGE JACKPOT!'
          : streakStep >= 2
            ? `CEDAR RIDGE STREAK ${streakStep}/10!`
            : `CEDAR RIDGE RAMP #${rampNum}!`,
        inEchoes
          ? `+${pts.toLocaleString()} • ALL RAMPS LIT FOR JACKPOTS!`
          : streakStep >= 2
            ? `+${pts.toLocaleString()} • PROGRESSIVE BANK ${this.state.sameRampProgressiveBonus.toLocaleString()}`
            : `+${pts.toLocaleString()} • FIRE PATH LIT (5s)!`,
        2.8
      );
    } else {
      this.state.sheriffLoops += 1;
      this.state.upperSkillShotTimer = 5.0;
      const pts = this.addScore(18000 + escalation + sameRampBonus + echoesJackpotBonus, true);
      this.popupAt(
        -4.35,
        1.0,
        -3.6,
        inEchoes
          ? `ECHOES JACKPOT! +${pts.toLocaleString()}`
          : streakStep >= 2
            ? `+${pts.toLocaleString()} SHERIFF RAMP (${streakStep}/10)`
            : `+${pts.toLocaleString()} SHERIFF RAMP #${rampNum}`,
        inEchoes ? 'lavender' : 'gold'
      );
      this.awardMirrorSeal('ramp', 'WATERFALL RAMP');
      this.triggerStory('sheriff_ramp', true);
      if (inEchoes) {
        this.audio.play('jackpot_fanfare', 0.78, 0.04);
        this.setDmd('ECHOES SHERIFF JACKPOT!', `+${pts.toLocaleString()} • ALL RAMPS LIT FOR JACKPOTS!`, 2.8);
      } else if (streakStep < 10 && this.state.sheriffLoops % 3 === 0) {
        this.featuresCompleted++;
        this.triggerUltimateMysteryJackpot();
      } else {
        this.setDmd(
          streakStep >= 2 ? `SHERIFF RAMP STREAK ${streakStep}/10!` : `SHERIFF RAMP #${rampNum}!`,
          streakStep >= 2
            ? `+${pts.toLocaleString()} • PROGRESSIVE BANK ${this.state.sameRampProgressiveBonus.toLocaleString()}`
            : `+${pts.toLocaleString()} • FIRE PATH LIT (5s)!`,
          2.8
        );
      }
    }

    // Track consecutive ramp combos, escalating shot combo multiplier, 5/7/13 milestones, and Mystery Clock!
    this.registerShotCombo(rampId === 'timberline' ? 2.25 : -4.35, -3.5, 2);
    this.handleRampCombo(rampId);
    this.recordRampHitAndCheckMilestones(rampId);
    this.advanceClock(3);

    // 10th consecutive hit on the exact same ramp triggers ECHOES OF THE MILL Easter Egg Multiball!
    if (!inEchoes && streakStep === 10) {
      this.triggerEchoesMultiball(rampId);
    }
  }

  private triggerPieTime(): void {
    this.state.pieTimeTimer = 4.6;
    this.state.pieLanesLit = 3;
    this.plungerHeld = false;
    this.plungerHoldDuration = 0;
    this.state.plungerCharge = 0;
    this.audio.setPieTimeSolo(true);
    this.setDmd('PIE TIME!', 'CHERRY PIE SPOTLIGHT • DREAMY DINER INTERLUDE', 4.6);
    this.showCallout('PIE TIME!', 'PINECREST CHERRY PIE • DREAMY INTERLUDE', 'gold', 4.4, 3);
  }

  private finishPieTime(): void {
    this.state.pieTimeTimer = 0;
    this.audio.setPieTimeSolo(false);
    this.state.coffeeMultiplier = Math.min(5, this.state.coffeeMultiplier + 1);
    const pts = this.addScore(18000);
    this.physics.resetTownSignLanes();
    this.state.pieLanesLit = 0;
    this.audio.play('diner_chime', 0.72, 0.02);
    this.state.calloutTimer = 0;
    this.activeCalloutPriority = 0;
    this.setDmd('P-I-E SPELLED!', `+${pts.toLocaleString()} • MULTIPLIER ${this.state.coffeeMultiplier}X`, 2.8);
    this.showCallout('P-I-E SPELLED!', `MULTIPLIER ${this.state.coffeeMultiplier}X`, 'gold', 2.4, 2);
    this.triggerStory('pie_lanes', true);
  }

  private stepSimulation(dt: number): void {
    if (this.state.screen !== 'playing' || this.paused) return;

    // PIE TIME interlude: freeze scene & balls while dreamy music plays solo, keeping flippers active
    if (this.state.pieTimeTimer > 0) {
      this.state.pieTimeTimer = Math.max(0, this.state.pieTimeTimer - dt);
      this.pollGamepad();
      this.physics.stepFlippersOnly(dt);
      this.audio.setPieTimeSolo(true);
      this.audio.stepAmbientCues(dt);
      if (this.state.pieTimeTimer <= 0) {
        this.finishPieTime();
      }
      return;
    }

    this.gameClockSec += dt;
    this.pollGamepad();

    // Deferred "Gotta Light?" callout when a ball is waiting in the plunger lane
    if (this.gottaLightPendingTimer > 0) {
      this.gottaLightPendingTimer -= dt;
      if (this.gottaLightPendingTimer <= 0) {
        this.gottaLightPendingTimer = -1;
        if (this.physics.hasBallInShooter() && this.state.screen === 'playing') {
          this.audio.playCinematicCallout('vo_gotta_light', 0.94, 0.02);
        }
      }
    }

    // Plunger charging + hold duration tracking (tap < 0.22s = soft skill plunge)
    const idleShooterBall = this.physics.balls.find(
      (b) => !b.pendingRemoval && b.inShooterLane && b.z > 8.5 && Math.abs(b.vz) < 1.5
    );
    if (this.plungerHeld && this.physics.hasBallInShooter()) {
      this.plungerHoldDuration += dt;
      this.state.plungerCharge = Math.min(1, this.state.plungerCharge + dt * 1.15);
      this.state.shooterIdleTimer = 0;
      this.state.shooterAutoLaunchIn = 0;
    } else {
      if (this.state.plungerCharge > 0) {
        this.plungerHoldDuration = 0;
        this.state.plungerCharge = Math.max(0, this.state.plungerCharge - dt * 4);
      }
      // Auto-shoot any ball sitting idle in the launcher lane for more than 3.5 seconds
      if (idleShooterBall && !this.state.howToPlayOpen) {
        const autoShootDelay = 3.5;
        this.state.shooterIdleTimer += dt;
        this.state.shooterAutoLaunchIn = Math.max(0, autoShootDelay - this.state.shooterIdleTimer);
        if (this.state.shooterIdleTimer >= autoShootDelay) {
          this.autoLaunchIdleShooterBalls();
        }
      } else {
        this.state.shooterIdleTimer = 0;
        this.state.shooterAutoLaunchIn = 0;
      }
    }

    // Night Shift fast-streak timer (breaks if 6s pass without a scoring shot)
    if (this.state.nightShiftTimer > 0) {
      this.state.nightShiftTimer = Math.max(0, this.state.nightShiftTimer - dt);
      if (this.state.nightShiftTimer === 0) {
        this.state.nightShiftActive = false;
        this.state.nightShiftShots = 0;
        this.recentShotTimes.length = 0;
        this.audio.setNightShiftTempo(false);
      }
    }

    // Cooldowns & timers
    if (this.nudgeCooldown > 0) this.nudgeCooldown = Math.max(0, this.nudgeCooldown - dt);
    if (this.recorderCooldown > 0) this.recorderCooldown = Math.max(0, this.recorderCooldown - dt);
    if (this.state.skillShotTimer > 0) this.state.skillShotTimer = Math.max(0, this.state.skillShotTimer - dt);
    if (this.state.upperSkillShotTimer > 0) {
      this.state.upperSkillShotTimer = Math.max(0, this.state.upperSkillShotTimer - dt);
    }
    if (this.state.rampComboTimer > 0) {
      this.state.rampComboTimer = Math.max(0, this.state.rampComboTimer - dt);
      if (this.state.rampComboTimer === 0) {
        this.state.rampComboCount = 0;
        this.state.rampComboName = '';
        this.state.lastComboRamp = null;
        if (this.state.mode !== 'finale_multiball') {
          this.state.nextComboRamps = [];
        }
      }
    }
    if (this.state.shotComboTimer > 0) {
      this.state.shotComboTimer = Math.max(0, this.state.shotComboTimer - dt);
      if (this.state.shotComboTimer === 0) {
        this.state.shotComboCount = 0;
        this.state.shotComboMultiplier = 1;
      }
    }
    if (this.state.pieDoubleTimer > 0) this.state.pieDoubleTimer = Math.max(0, this.state.pieDoubleTimer - dt);
    if (this.state.rampCascadeTimer > 0) {
      this.state.rampCascadeTimer = Math.max(0, this.state.rampCascadeTimer - dt);
    }
    if (this.state.mealsOnWheelsTimer > 0) {
      this.state.mealsOnWheelsTimer = Math.max(0, this.state.mealsOnWheelsTimer - dt);
    }
    if (this.state.ballSaveTimer > 0) {
      this.state.ballSaveTimer = Math.max(0, this.state.ballSaveTimer - dt);
    }
    if (this.state.bookshelfOpenTimer > 0) {
      this.state.bookshelfOpenTimer = Math.max(0, this.state.bookshelfOpenTimer - dt);
    }
    if (this.state.slotSpinTimer > 0) {
      this.state.slotSpinTimer = Math.max(0, this.state.slotSpinTimer - dt);
      if (this.state.slotSpinTimer === 0 && this.state.slotSevens >= 3) {
        this.state.slotSevens = 0;
      }
    }
    if (this.state.dreamyModeTimer > 0) {
      this.state.dreamyModeTimer = Math.max(0, this.state.dreamyModeTimer - dt);
    }
    if (this.state.noirStrobeTimer > 0) {
      this.state.noirStrobeTimer = Math.max(0, this.state.noirStrobeTimer - dt);
    }
    if (this.state.allPhonesRingTimer > 0) {
      this.state.allPhonesRingTimer = Math.max(0, this.state.allPhonesRingTimer - dt);
    }
    if (this.state.singlePhoneRingTimer > 0) {
      this.state.singlePhoneRingTimer = Math.max(0, this.state.singlePhoneRingTimer - dt);
    }
    if (this.phoneEventCooldown > 0) {
      this.phoneEventCooldown = Math.max(0, this.phoneEventCooldown - dt);
    }
    if (
      !this.state.mirrorPortalUnlocked &&
      this.canOpenPortal() &&
      (this.state.mysteryPortalOpen || this.state.mirrorSeals > this.state.mirrorLocks)
    ) {
      this.state.mirrorPortalUnlocked = true;
    }
    if (!this.physics.hasBallInShooter() && !this.state.howToPlayOpen && this.state.noirStrobeTimer <= 0) {
      this.clockTickTimer -= dt;
      if (this.clockTickTimer <= 0) {
        this.clockTickTimer = 4.5;
        this.advanceClock(1);
      }
    }
    if (this.state.stageSingerTimer > 0) {
      this.state.stageSingerTimer = Math.max(0, this.state.stageSingerTimer - dt);
    } else if (!this.physics.hasBallInShooter() && !this.state.howToPlayOpen) {
      this.stageSingerCooldown -= dt;
      if (this.stageSingerCooldown <= 0) {
        this.stageSingerCooldown = 46 + Math.random() * 14;
        this.state.stageSingerTimer = 12.0;
      }
    }

    // Occasional temporary drain saves (harder cadence; posts & saves leave outlanes genuinely open!)
    if (!this.physics.hasBallInShooter() && !this.state.howToPlayOpen) {
      this.ceilingFanCycleTimer -= dt;
      if (this.ceilingFanCycleTimer <= 0) {
        this.state.ceilingFanSaveActive = !this.state.ceilingFanSaveActive;
        this.ceilingFanCycleTimer = this.state.ceilingFanSaveActive ? 4.5 : 20.0;
      }
      // Center Drain Guardian Angel appears rarely so center drains remain genuinely risky (ON 3.5s / OFF 30s)
      this.angelCycleTimer -= dt;
      if (this.angelCycleTimer <= 0) {
        this.state.angelSaveActive = !this.state.angelSaveActive;
        this.angelCycleTimer = this.state.angelSaveActive ? 3.5 : 30.0;
      }
      // Temporary Outlane Save Posts: pop up occasionally (only if unused on this ball; never in Tournament!)
      if (this.state.difficulty !== 'tournament') {
        this.outlanePostCycleTimer -= dt;
        if (this.outlanePostCycleTimer <= 0) {
          const anyCurrentlyUp = this.physics.outlanePostsActive[0] || this.physics.outlanePostsActive[1];
          if (anyCurrentlyUp) {
            this.physics.outlanePostsActive = [false, false];
            this.state.outlanePostsActive = [false, false];
            this.outlanePostCycleTimer = this.state.difficulty === 'casual' ? 14.0 : 20.0;
          } else {
            const leftAvail = !this.state.outlanePostsUsedThisBall[0];
            const rightAvail = !this.state.outlanePostsUsedThisBall[1];
            this.physics.outlanePostsActive = [leftAvail, rightAvail];
            this.state.outlanePostsActive = [leftAvail, rightAvail];
            this.outlanePostCycleTimer = leftAvail || rightAvail ? (this.state.difficulty === 'casual' ? 7.0 : 5.5) : 20.0;
          }
        }
      } else {
        this.physics.outlanePostsActive = [false, false];
        this.state.outlanePostsActive = [false, false];
      }
    }
    const ballInStudyNow = this.physics.balls.some((b) => !b.pendingRemoval && !b.inShooterLane && b.x < -7.45 && b.z < -6.8);
    this.audio.stepAmbientCues(dt);
    // Elevated Roadhouse stage music + ambient droney synth
    this.audio.setStageMusic(this.state.stageSingerTimer > 0);
    // Diner jukebox dreamy music + ambient droney synth
    this.audio.setDreamyMusic(this.state.dreamyModeTimer > 0);
    // Eerie atmospheric drone swells during Lodge Escape or Dark Mist
    this.audio.setAtmosphereTension(this.state.mode === 'lodge_escape' || this.state.itSpiritActive);
    // Tense pulsing synth-and-static track during static/electrical modes (Noir strobe, TV static, portal/Lodge static, dark mist)
    this.audio.setStaticElectricalMusic(
      this.state.noirStrobeTimer > 0 ||
        this.state.tvStaticTimer > 0 ||
        this.state.mode === 'mirror_multiball' ||
        this.state.mode === 'lodge_escape' ||
        this.state.lodgeCurtainTimer > 0 ||
        this.state.itSpiritActive
    );
    // Atmospheric forest wind & owl hoots swell during Owl Swarm mode or when Timber Study is active
    this.audio.setForestAtmosphere(
      this.state.mode === 'owl_swarm' || this.state.bookshelfOpenTimer > 0 || ballInStudyNow
    );

    // Trigger unique voiced cabin informant clues + forest wind & owl hoots when a ball enters the back-left Timber Study Cabin!
    if (ballInStudyNow && !this.ballWasInTimberStudy) {
      this.audio.playForestWindGustAndOwls(false);
      this.triggerStory('timber_study_enter', true);
    }
    this.ballWasInTimberStudy = ballInStudyNow;
    if (this.state.goldenPearlSpaceTimer > 0) {
      this.state.goldenPearlSpaceTimer = Math.max(0, this.state.goldenPearlSpaceTimer - dt);
    }
    if (this.state.jukeboxDanceTimer > 0) this.state.jukeboxDanceTimer = Math.max(0, this.state.jukeboxDanceTimer - dt);
    if (this.state.recorderTimer > 0) this.state.recorderTimer = Math.max(0, this.state.recorderTimer - dt);
    if (this.state.calloutTimer > 0) {
      this.state.calloutTimer = Math.max(0, this.state.calloutTimer - dt);
      if (this.state.calloutTimer === 0) {
        this.activeCalloutPriority = 0;
        const next = this.calloutQueue.shift();
        if (next) {
          this.state.calloutTitle = next.title;
          this.state.calloutSubtitle = next.subtitle;
          this.state.calloutAccent = next.accent;
          this.state.calloutTimer = next.duration;
          this.activeCalloutPriority = next.priority;
        }
      }
    }
    this.updateNextGoal();
    if (this.state.lavenderWashTimer > 0) this.state.lavenderWashTimer = Math.max(0, this.state.lavenderWashTimer - dt);
    if (this.state.lodgeCurtainTimer > 0) this.state.lodgeCurtainTimer = Math.max(0, this.state.lodgeCurtainTimer - dt);
    if (this.state.playIntroTimer > 0) {
      const prevIntro = this.state.playIntroTimer;
      this.state.playIntroTimer = Math.max(0, this.state.playIntroTimer - dt);
      if (prevIntro > 0.34 && this.state.playIntroTimer <= 0.34) {
        this.audio.play('diner_chime', 0.45, 0.02);
      }
    }
    if (this.state.strobeFlashTimer > 0) this.state.strobeFlashTimer = Math.max(0, this.state.strobeFlashTimer - dt);
    if (this.state.lightningBoltTimer > 0) {
      this.state.lightningBoltTimer = Math.max(0, this.state.lightningBoltTimer - dt);
    }
    if (this.state.tvStaticTimer > 0) this.state.tvStaticTimer = Math.max(0, this.state.tvStaticTimer - dt);

    if (this.state.lodgeComboTimer > 0) {
      this.state.lodgeComboTimer = Math.max(0, this.state.lodgeComboTimer - dt);
      if (this.state.lodgeComboTimer === 0) this.state.lodgeComboHits = 0;
    }

    if (this.state.itSpiritActive) {
      this.state.itSpiritTimer = Math.max(0, this.state.itSpiritTimer - dt);
      if (this.state.itSpiritTimer === 0) {
        this.state.itSpiritActive = false;
        this.itSpiritCooldown = 36.0;
        this.setDmd('LODGER PINBALL', '', 1.5);
      }
    } else if (!this.physics.hasBallInShooter() && !this.state.howToPlayOpen && this.state.goldenPearlSpaceTimer <= 0) {
      this.itSpiritCooldown -= dt;
      if (this.itSpiritCooldown <= 0) {
        this.itSpiritCooldown = 44.0;
        this.triggerItSpirit();
      }
    }

    if (this.state.modeTimer > 0) {
      this.state.modeTimer = Math.max(0, this.state.modeTimer - dt);
      if (this.state.modeTimer === 0) {
        if (this.state.mode === 'finale_multiball' && this.state.rampComboTimer <= 0) {
          this.state.nextComboRamps = [];
        }
        this.state.mode = 'normal';
        this.state.spectralOwlActive = false;
        this.setDmd('LODGER PINBALL', '', 1.5);
      }
    }

    if (this.state.spectralOwlTimer > 0) {
      this.state.spectralOwlTimer = Math.max(0, this.state.spectralOwlTimer - dt);
      if (this.state.spectralOwlTimer === 0) this.state.spectralOwlActive = false;
    }

    // Pop-Up Lodge Furniture: appears in the lodge room after the first ball is locked in the portal (or during Lodge/Multiball modes)!
    const furnitureActive =
      this.state.mirrorLocks >= 1 ||
      this.state.mode === 'lodge_escape' ||
      this.state.mode === 'mirror_multiball' ||
      this.state.mode === 'echoes_multiball' ||
      this.state.mode === 'golden_pearl' ||
      this.state.mode === 'finale_multiball';
    this.state.lodgeFurnitureActive = furnitureActive;
    if (furnitureActive && !this.prevLodgeFurnitureActive) {
      this.physics.resetLodgeFurniture();
      this.state.lodgeFurnitureHits = 0;
    }
    this.prevLodgeFurnitureActive = furnitureActive;

    // Pop-Up Red Curtain Targets: rise at staggered intervals when the Red Lodge is opened, hide cleanly when closed!
    const redLodgeOpen = this.isRedLodgeOpen();
    if (redLodgeOpen) {
      if (!this.prevRedLodgeOpen) {
        const popped = this.physics.popUpNextLodgeCurtain(1);
        for (const pt of popped) {
          this.scene3D.emitSparks(pt.x, 0.35, pt.z, 6);
        }
        this.lodgePopupTimer = 2.6 + Math.random() * 1.8;
      } else {
        this.lodgePopupTimer -= dt;
        if (this.lodgePopupTimer <= 0) {
          const popped = this.physics.popUpNextLodgeCurtain(1);
          for (const pt of popped) {
            this.scene3D.emitSparks(pt.x, 0.35, pt.z, 7);
            this.audio.play('drop_target', 0.34, 0.08);
          }
          this.lodgePopupTimer = 2.8 + Math.random() * 2.2;
        }
      }
    } else if (this.prevRedLodgeOpen) {
      this.physics.hidePopupLodgeCurtains();
      this.lodgePopupTimer = 0;
    }
    this.prevRedLodgeOpen = redLodgeOpen;

    // Golden Pearl availability tracks active multiball
    const activeCount = this.physics.getActiveBallCount();
    const isMultiball =
      activeCount >= 2 ||
      this.state.mode === 'owl_swarm' ||
      this.state.mode === 'mirror_multiball' ||
      this.state.mode === 'echoes_multiball' ||
      this.state.mode === 'finale_multiball';
    if (!isMultiball) {
      this.pearlClaimedThisMultiball = false;
      this.state.goldenPearlAvailable = false;
    } else if (!this.pearlClaimedThisMultiball) {
      this.state.goldenPearlAvailable = true;
    }

    // Periodic Retro TV Static secret interruptions
    if (!this.physics.hasBallInShooter() && this.state.tvStaticTimer <= 0) {
      this.tvCooldown -= dt;
      if (this.tvCooldown <= 0) {
        this.tvCooldown = 20 + Math.random() * 9;
        this.triggerTvStaticSecret();
      }
    }

    // Step 600Hz pinball physics
    this.physics.step(
      dt,
      {
        onBumperHit: (bmp: Bumper, ball: BallEntity) => {
          this.scene3D.emitSparks(bmp.x, 0.5, bmp.z, bmp.zone === 'electric' ? 12 : 7);
          const hitCheck = this.registerConsecutiveHit(`bumper:${bmp.id}`, bmp.x, bmp.z);
          if (hitCheck.capped) {
            this.audio.play('bumper_hit', 0.35, 0.08);
            void ball;
            return;
          }
          this.registerTownTarget(bmp.id);
          this.advanceClock(1);
          if (bmp.zone === 'electric') {
            this.audio.play('electric_zap', 0.55, 0.08);
            this.audio.pulseStaticElectricalMusic(3.8);
            this.scene3D.triggerShake(0.1);
            this.setDmd(bmp.label, 'SHOOT BETWEEN TRANSFORMERS FOR SHERIFF RAMP', 1.8);
            this.triggerStory('sheriff_ramp', true);
          } else {
            this.audio.play('bumper_hit', 0.60, 0.08);
          }
          const pts = this.addScore(bmp.points, true);
          this.popupAt(
            bmp.x,
            0.85,
            bmp.z,
            bmp.zone === 'diner_side'
              ? `+${pts.toLocaleString()} DINER ROOM`
              : bmp.zone === 'forest_side'
                ? `+${pts.toLocaleString()} FOREST ALCOVE`
                : this.state.mealsOnWheelsTimer > 0
                  ? `+${pts.toLocaleString()} BONUS!`
                  : `+${pts.toLocaleString()}`,
            bmp.zone === 'diner_side'
              ? 'emerald'
              : bmp.zone === 'forest_side'
                ? 'cyan'
                : this.state.mealsOnWheelsTimer > 0
                  ? 'emerald'
                  : 'gold'
          );
          // Timber Study Telephone Bumper triggers single-phone or All-Phones Ringing events!
          if (bmp.id === 'forest_side_b1') {
            this.triggerTelephoneEvent(bmp.x, bmp.z, 'TIMBER STUDY');
          }
          this.damageItSpirit(bmp.x, bmp.z);

          // Bumpers accumulate clues toward spelling M-Y-S-T-E-R-Y (skill-tuned: 6 hits per letter)
          if (!this.state.mysteryPortalOpen && this.state.mode !== 'mirror_multiball') {
            this.state.bumperClueHits += 1;
            if (this.state.bumperClueHits >= 6) {
              this.state.bumperClueHits = 0;
              this.awardMysteryLetter(bmp.x, bmp.z, 'UPPER BUMPERS');
            }
          }
          void ball;
        },

        onSlingshotHit: (ball: BallEntity) => {
          this.audio.play('slingshot', 0.58, 0.06);
          this.scene3D.emitSparks(ball.x, 0.35, ball.z, 5);
          const hitCheck = this.registerConsecutiveHit('slingshot', ball.x, ball.z);
          if (hitCheck.capped) return;
          const pts = this.addScore(750);
          this.popupAt(ball.x, 0.7, ball.z, `+${pts.toLocaleString()}`, 'gold');
        },

        onDropTargetHit: (target: DropTarget, ball: BallEntity) => {
          this.audio.play('drop_target', 0.62, 0.06);
          this.scene3D.emitSparks(target.x, 0.45, target.z, 8);
          const hitCheck = this.registerConsecutiveHit(`drop:${target.id}`, target.x, target.z);
          if (hitCheck.capped) {
            void ball;
            return;
          }
          this.registerTownTarget(target.id);
          this.damageItSpirit(target.x, target.z);
          void ball;

          if (target.zone === 'lodge') {
            target.down = true;
            this.scene3D.triggerLodgeDropTargetPulse(target.x, target.z);
            const pts = this.addScore(target.popupOnly ? 5000 : 3500, true);
            this.popupAt(
              target.x,
              0.85,
              target.z,
              target.popupOnly ? `CURTAIN POP! +${pts.toLocaleString()}` : `+${pts.toLocaleString()}`,
              'crimson'
            );

            // Entering/hitting the Lodge during multiball can also retrieve the Golden Pearl!
            if (this.state.goldenPearlAvailable) {
              this.triggerGoldenPearlJackpot();
              return;
            }

            if (this.state.mode === 'lodge_escape') {
              const remaining = this.physics.dropTargets.filter((t) => t.zone === 'lodge' && !t.down).length;
              if (remaining === 0) {
                const bonus = this.addScore(75000);
                this.state.lavenderWashTimer = 1.8;
                this.audio.play('jackpot_fanfare', 0.8);
                this.setDmd(`LODGE ESCAPED! +${bonus.toLocaleString()}`, 'ALL VELVET CURTAINS CLEARED', 3.0);
                this.showCallout('LODGE ESCAPED!', `+${bonus.toLocaleString()} CURTAINS CLEARED`, 'crimson', 2.8);
                this.physics.resetDropTargets('lodge');
              }
            } else {
              this.state.lodgeComboHits += 1;
              this.state.lodgeComboTimer = 4.2;
              const allLodgeDown = this.physics.dropTargets.filter((t) => t.zone === 'lodge' && !t.down).length === 0;
              if (this.state.lodgeComboHits >= this.state.lodgeHitsRequired || allLodgeDown) {
                this.triggerLodgeEscape();
                this.triggerStory('lodge_escape', true);
              } else {
                this.setDmd(
                  `VELVET CURTAIN ${this.state.lodgeComboHits}/4`,
                  'HIT 4 CURTAINS FAST FOR LODGE ESCAPE!',
                  2.0
                );
              }
            }
          } else if (target.zone === 'diner') {
            target.down = true;
            const pts = this.addScore(4000, true);
            this.popupAt(target.x, 0.85, target.z, `+${pts.toLocaleString()} ${target.label}`, 'gold');
            const litCount = this.physics.dropTargets.filter((t) => t.zone === 'diner' && t.down).length;
            this.state.dinerTargetsLit = litCount;
            if (litCount >= 3) {
              this.state.pieDoubleTimer = 18.0;
              this.state.dinerTargetsLit = 0;
              this.featuresCompleted++;
              this.audio.play('diner_chime', 0.72, 0.02);
              this.setDmd('PINECREST PIE 2X LIT!', 'DOUBLE SCORING ACTIVE FOR 18s', 3.2);
              this.showCallout('PINECREST PIE 2X!', 'DOUBLE SCORING ACTIVE FOR 18s', 'gold', 2.8);
              this.triggerStory('diner', true);
              this.physics.resetDropTargets('diner');
            } else {
              this.audio.play('diner_chime', 0.45, 0.08);
              this.setDmd(`PINECREST ORDER ${litCount}/3`, `SERVED ${target.label} • COMPLETE FOR PIE 2X`, 2.0);
            }
          } else if (target.zone === 'tree') {
            // Owl Perch targets always disappear (drop down) when hit!
            target.down = true;
            const remainingOwls = this.physics.dropTargets.filter((t) => t.zone === 'tree' && !t.down).length;
            if (this.state.mode === 'owl_swarm') {
              this.triggerCameraBulbFlash(0.12);
              this.audio.play('owl_hoot', 0.65, 0.08);
              const pts = this.addScore(12000, true);
              this.popupAt(target.x, 0.9, target.z, `+${pts.toLocaleString()} OWL SWARM`, 'lavender');
              if (this.physics.getActiveBallCount() < 4) {
                this.physics.spawnExtraBall(target.x, target.z + 1.0, (Math.random() - 0.5) * 10, 10.0);
                this.setDmd('OWL SWARM EXTRA BALL!', 'FLASH IN THE MISTY PINES!', 2.2);
              }
              if (remainingOwls === 0) {
                this.physics.resetDropTargets('tree');
              }
            } else if (this.state.owlLockLit && ball.launchGraceTimer <= 0) {
              // Lock is lit after clearing all 3 Owl Perch targets (never auto-lock on initial plunge!)
              this.lockForestBall(ball, target);
              if (remainingOwls === 0) {
                this.physics.resetDropTargets('tree');
              }
            } else {
              const pts = this.addScore(4500, true);
              const cleared = 3 - remainingOwls;
              this.popupAt(target.x, 0.9, target.z, `+${pts.toLocaleString()} OWL (${cleared}/3)`, 'emerald');
              if (cleared >= 3) {
                this.state.owlLockLit = true;
                this.physics.resetDropTargets('tree');
                this.audio.play('owl_hoot', 0.6, 0.05);
                this.setDmd(
                  `OWL LOCK ${this.state.treeLocks + 1} LIT!`,
                  'HIT ANY OWL PERCH TARGET TO LOCK BALL!',
                  3.2
                );
                this.showCallout('OWL LOCK LIT!', `SHOOT ANY OWL TARGET TO LOCK BALL (${this.state.treeLocks}/3)`, 'emerald', 2.8);
              } else {
                this.setDmd(`OWL PERCH ${cleared}/3`, 'CLEAR ALL 3 OWL TARGETS TO LIGHT BALL LOCK', 2.2);
              }
            }
          }
        },

        onStandupTargetHit: (target: StandupTarget, ball: BallEntity) => {
          this.audio.play('drop_target', 0.58, 0.07);
          this.scene3D.emitSparks(target.x, 0.45, target.z, 8);
          const hitCheck = this.registerConsecutiveHit(`standup:${target.id}`, target.x, target.z);
          if (hitCheck.capped) {
            void ball;
            return;
          }
          this.registerTownTarget(target.id);
          this.damageItSpirit(target.x, target.z);
          void ball;

          if (target.zone === 'bookshelf_switch') {
            const pts = this.addScore(target.points, true);
            this.popupAt(target.x, 0.95, target.z, `+${pts.toLocaleString()} BOOKSHELF!`, 'gold');
            this.openTimberStudyBookshelf('BOOKSHELF SWITCH');
            return;
          }

          if (target.zone === 'timber_study') {
            this.handleTimberStudyClue(target.label, target.x, target.z);
            return;
          }

          if (target.zone === 'slot_secret') {
            this.handleSlotSecretClue(target.label, target.x, target.z);
            return;
          }

          if (target.zone === 'meals_edge') {
            this.triggerMealsOnWheels();
            return;
          }

          if (target.zone === 'slot_machine') {
            this.handleSlotMachineHit(target.x, target.z);
            return;
          }

          if (target.zone === 'gotta_light') {
            if (this.state.gottaLightUsedThisBall) {
              return;
            }
            this.state.gottaLightUsedThisBall = true;
            target.down = true;
            this.registerShotCombo(target.x, target.z, 1);
            this.advanceClock(2);
            this.audio.play('electric_zap', 0.55, 0.06);
            this.audio.play('diner_chime', 0.65, 0.04);
            this.audio.playCinematicCallout('vo_gotta_light', 0.96, 0.04);
            this.scene3D.triggerGottaLightHit();
            this.scene3D.emitSparks(target.x, 0.65, target.z, 18);
            this.scene3D.triggerShake(0.16, 0, 0);
            const pts = this.addScore(target.points, true);
            this.popupAt(target.x, 1.05, target.z, `+${pts.toLocaleString()} GOTTA LIGHT?`, 'gold');
            this.setDmd('GOTTA LIGHT?', `+${pts.toLocaleString()} • FLAME IGNITED! (1X/BALL)`, 2.8);
            this.showCallout('GOTTA LIGHT?', `+${pts.toLocaleString()} • 1X PER BALL CLAIMED`, 'gold', 2.4);
            return;
          }

          if (target.zone === 'football') {
            if (this.state.skillShotTimer > 0) {
              this.state.skillShotTimer = 0;
              const sPts = this.addScore(28000, true);
              this.popupAt(target.x, 1.15, target.z, `+${sPts.toLocaleString()} SKILL SHOT!`, 'gold');
              this.setDmd('FOOTBALL SKILL SHOT!', `+${sPts.toLocaleString()}`, 2.8);
            }
            this.handleFootballChallenge(target.x, target.z);
            return;
          }

          if (target.zone === 'border') {
            if (this.state.skillShotTimer > 0) {
              this.state.skillShotTimer = 0;
              const sPts = this.addScore(30000, true);
              this.popupAt(target.x, 1.15, target.z, `+${sPts.toLocaleString()} SKILL SHOT!`, 'cyan');
              this.setDmd('BORDER SKILL SHOT!', `+${sPts.toLocaleString()}`, 2.8);
            }
            this.handleBorderChallenge(target.x, target.z);
            return;
          }

          if (target.zone === 'diner_secret') {
            this.handleSidePlayfieldClue(target.label, target.x, target.z, true);
            return;
          }

          if (target.zone === 'diner_lounge') {
            this.audio.play('diner_chime', 0.72, 0.04);
            this.scene3D.emitSparks(target.x, 0.6, target.z, 14);
            const pts = this.addScore(target.points, true);
            this.popupAt(target.x, 0.95, target.z, `+${pts.toLocaleString()} COUNTER!`, 'emerald');
            this.setDmd('PINECREST COUNTER', `+${pts.toLocaleString()}`, 2.4);
            if (Math.random() < 0.32) {
              this.triggerTelephoneEvent(target.x, target.z, 'PINECREST DINER');
            } else {
              this.triggerStory('diner', true);
            }
            return;
          }

          if (target.zone === 'phone_target') {
            this.triggerTelephoneEvent(target.x - 0.2, target.z, 'PINECREST DINER');
            return;
          }

          if (target.zone === 'diner_wall') {
            this.audio.play('diner_chime', 0.68, 0.05);
            this.scene3D.emitSparks(target.x - 0.2, 0.62, target.z, 12);
            const pts = this.addScore(target.points, true);
            const wallTargets = this.physics.standupTargets.filter((t) => t.zone === 'diner_wall');
            const litCount = wallTargets.filter((t) => t.lit).length;
            if (wallTargets.length > 0 && litCount >= wallTargets.length) {
              const bonus = this.addScore(25000, true);
              this.audio.play('jackpot_fanfare', 0.62, 0.04);
              this.showCallout(
                'PINECREST FULL ORDER!',
                `ALL DINER WALL ITEMS HIT • +${bonus.toLocaleString()}`,
                'gold',
                3.0,
                2
              );
              this.popupAt(target.x - 0.3, 1.15, target.z, `+${bonus.toLocaleString()} FULL ORDER!`, 'gold');
              this.setDmd('PINECREST FULL ORDER!', `+${bonus.toLocaleString()} DINER BONUS`, 2.8);
              this.physics.resetStandupTargets('diner_wall');
            } else {
              this.popupAt(target.x - 0.25, 0.95, target.z, `+${pts.toLocaleString()} ${target.label}!`, 'emerald');
              this.setDmd(`PINECREST ${target.label}`, `${litCount}/${wallTargets.length} WALL ITEMS • +${pts.toLocaleString()}`, 2.2);
            }
            this.triggerStory('diner', true);
            return;
          }

          if (target.zone === 'forest_alcove') {
            this.handleSidePlayfieldClue(target.label, target.x, target.z, false);
            return;
          }

          if (target.zone === 'cedar_log' || target.zone === 'diary' || target.zone === 'donut') {
            this.handleSpecialPropHit(target.zone, target.label, target.x, target.z);
            return;
          }

          if (target.zone === 'percolator') {
            const isSkill = this.state.skillShotTimer > 0;
            if (isSkill) this.state.skillShotTimer = 0;
            this.state.coffeeMultiplier = Math.min(5, this.state.coffeeMultiplier + 1);
            const pts = this.addScore(isSkill ? 25000 : target.points, true);
            this.audio.play('diner_chime', 0.58, 0.04);
            this.popupAt(
              target.x,
              0.95,
              target.z,
              isSkill ? `+${pts.toLocaleString()} BREW SKILL!` : `+${pts.toLocaleString()} ${this.state.coffeeMultiplier}X`,
              'gold'
            );
            this.setDmd(
              isSkill ? 'BREW SKILL SHOT!' : `PERCOLATOR ${this.state.coffeeMultiplier}X`,
              `+${pts.toLocaleString()}`,
              2.6
            );
            this.triggerStory('coffee_cup', true);
            return;
          }

          if (target.zone === 'white_horse') {
            const isSkill = this.state.skillShotTimer > 0;
            if (isSkill) this.state.skillShotTimer = 0;
            this.state.lavenderWashTimer = 1.4;
            const pts = this.addScore(isSkill ? 35000 : target.points, true);
            this.audio.play('owl_hoot', 0.55, 0.04);
            this.popupAt(
              target.x,
              1.0,
              target.z,
              isSkill ? `+${pts.toLocaleString()} HORSE SKILL!` : `+${pts.toLocaleString()} HORSE`,
              'lavender'
            );
            this.setDmd(isSkill ? 'WHITE HORSE SKILL SHOT!' : 'WHITE HORSE', `+${pts.toLocaleString()}`, 2.8);
            this.triggerStory('white_horse', true);
            return;
          }

          if (target.zone === 'welcome_sign') {
            const isSkill = this.state.skillShotTimer > 0;
            if (isSkill) this.state.skillShotTimer = 0;
            const pts = this.addScore(isSkill ? 25000 : target.points, true);
            this.popupAt(
              target.x,
              0.95,
              target.z,
              isSkill ? `+${pts.toLocaleString()} SIGN SKILL!` : `+${pts.toLocaleString()} CEDAR RIDGE`,
              'emerald'
            );
            this.setDmd(isSkill ? 'TOWN SIGN SKILL SHOT!' : 'CEDAR RIDGE SIGN', `+${pts.toLocaleString()}`, 2.6);
            this.triggerStory('overlook', true);
            return;
          }

          if (target.zone === 'railcar') {
            this.state.railcarCluesFound += 1;
            this.scene3D.triggerRailcarHit();
            this.scene3D.emitSparks(RAILCAR_TARGET_POS.x, 0.7, RAILCAR_TARGET_POS.z, 14);
            this.audio.play('diner_chime', 0.62, 0.03);
            const pts = this.addScore(12000, true);
            this.popupAt(target.x, 1.0, target.z, `+${pts.toLocaleString()} RAILCAR!`, 'cyan');
            this.setDmd(`RAILCAR CLUE #${this.state.railcarCluesFound}`, `+${pts.toLocaleString()}`, 2.6);
            this.awardMysteryLetter(target.x, target.z, 'RAILCAR');
            this.triggerStory('railcar', true);
            return;
          }

          if (target.zone === 'letter') {
            const pts = this.addScore(target.points, true);
            this.popupAt(target.x, 0.9, target.z, `+${pts.toLocaleString()} LETTER`, 'cyan');
            this.setDmd('TORN LETTER', `+${pts.toLocaleString()}`, 2.2);
            this.triggerStory('letter', true);
            return;
          }

          if (target.zone === 'roadhouse_booth') {
            this.triggerSweepingBonus();
            return;
          }

          if (target.zone === 'tracker' || target.zone === 'whisperer') {
            this.handleExtraBallTargetHit(target.label, target.x, target.z);
            return;
          }

          if (target.zone === 'jukebox') {
            this.registerShotCombo(target.x, target.z, 1);
            this.triggerDreamyMode();
            return;
          }

          if (target.zone === 'bonus_bell') {
            this.registerShotCombo(target.x, target.z, 2);
            this.audio.play('diner_chime', 0.85, 0.02);
            this.scene3D.emitSparks(BONUS_BELL_POS.x, 0.65, BONUS_BELL_POS.z, 16);
            const pts = this.addScore(target.points, true);
            this.popupAt(target.x, 1.0, target.z, `+${pts.toLocaleString()} COMBO!`, 'lavender');
            this.setDmd(`COMBO ${this.state.shotComboMultiplier}X`, `+${pts.toLocaleString()}`, 2.2);
            return;
          }

          this.registerShotCombo(target.x, target.z, 1);
          const isSkill = this.state.skillShotTimer > 0 && (target.zone === 'sawmill' || target.zone === 'timberline');
          if (isSkill) this.state.skillShotTimer = 0;
          const pts = this.addScore(isSkill ? 28000 : target.points, true);
          this.popupAt(
            target.x,
            0.9,
            target.z,
            isSkill ? `+${pts.toLocaleString()} SKILL SHOT!` : `+${pts.toLocaleString()} ${target.label}`,
            'gold'
          );

          if (target.zone === 'sawmill') {
            this.scene3D.triggerSawbladeSpin();
            this.openTimberStudyBookshelf('ALDER MILL');
            this.triggerStory('sawmill', true);
          } else if (target.zone === 'timberline') {
            this.setDmd(isSkill ? 'DESK SKILL SHOT!' : 'CEDAR RIDGE DESK', `+${pts.toLocaleString()}`, 2.2);
            this.triggerStory('timberline', true);
          } else if (target.zone === 'school') {
            // Lockers disappear after 3 hits, revealing the Home House Door trap!
            this.state.lockerHits = Math.min(3, this.state.lockerHits + 1);
            this.scene3D.triggerLockerHit();
            this.scene3D.emitSparks(target.x, 0.6, target.z, 14);
            if (this.state.lockerHits >= 3) {
              target.down = true;
              this.state.lockersCleared = 1;
              this.state.lockerDoorRevealed = true;
              this.audio.play('jackpot_fanfare', 0.78, 0.03);
              this.setDmd('LOCKERS GONE — HOME DOOR REVEALED!', 'BEWARE: ENTERING THE DOOR IS A TRAP!', 3.6);
              this.showCallout('HOME DOOR REVEALED!', 'WATCH OUT — IT IS A TRAP!', 'crimson', 3.2);
              this.awardMirrorSeal('lockers', 'LOCKERS');
              this.awardMysteryLetter(target.x, target.z, 'LOCKERS');
              this.triggerStory('school', true);
            } else {
              this.audio.play('drop_target', 0.78, 0.04);
              this.setDmd(
                `LOCKERS HIT (${this.state.lockerHits}/3)`,
                'HIT 3 TIMES TO CLEAR LOCKERS',
                2.4
              );
              this.triggerStory('home', true);
            }
          } else {
            this.setDmd(target.label, `+${pts.toLocaleString()}`, 1.8);
          }
        },

        onLodgeFurnitureHit: (target: LodgeFurnitureTarget, ball: BallEntity) => {
          const hitCheck = this.registerConsecutiveHit(`furniture:${target.id}`, target.x, target.z);
          if (hitCheck.capped) {
            void ball;
            return;
          }
          this.registerTownTarget(target.id);
          this.registerShotCombo(target.x, target.z, 1);
          this.damageItSpirit(target.x, target.z);
          this.handleLodgeFurnitureHit(target);
          void ball;
        },

        onRolloverHit: (lane: RolloverLane, ball: BallEntity) => {
          const hitCheck = this.registerConsecutiveHit(`rollover:${lane.id}`, lane.x, lane.z);
          if (hitCheck.capped) {
            void ball;
            return;
          }
          this.registerTownTarget(lane.id);
          this.audio.play('diner_chime', 0.45, 0.08);
          void ball;

          if (lane.zone === 'upper_clue') {
            const pts = this.addScore(7500, true);
            this.popupAt(lane.x, 0.85, lane.z, `+${pts.toLocaleString()} CLUE CLEARED`, 'cyan');
            this.setDmd('UPPER CLUE CLEARED!', `+${pts.toLocaleString()} • RESETS NEXT BALL`, 2.2);
            return;
          }

          if (lane.zone === 'town_sign') {
            if (this.state.skillShotTimer > 0) {
              this.state.skillShotTimer = 0;
              this.registerShotCombo(lane.x, lane.z, 2);
              const pts = this.addScore(22000, true);
              this.popupAt(lane.x, 0.9, lane.z, `+${pts.toLocaleString()} P-I-E SKILL!`, 'gold');
              this.setDmd(`P-I-E SKILL SHOT!`, `+${pts.toLocaleString()}`, 2.6);
              this.triggerStory('pie_lanes', true);
            } else {
              const pts = this.addScore(3000, true);
              this.popupAt(lane.x, 0.8, lane.z, `+${pts.toLocaleString()}`, 'gold');
            }
            const lit = this.physics.rolloverLanes.filter((r) => r.zone === 'town_sign' && r.lit).length;
            this.state.pieLanesLit = lit;
            if (lit >= 3 && this.state.pieTimeTimer <= 0) {
              this.triggerPieTime();
            }
          } else {
            const isSkill = this.state.skillShotTimer > 0;
            if (isSkill) this.state.skillShotTimer = 0;
            const pts = this.addScore(isSkill ? 28000 : 6500, true);
            this.popupAt(
              lane.x,
              0.85,
              lane.z,
              isSkill ? `+${pts.toLocaleString()} MILLRACE SKILL!` : `+${pts.toLocaleString()} MILLRACE`,
              'gold'
            );
            this.setDmd(isSkill ? 'MILLRACE SKILL SHOT!' : 'ALDER MILLRACE', `+${pts.toLocaleString()}`, 2.2);
            if (isSkill) this.openTimberStudyBookshelf('MILLRACE SKILL');
            this.triggerStory('sawmill', true);
          }
        },

        onHideawayEnter: (scoop: HideawayScoop, ball: BallEntity) => {
          this.scene3D.emitSparks(scoop.x, 0.4, scoop.z, 16);
          const hitCheck = this.registerConsecutiveHit(`hideaway:${scoop.id}`, scoop.x, scoop.z);
          if (hitCheck.capped) {
            void ball;
            return;
          }
          this.registerTownTarget(scoop.id);
          this.state.hideawaysFound += 1;
          void ball;

          if (scoop.id === 'hideaway_owl_cave') {
            this.state.owlCaveVisits += 1;
            this.registerShotCombo(scoop.x, scoop.z, 2);
            this.state.owlLockLit = true;
            this.state.lavenderWashTimer = 1.6;
            this.audio.play('owl_hoot', 0.92, 0.03);
            this.audio.play('jackpot_fanfare', 0.85, 0.02);
            this.audio.pulseFeatureDrone(9.0);
            this.scene3D.triggerShake(0.24, 0, 0);
            const base = this.state.skillShotTimer > 0 ? 55000 : 35000;
            this.state.skillShotTimer = 0;
            const pts = this.addScore(base, true);
            this.popupAt(OWL_CAVE_POS.x, 1.1, OWL_CAVE_POS.z, `+${pts.toLocaleString()} OWL CAVE!`, 'lavender');
            this.setDmd('OWL CAVE DISCOVERED!', `+${pts.toLocaleString()} • COMBO ${this.state.shotComboMultiplier}X`, 3.4);
            this.showCallout('OWL CAVE!', `+${pts.toLocaleString()} • OWL LOCK LIT`, 'lavender', 3.0);
            this.awardMirrorSeal('owl_cave', 'OWL CAVE');
            this.awardMysteryLetter(scoop.x, scoop.z, 'OWL CAVE');
            this.triggerStory('owl_swarm', true);
            return;
          }

          this.audio.play('recorder_click', 0.65, 0.02);
          this.registerShotCombo(scoop.x, scoop.z, 1);

          if (this.state.skillShotTimer > 0 || this.state.upperSkillShotTimer > 0) {
            this.state.skillShotTimer = 0;
            this.state.upperSkillShotTimer = 0;
            const pts = this.addScore(40000, true);
            this.popupAt(scoop.x, 0.95, scoop.z, `+${pts.toLocaleString()} SKILL!`, 'gold');
            this.setDmd('HIDEAWAY SKILL SHOT!', `+${pts.toLocaleString()}`, 2.8);
          } else {
            const pts = this.addScore(14000, true);
            this.popupAt(scoop.x, 0.9, scoop.z, `+${pts.toLocaleString()}`, 'gold');
            this.setDmd(scoop.label, `+${pts.toLocaleString()}`, 2.2);
          }

          if (scoop.id === 'hideaway_cellar') {
            this.awardMirrorSeal('hideaway', 'CELLAR HIDEAWAY');
            this.awardMysteryLetter(scoop.x, scoop.z, 'CELLAR HIDEAWAY');
            this.triggerStory('hideaway', true);
          } else {
            this.state.jukeboxDanceTimer = 10.0;
            this.awardMirrorSeal('hideaway', 'DINER HIDEAWAY');
            this.triggerStory('diner', true);
          }
        },

        onHideawayKickout: (scoop: HideawayScoop, ball: BallEntity) => {
          this.audio.play('plunger_release', 0.55, 0.06);
          this.scene3D.emitSparks(scoop.x, 0.4, scoop.z, 8);
          void ball;
        },

        onLockerEject: (ball: BallEntity) => {
          this.audio.play('plunger_release', 0.72, 0.04);
          this.scene3D.emitSparks(LOCKER_EJECT_POS.x, 0.45, LOCKER_EJECT_POS.z, 12);
          this.scene3D.triggerShake(0.12, 0.3, -0.2);
          const pts = this.addScore(3000);
          this.popupAt(LOCKER_EJECT_POS.x, 0.95, LOCKER_EJECT_POS.z, `LOCKER EJECT +${pts.toLocaleString()}`, 'cyan');
          void ball;
        },

        onLockerHomeDoorTrap: (ball: BallEntity) => {
          this.playSideVanishStatic(2.8);
          this.audio.playVoiceLine('sad_cry', 0.95, 0.02);
          this.audio.playWhimsicalHomeSong(1.35);
          this.scene3D.emitSparks(LOCKER_DOOR_POS.x, 0.7, LOCKER_DOOR_POS.z, 18);
          this.scene3D.emitSparks(6.55, 0.45, 11.45, 14);
          this.scene3D.triggerShake(0.26, -0.35, 0);
          this.popupAt(LOCKER_DOOR_POS.x, 1.05, LOCKER_DOOR_POS.z, 'HOME DOOR TRAP!', 'crimson');
          this.setDmd('HOME DOOR TRAP!', 'BALL RETURNED TO LAUNCHER...', 3.6);
          this.showCallout('HOME DOOR TRAP!', 'A SAD CRY ECHOES • RETURNED TO LAUNCHER', 'crimson', 3.4);
          void ball;
        },

        onStoplightHit: (ball: BallEntity) => {
          const hitCheck = this.registerConsecutiveHit('hanging_stoplight', STOPLIGHT_POS.x, STOPLIGHT_POS.z);
          if (hitCheck.capped) {
            void ball;
            return;
          }
          this.registerTownTarget('hanging_stoplight');
          this.registerShotCombo(STOPLIGHT_POS.x, STOPLIGHT_POS.z, 1);
          this.advanceClock(2);
          this.audio.play('diner_chime', 0.72, 0.05);
          this.scene3D.triggerStoplightHit();
          this.scene3D.emitSparks(STOPLIGHT_POS.x, 1.5, STOPLIGHT_POS.z, 14);
          this.scene3D.triggerShake(0.14, 0, 0);
          const pts = this.addScore(10000, true);
          this.popupAt(STOPLIGHT_POS.x, 1.55, STOPLIGHT_POS.z, `+${pts.toLocaleString()} STOPLIGHT!`, 'gold');
          this.setDmd('HANGING STOPLIGHT!', `+${pts.toLocaleString()} • INTERSECTION SIGNAL`, 2.4);
          void ball;
        },

        onPortalEnter: (ball: BallEntity) => {
          const hitCheck = this.registerConsecutiveHit('mirror_portal', PORTAL_POS.x, PORTAL_POS.z);
          if (hitCheck.capped) {
            void ball;
            return;
          }
          this.registerTownTarget('mirror_portal');
          if (this.state.sapphireReady) {
            this.triggerFinaleMultiball();
            return;
          }
          if (this.state.mode === 'finale_multiball') {
            this.awardFinaleJackpot(PORTAL_POS.x, PORTAL_POS.z, 'PORTAL SUPER JACKPOT');
            return;
          }
          if (this.state.goldenPearlAvailable) {
            this.triggerGoldenPearlJackpot();
            return;
          }
          if (this.state.mode === 'mirror_multiball') {
            this.audio.play('electric_zap', 0.62, 0.06);
            this.audio.playCinematicCallout('vo_big_jackpots', 0.96, 0.08);
            const pts = this.addScore(15000, true);
            this.popupAt(PORTAL_POS.x, 0.95, PORTAL_POS.z, `+${pts.toLocaleString()} PORTAL SURGE`, 'cyan');
            this.setDmd('MIRROR PORTAL JACKPOT!', '+15,000 MULTIBALL SURGE', 2.4);
          } else if (ball.launchGraceTimer <= 0) {
            this.lockMirrorBall(ball);
          }
        },

        onGoldenPearlHit: () => {
          if (this.state.goldenPearlAvailable) {
            this.triggerGoldenPearlJackpot();
          }
        },

        onCeilingFanHazard: () => {
          this.audio.play('ball_save', 0.85, 0.04);
          this.audio.play('electric_zap', 0.45, 0.08);
          this.scene3D.emitSparks(CEILING_FAN_POS.x, 0.9, CEILING_FAN_POS.z, 14);
          this.scene3D.triggerShake(0.16, 0.4, -0.3);
          const pts = this.addScore(5000);
          this.popupAt(CEILING_FAN_POS.x, 1.2, CEILING_FAN_POS.z, `CEILING FAN SAVE! +${pts.toLocaleString()}`, 'emerald');
          this.setDmd('CEILING FAN BALL SAVE!', 'SPINNING BLADES BLOCKED THE FAR-LEFT DRAIN!', 2.6);
          this.showCallout('CEILING FAN SAVE!', 'FAR-LEFT DRAIN BLOCKED', 'emerald', 2.2);
          this.state.ceilingFanSaveActive = false;
          this.ceilingFanCycleTimer = 10.0;
          this.triggerStory('ceiling_fan', true);
        },

        onAngelBallSave: () => {
          this.audio.play('ball_save', 0.92, 0.02);
          this.audio.play('diner_chime', 0.72, 0.03);
          this.scene3D.emitSparks(CENTER_ANGEL_POS.x, 1.1, CENTER_ANGEL_POS.z, 20);
          this.scene3D.triggerShake(0.18, 0, -0.4);
          const pts = this.addScore(10000);
          this.popupAt(CENTER_ANGEL_POS.x, 1.4, CENTER_ANGEL_POS.z, `ANGEL SAVE! +${pts.toLocaleString()}`, 'gold');
          this.setDmd('GUARDIAN ANGEL BALL SAVE!', 'SAVED FROM THE CENTER DRAIN!', 3.0);
          this.showCallout('ANGEL BALL SAVE!', 'CENTER DRAIN GUARDED BY THE ANGEL', 'gold', 2.6);
          this.state.angelSaveActive = false;
          this.angelCycleTimer = 18.0;
        },

        onCoffeeTargetHit: () => {
          const hitCheck = this.registerConsecutiveHit('coffee_cup', COFFEE_TARGET_POS.x, COFFEE_TARGET_POS.z);
          if (hitCheck.capped) return;
          this.registerTownTarget('coffee_cup');
          this.scene3D.emitSparks(COFFEE_TARGET_POS.x, 0.5, COFFEE_TARGET_POS.z, 12);
          this.audio.play('diner_chime', 0.58, 0.03);
          if (this.state.skillShotTimer > 0) {
            this.state.skillShotTimer = 0;
            this.state.coffeeMultiplier = Math.min(5, this.state.coffeeMultiplier + 1);
            const pts = this.addScore(25000, true);
            this.audio.playVoiceLine('vo_coffee_hot', 0.92, 0.06);
            this.popupAt(
              COFFEE_TARGET_POS.x,
              1.0,
              COFFEE_TARGET_POS.z,
              `+${pts.toLocaleString()} FINE COFFEE, AND HOT!`,
              'gold'
            );
            this.setDmd('FINE COFFEE, AND HOT!', `COFFEE SKILL SHOT! ${this.state.coffeeMultiplier}X MULTIPLIER`, 3.6);
            this.showCallout(
              'FINE COFFEE, AND HOT!',
              `SKILL SHOT NAILED • ${this.state.coffeeMultiplier}X TABLE MULTIPLIER`,
              'gold',
              3.4
            );
          } else {
            this.state.coffeeMultiplier = Math.min(5, this.state.coffeeMultiplier + 1);
            const pts = this.addScore(6000, true);
            this.popupAt(COFFEE_TARGET_POS.x, 0.9, COFFEE_TARGET_POS.z, `+${pts.toLocaleString()} COFFEE ${this.state.coffeeMultiplier}X`, 'gold');
            this.setDmd(`COFFEE CUP ${this.state.coffeeMultiplier}X`, 'TABLE MULTIPLIER UPGRADED', 2.2);
            this.triggerStory('coffee_cup', true);
          }
        },

        onMysteryTargetHit: () => {
          const hitCheck = this.registerConsecutiveHit('mystery_center', MYSTERY_TARGET_POS.x, MYSTERY_TARGET_POS.z);
          if (hitCheck.capped) return;
          this.registerTownTarget('mystery_center');
          this.scene3D.emitSparks(MYSTERY_TARGET_POS.x, 0.5, MYSTERY_TARGET_POS.z, 14);
          if (this.state.sapphireReady) {
            this.triggerFinaleMultiball();
            return;
          }
          if (this.state.mode === 'finale_multiball') {
            this.awardFinaleJackpot(MYSTERY_TARGET_POS.x, MYSTERY_TARGET_POS.z, 'MYSTERY SUPER JACKPOT');
            return;
          }
          // Skill-tuned: requires sustained mastery (3 features, 5 ramp loops, or 250k score)
          if (
            this.featuresCompleted >= 3 ||
            this.state.totalRampHits >= 5 ||
            this.state.score >= 250000
          ) {
            this.triggerUltimateMysteryJackpot();
          } else {
            this.audio.play('owl_hoot', 0.52, 0.05);
            const pts = this.addScore(12000, true);
            this.popupAt(MYSTERY_TARGET_POS.x, 0.95, MYSTERY_TARGET_POS.z, `+${pts.toLocaleString()} MYSTERY`, 'lavender');
            this.setDmd('MYSTERY MEDALLION', 'COMPLETE 3 CHALLENGES OR 5 RAMPS FOR OWL JACKPOT', 2.6);
          }
        },

        onRampEnter: (rampId: RampId) => {
          if (rampId === 'roadhouse') {
            this.audio.play('jackpot_fanfare', 0.85, 0.02);
            this.setDmd('VELVET STAGE!', 'CLIMBING TO LIVE MUSIC!', 2.6);
          } else if (rampId === 'timberline') {
            this.audio.play('diner_chime', 0.7, 0.04);
            this.setDmd('CEDAR RIDGE RAMP!', 'CLIMBING TO LODGE', 2.0);
          } else {
            this.audio.play('electric_zap', 0.5, 0.05);
            this.setDmd('COUNTY SHERIFF RAMP!', 'PAST ALDER MILL & WATERFALL', 2.0);
          }
        },

        onRampComplete: (rampId: RampId) => {
          this.handleRampComplete(rampId);
        },

        onDinerReturnToShooter: () => {
          this.playSideVanishStatic(2.6);
          this.audio.play('diner_chime', 0.72, 0.03);
          this.audio.playVoiceLine('vo_dinner_to_go', 0.95, 0.06);
          this.scene3D.emitSparks(6.55, 0.45, 11.45, 12);
          this.showCallout('DINNER TO-GO!', 'RETURNED TO LAUNCHER • PULL PLUNGER', 'emerald', 2.8, 2);
          this.popupAt(6.55, 1.0, 11.2, 'DINNER TO-GO!', 'emerald');
          this.setDmd('DINNER TO-GO!', 'BALL RETURNED TO LAUNCHER • PULL PLUNGER', 2.8);
        },

        onSoftLaunchToDiner: (ball: BallEntity) => {
          this.audio.play('diner_chime', 0.72, 0.03);
          this.scene3D.emitSparks(ball.x, 0.5, ball.z, 12);
          this.popupAt(ball.x, 1.0, ball.z, 'PINECREST DINER!', 'emerald');
          this.setDmd('PINECREST DINER ENTRY!', 'SOFT LAUNCH ROUTED INTO DINER ROOM', 2.6);
        },

        onPortalRescue: (_ball: BallEntity, fromX: number, fromZ: number) => {
          this.playSideVanishStatic(2.6);
          this.state.lightningFrom = { x: fromX, z: fromZ };
          this.state.lightningTo = { x: PORTAL_POS.x, z: PORTAL_POS.z };
          this.state.lightningBoltTimer = 0.65;
          this.scene3D.emitSparks(fromX, 0.5, fromZ, 12);
          this.scene3D.emitSparks(PORTAL_POS.x, 0.5, PORTAL_POS.z, 14);
          this.setDmd('PORTAL RETURN', '', 2.0);
        },

        onOutlanePostHit: (side: 'left' | 'right', x: number, z: number) => {
          const idx = side === 'left' ? 0 : 1;
          this.state.outlanePostsUsedThisBall[idx] = true;
          this.state.outlanePostsActive[idx] = false;
          this.physics.outlanePostsActive[idx] = false;
          this.audio.play('ball_save', 0.82, 0.04);
          this.scene3D.emitSparks(x, 0.45, z, 16);
          this.scene3D.triggerShake(0.14, side === 'left' ? 0.3 : -0.3, -0.2);
          this.popupAt(x, 0.95, z, 'OUTLANE SAVE! (POST GONE)', 'gold');
          this.setDmd('OUTLANE POST SAVE!', 'POST DROPPED — EDGE NOW OPEN!', 2.4);
        },

        onBallDrain: () => {
          // 777 Slot Machine Ball Save: auto-relaunch without losing the ball!
          if (this.state.ballSaveTimer > 0 && this.physics.getActiveBallCount() === 0) {
            this.audio.play('ball_save', 0.92, 0.02);
            const savedBall = this.physics.spawnBallInShooter();
            savedBall.vz = -42.5;
            savedBall.vx = (Math.random() - 0.5) * 0.3;
            this.state.shooterIdleTimer = 0;
            this.state.shooterAutoLaunchIn = 0;
            this.scene3D.emitSparks(6.55, 0.5, 11.2, 14);
            this.setDmd('BALL SAVED!', 'AUTO-LAUNCH', 2.6);
            this.showCallout('BALL SAVED!', '777 PROTECTION', 'emerald', 2.0);
            return;
          }

          this.audio.play('ball_drain', 0.82, 0.03);
          if (this.physics.getActiveBallCount() === 0) {
            this.state.tiltWarnings = 0;
            this.state.tilted = false;
            this.state.mode = 'normal';
            this.state.modeTimer = 0;
            this.state.spectralOwlActive = false;
            this.state.pieDoubleTimer = 0;
            this.state.mealsOnWheelsTimer = 0;
            this.state.mealsOnWheelsUsedThisBall = false;
            this.state.gottaLightUsedThisBall = false;
            this.state.mirrorTwinUsedThisBall = false;
            this.state.lodgeCurtainsClosedThisBall = false;
            this.state.outlanePostsUsedThisBall = [false, false];
            this.state.outlanePostsActive = [false, false];
            this.physics.outlanePostsActive = [false, false];
            this.outlanePostCycleTimer = 12.0;
            this.state.shooterIdleTimer = 0;
            this.state.shooterAutoLaunchIn = 0;
            this.state.dreamyModeTimer = 0;
            this.state.stageSingerTimer = 0;
            this.audio.setStageMusic(false);
            this.audio.setDreamyMusic(false);
            this.audio.setStaticElectricalMusic(false);
            this.state.goldenPearlAvailable = false;
            this.state.goldenPearlSpaceTimer = 0;
            this.state.upperSkillShotTimer = 0;
            this.state.rampComboCount = 0;
            this.state.rampComboTimer = 0;
            this.state.lastComboRamp = null;
            this.state.nextComboRamps = [];
            this.state.lastHitId = '';
            this.state.consecutiveHitCount = 0;
            this.state.sameRampStreakId = null;
            this.state.sameRampStreakCount = 0;
            this.state.sameRampProgressiveBonus = 0;
            this.state.shotComboCount = 0;
            this.state.shotComboTimer = 0;
            this.state.shotComboMultiplier = 1;
            this.state.itSpiritActive = false;
            this.state.lodgeFurnitureActive = false;
            this.prevLodgeFurnitureActive = false;
            this.prevRedLodgeOpen = false;
            this.lodgePopupTimer = 0;
            this.physics.hidePopupLodgeCurtains();
            this.state.bookshelfOpenTimer = 0;

            const maxBalls = 3 + this.state.extraBallsAwarded;
            if (this.state.ballNumber < maxBalls) {
              this.state.ballNumber += 1;
              this.state.lives = maxBalls + 1 - this.state.ballNumber;
              this.state.ballSaveArmedThisBall = false;
              this.state.coffeeMultiplier = 1;
              this.state.lockersCleared = 0;
              this.state.lockerHits = 0;
              this.state.lockerDoorRevealed = false;
              this.physics.resetDropTargets('lodge');
              this.physics.resetDropTargets('diner');
              this.physics.resetDropTargets('tree');
              this.physics.resetStandupTargets('school');
              this.physics.resetOncePerBallTargets();
              this.physics.spawnBallInShooter();
              this.scheduleGottaLightCallout(0.55);
              this.setDmd(`BALL ${this.state.ballNumber} READY`, 'PULL PLUNGER', 2.6);
            } else {
              this.state.lives = 0;
              this.state.screen = 'gameover';
              this.state.creditsOpen = false;
              this.state.howToPlayOpen = false;
              this.audio.setPieTimeSolo(false);
              this.audio.setBetweenGamesMusic(true);
              saveHighScore(this.state.highScore);
              this.refreshGameOverLeaderboard();
              this.setDmd('GAME OVER', `${this.state.score.toLocaleString()}`, 5.0);
            }
          }
        },
      },
      this.state.itSpiritActive,
      this.state.goldenPearlAvailable,
      this.state.dreamyModeTimer > 0 ? 0.64 : 1.0,
      this.state.lodgeFurnitureActive,
      this.state.bookshelfOpenTimer > 0,
      this.state.ceilingFanSaveActive,
      this.state.angelSaveActive,
      this.state.noirStrobeTimer > 1.8,
      this.state.lockerDoorRevealed
    );

    // Update debug/playtest state mirror
    this.state.activeBalls = this.physics.getActiveBallCount();
    const lead = this.physics.balls.find((b) => !b.pendingRemoval);
    if (lead) {
      this.state.player.x = Number(lead.x.toFixed(2));
      this.state.player.y = Number(lead.y.toFixed(2));
      this.state.player.z = Number(lead.z.toFixed(2));
    }
  }

  private loop(time: number): void {
    this.timer.update(time);
    const dt = Math.max(0, Math.min(0.05, this.timer.getDelta()));

    // Opening screen animated camera tour cycling smoothly through playfield features
    if (this.state.screen === 'title' && !this.state.howToPlayOpen && !this.state.tourPaused) {
      this.tourTimer += dt;
      if (this.tourTimer >= 4.6) {
        this.tourTimer = 0;
        this.state.tourIndex = (this.state.tourIndex + 1) % TOUR_STOPS.length;
      }
    }

    // 120Hz fixed simulation tick cuts flipper input-to-physics latency in half and eliminates 60Hz frame-skip jitter
    const fixedStep = 1 / 120;
    this.accumulator = Math.min(0.05, this.accumulator + dt);
    if (this.flipperInputDirty && this.accumulator < fixedStep) {
      this.accumulator = fixedStep;
    }
    while (this.accumulator >= fixedStep) {
      this.stepSimulation(fixedStep);
      this.accumulator -= fixedStep;
    }
    this.flipperInputDirty = false;

    try {
      this.scene3D.syncAndRender(dt, this.state);
    } catch {
      // Keep HUD and gameplay responsive even if a WebGL frame fails
    }
    this.hud.update(this.state, this.physics.hasBallInShooter());
  }
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => new LodgerPinball(), 0);
  });
} else {
  setTimeout(() => new LodgerPinball(), 0);
}
