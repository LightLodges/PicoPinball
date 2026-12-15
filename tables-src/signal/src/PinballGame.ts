import * as THREE from 'three';
import { AudioManager } from './audio';
import { CITIES, CREW_ROLES } from './cities';
import {
  PinballPhysics,
  SKILLSHOT_POWER_MAX,
  SKILLSHOT_POWER_MIN,
  SKILLSHOT_TARGET_LANE_ID,
} from './physics';
import { PinballTable3D } from './PinballTable3D';
import { XRKit, type XRHapticPattern, type XRHapticSide } from '../../xrkit/xrkit';
import { DEFAULT_SAVE, loadSaveData, persistSaveData, registerAutoSave } from './platform';
import {
  COMMUNITY_FRIDGE_POS,
  CREW_ASSIST_SPOTS,
  DISAPPEARING_WALL_SPOTS,
  LEFT_KICKBACK_POS,
  LEFT_ORBIT_SPINNER,
  LEFT_RAMP_GATE,
  PORTAL_POS,
  RALLY_ORGANIZERS,
  RAMP_WALL_PORTALS,
  RIGHT_ORBIT_GATE,
  RIGHT_RAMP_GATE,
  SPRAY_CAN_POS,
  SUBWAY_LEFT_ENTRY,
  SUBWAY_RIGHT_ENTRY,
  TOWER_VAULT_POS,
  UPPER_SECRET_POS,
  WRITER_TAG_POS,
} from './tableLayout';
import {
  ActiveHoldState,
  ActiveRedAlert,
  ActiveSignalRally,
  BallHoldZone,
  CameraViewMode,
  CityConfig,
  CrewAssistShotId,
  CrewRoleId,
  GameScreen,
  PinballSaveData,
  RedAlertReason,
  RedAlertTargetId,
} from './types';
import { VoiceoverManager } from './voiceover';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const PORTAL_CHARGE_MAX = 4;
const VAULT_LOCKS_MAX = 3;
const COLLAB_MURAL_GOAL = 4;
const CITY_GATE_GOAL = 3;
const SIGNAL_RALLY_DURATION = 30;
const SIGNAL_RALLY_SHOT_GOAL = 4;

const FAST_RALLY_CITIES = new Set(['oakland', 'los-angeles', 'minneapolis', 'miami']);

const SIGNAL_RALLY_MISSIONS: Record<string, string> = {
  oakland: 'OAKLAND BLOCK RALLY',
  'los-angeles': 'LA COOLING RALLY',
  atlanta: 'SWEET AUBURN RALLY',
  minneapolis: 'POWDERHORN RALLY',
  baltimore: 'ROWHOUSE MURAL RALLY',
  miami: 'WYNWOOD STORM RALLY',
  barcelona: 'BARRIO PLAZA RALLY',
  medellin: 'COMUNA CABLE RALLY',
};

const RED_ALERT_TARGETS: Record<RedAlertTargetId, { label: string; x: number; y: number }> = {
  tower_vault: { label: 'TOWER VAULT', x: TOWER_VAULT_POS.x, y: TOWER_VAULT_POS.y },
  community_fridge: { label: 'COMMUNITY FRIDGE', x: COMMUNITY_FRIDGE_POS.x, y: COMMUNITY_FRIDGE_POS.y },
  portal: { label: 'BRICK PORTAL', x: PORTAL_POS.x, y: PORTAL_POS.y },
  left_orbit: { label: 'LEFT ORBIT', x: LEFT_ORBIT_SPINNER.x, y: LEFT_ORBIT_SPINNER.y },
  right_orbit: { label: 'RIGHT ORBIT', x: RIGHT_ORBIT_GATE.x, y: RIGHT_ORBIT_GATE.y },
  upper_secret: { label: 'UPPER ARCH', x: UPPER_SECRET_POS.x, y: UPPER_SECRET_POS.y },
  spray_can: { label: 'GOLDEN SPRAY CAN', x: SPRAY_CAN_POS.x, y: SPRAY_CAN_POS.y },
  left_ramp: { label: 'LEFT RAMP', x: LEFT_RAMP_GATE.x, y: LEFT_RAMP_GATE.y },
  right_ramp: { label: 'RIGHT RAMP', x: RIGHT_RAMP_GATE.x, y: RIGHT_RAMP_GATE.y },
};

const PERIODIC_EMERGENCY_TARGETS: RedAlertTargetId[] = [
  'tower_vault',
  'community_fridge',
  'spray_can',
  'portal',
  'left_orbit',
  'upper_secret',
];

export class PinballGame {
  public screenState: GameScreen = 'title';
  public score = 0;
  public ballNumber = 1;
  public maxBalls = 3;
  public cityIndex = 0; // Opens in Oakland!
  public multiplier = 1;
  public shieldCharge = 0;
  public portalCharge = 0;
  public multiballActive = false;
  public crimsonSwarmActive = false;
  public swarmJackpotMultiplier = 1;
  public wizardModeActive = false;
  public redAlertTimer = 0;
  public activeRedAlert: ActiveRedAlert | null = null;
  public redAlertClears = 0;
  private redAlertCooldown = 26;
  private redAlertTargetCycle = 0;
  private heatwaveWarned = false;
  public jackpotsScored = 0;
  public skillshotCount = 0;
  public tiltWarnings = 0;
  public paused = false;
  public cityTransitionPauseTimer = 0;

  // Stern-Style Ruleset State
  public suppliesCarried = 0;
  public wardensBounty = 25000;
  public vaultLocks = 0;
  public flowCombo = 0;
  public flowComboTimer = 0;
  private lastFlowShotId = '';
  public crewRecruited: CrewRoleId[] = [];
  public ballSaveTimer = 0;
  public tagShotLit = false;

  // City Challenge State
  public challengeProgress = 0;
  public challengeTimer = 0;
  public completedCities: Set<string> = new Set();
  public movingShotIndex = 0;
  private movingShotTimer = 0;

  // City-Specific Playfield Variation State
  public cityTemp = 78;
  public solarCharge = 0;
  public solarOverdriveTimer = 0;
  public bumperPowerLevel = 1;
  public transitTransferTimer = 0;
  private lastTransitKind: 'orbit' | 'ramp' | null = null;

  // Collaborative Mural & City Gate State
  public muralsVisible = true;
  public muralsUnlocked = 0;
  public collabMuralStage = 0;
  public collabMuralGoal = COLLAB_MURAL_GOAL;
  public collabMuralsCompleted = 0;
  private collabMuralResetTimer = 0;
  public cityGateCharge = 0;
  public cityGateGoal = CITY_GATE_GOAL;
  public cityGateOpen = false;
  public cityGatesOpenedCount = 0;

  // Crowdsourcing Signal App Rally State (5 Crimson-Hooded Organizers + Timed Crew Assist Mode)
  public ralliedOrganizers: string[] = [];
  public crowdsourceMeter = 0;
  public activeSignalRally: ActiveSignalRally | null = null;
  public signalRallyVictories = 0;
  public subwayGetaways = 0;
  public goldSpraycanTimer = 0;
  public goldFlipperSparkCount = 0;

  private hudDirty = true;
  private hudSyncAccum = 0;

  public physicsEngine: PinballPhysics;
  public table3d: PinballTable3D;
  public audio: AudioManager;
  public voiceover: VoiceoverManager;
  private canvas: HTMLCanvasElement;

  private saveData: PinballSaveData = structuredClone(DEFAULT_SAVE);
  private timer = new THREE.Timer();
  private rafId = 0;
  private radioIdx = 0;
  private radioTimer = 0;
  private customFeedMessage = '';
  private prevFeedMessage = 'SIGNAL APP // Encrypted open-source channel standing by.';
  private customFeedTimer = 0;
  private radioFlashTimer = 0;
  private radioFlashKind: 'incoming' | 'alert' = 'incoming';
  private radioChannelLabel = 'CH-01 // OAKLAND';
  private handoffToastTimer = 0;
  private handoffToastKicker = '';
  private handoffToastBody = '';
  public deliverStreak = 0;
  private calloutTimer = 0;
  private nudgeCooldown = 0;
  private initialsIndices = [2, 17, 13]; // C, R, N
  private prevGamepadState = { left: false, right: false, launch: false, nudge: false };

  // Cached DOM references
  private elCityCounter = document.getElementById('hud-city-counter')!;
  private elCompletedCount = document.getElementById('hud-completed-count')!;
  private elCityName = document.getElementById('hud-city-name')!;
  private elCityTagline = document.getElementById('hud-city-tagline');
  private elCitySelect = document.getElementById('city-preview-select') as HTMLSelectElement | null;
  private elBtnCityPrev = document.getElementById('btn-city-prev');
  private elBtnCityNext = document.getElementById('btn-city-next');
  private elChallengeBox = document.getElementById('hud-challenge-box');
  private elStepMission = document.getElementById('hud-step-mission');
  private elStepPortal = document.getElementById('hud-step-portal');
  private elStepPortalCode = document.getElementById('hud-step-portal-code');
  private elChallengeName = document.getElementById('hud-challenge-name');
  private elChallengeProg = document.getElementById('hud-challenge-prog')!;
  private elChallengeDesc = document.getElementById('hud-challenge-desc');
  private elChallengeBar = document.getElementById('hud-challenge-bar')!;
  private elVariationName = document.getElementById('hud-variation-name');
  private elVariationChip = document.getElementById('hud-variation-chip');
  private elVariationStat = document.getElementById('hud-variation-stat');
  private elStemStatus = document.getElementById('hud-stem-status')!;
  private elCloakLetters = Array.from(document.querySelectorAll<HTMLElement>('#hud-cloak-row .cloak-letter'));
  private elRowMural = document.getElementById('row-mural');
  private elMuralPips = Array.from(document.querySelectorAll<HTMLElement>('#hud-mural-pips .pip'));
  private elMuralText = document.getElementById('hud-mural-text');
  private elMuralBar = document.getElementById('hud-mural-bar');
  private elRowGate = document.getElementById('row-gate');
  private elGateText = document.getElementById('hud-gate-text');
  private elGateBar = document.getElementById('hud-gate-bar');
  private elRowVault = document.getElementById('row-vault');
  private elVaultPips = Array.from(document.querySelectorAll<HTMLElement>('#hud-vault-pips .pip'));
  private elVaultText = document.getElementById('hud-vault-text')!;
  private elVaultBar = document.getElementById('hud-vault-bar');
  private elRowShield = document.getElementById('row-shield');
  private elShieldText = document.getElementById('hud-shield-text')!;
  private elShieldBar = document.getElementById('hud-shield-bar')!;
  private elPillKickback = document.getElementById('pill-kickback')!;
  private elPillBallsave = document.getElementById('pill-ballsave')!;
  private elPillTag = document.getElementById('pill-tag')!;
  private elFlowTag = document.getElementById('hud-flow-tag')!;
  private elScore = document.getElementById('hud-score')!;
  private elBallStats = document.getElementById('hud-ball-stats');
  private elBallCount = document.getElementById('hud-ball-count');
  private elMultBadge = document.getElementById('hud-mult-badge');
  private elCardSupplies = document.getElementById('card-supplies')!;
  private elSupplies = document.getElementById('hud-supplies')!;
  private elBounty = document.getElementById('hud-bounty')!;
  private elJackpotBadge = document.getElementById('hud-jackpot-badge')!;
  private elHandoffToast = document.getElementById('hud-handoff-toast');
  private elHandoffKicker = document.getElementById('hud-handoff-kicker');
  private elHandoffBody = document.getElementById('hud-handoff-body');
  private elTopNoticeBar = document.getElementById('top-notice-bar');
  private elTopNoticeBadge = document.getElementById('top-notice-badge');
  private elTopNoticeText = document.getElementById('top-notice-text');
  private elTopNoticeTimer = document.getElementById('top-notice-timer');
  private elTopNoticeFill = document.getElementById('top-notice-bar-fill');
  private elRallyMeterText = document.getElementById('hud-rally-meter-text');
  private elRallyBar = document.getElementById('hud-rally-bar');
  private elRallyAvatars = Array.from(document.querySelectorAll<HTMLElement>('#hud-rally-avatars .rally-avatar'));
  private elRallyFlash = document.getElementById('rally-flash-overlay');
  private elCrewCount = document.getElementById('hud-crew-count')!;
  private elCrewBadges = Array.from(document.querySelectorAll<HTMLElement>('#hud-crew-grid .crew-badge'));
  private elRadioPanel = document.getElementById('hud-radio-panel');
  private elRadioChannel = document.getElementById('hud-radio-channel');
  private elRadio = document.getElementById('hud-radio')!;
  private elRadioPrev = document.getElementById('hud-radio-prev');
  private elHighscores = document.getElementById('hud-highscores')!;
  private elCallout = document.getElementById('callout-banner')!;
  private elCalloutTitle = document.getElementById('callout-title')!;
  private elCalloutSub = document.getElementById('callout-sub')!;
  private elSkillshotGauge = document.getElementById('skillshot-gauge');
  private elSkillshotFill = document.getElementById('skillshot-fill');
  private elSkillshotNeedle = document.getElementById('skillshot-needle');
  private elSkillshotPct = document.getElementById('skillshot-pct');
  private elSkillshotStatus = document.getElementById('skillshot-status');
  private elTitleModal = document.getElementById('title-modal')!;
  private elGameoverModal = document.getElementById('gameover-modal')!;
  private elGoKicker = document.getElementById('go-kicker');
  private elGoTitle = document.getElementById('go-title');
  private elGoScore = document.getElementById('go-score')!;
  private elGoCity = document.getElementById('go-city')!;
  private elBtnAudio = document.getElementById('btn-audio')!;
  private elBtnCamera = document.getElementById('btn-camera');
  private elBtnMurals = document.getElementById('btn-murals')!;
  private elBtnClearMurals = document.getElementById('btn-clear-murals')!;
  private elCamViewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cam-view]'));
  private elBtnCamReset = document.getElementById('btn-cam-reset');
  private elBtnVoToggle = document.getElementById('btn-vo-toggle');
  private elStoryIntro = document.getElementById('story-intro-overlay');
  private elIntroFrame = document.getElementById('intro-frame');
  private elBtnIntroSkip = document.getElementById('btn-intro-skip');
  private elIntroCaption = document.getElementById('intro-caption');
  private elIntroBeats = Array.from(document.querySelectorAll<HTMLElement>('#story-intro-overlay .intro-beat'));
  private elIntroPips = Array.from(document.querySelectorAll<HTMLElement>('#intro-pips .intro-pip'));

  private introActive = false;
  private introTimer = 0;
  private introBeatIndex = -1;
  private readonly INTRO_BEAT_DURATION = 2.4;
  private readonly INTRO_CAPTIONS = [
    'Connected women across cities. Mutual aid on lock.',
    'Always one signal call—and one portal—away.',
    'Clear each city mission to open the City Gate.',
    'Link all 8 cities to ignite EVERY BLOCK LIT!',
  ];

  private resizeHandler: () => void;
  private keydownHandler: (e: KeyboardEvent) => void;
  private keyupHandler: (e: KeyboardEvent) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.audio = new AudioManager(false);
    this.voiceover = new VoiceoverManager(true, false, (role) => {
      if (role === 'warden' || role === 'concern') {
        this.audio.playRedAlertCue();
      } else {
        this.audio.playRadioSquelch(role === 'crew' ? 'crew' : role === 'hero' ? 'city' : 'incoming');
      }
    });

    this.physicsEngine = new PinballPhysics({
      onBumperHit: (bumper) => {
        const city = this.getCurrentCity();
        let bumperMult = 1;
        if (city.variation.kind === 'bumper_ramp') {
          this.bumperPowerLevel = Math.min(5, this.bumperPowerLevel + 1);
          this.physicsEngine.bumperImpulseBoost = (this.bumperPowerLevel - 1) * 42;
          bumperMult = this.bumperPowerLevel;
          if (this.bumperPowerLevel === 5) {
            this.showCallout('MAX BASS JET BUMPERS (5X)!', 'SWEET AUBURN SOUND SYSTEM AT PEAK POWER!');
          }
        } else if (city.variation.kind === 'heat_surge') {
          bumperMult = 1 + Math.max(0, (this.cityTemp - 78) / 34);
        } else if (city.variation.kind === 'solar_overdrive' && this.solarOverdriveTimer > 0) {
          bumperMult = 2;
        }
        this.addScore(Math.round(1200 * bumperMult));
        this.audio.playSfx('bumper', 0.08);
        this.table3d.spawnSparks(
          bumper.x,
          bumper.y,
          this.crimsonSwarmActive
            ? 0xff1e2d
            : city.variation.kind === 'bumper_ramp' && this.bumperPowerLevel >= 4
              ? 0xd04aff
              : city.primaryColor,
          10 + (this.bumperPowerLevel - 1) * 2,
        );
        this.table3d.triggerShake(0.1 + (this.bumperPowerLevel - 1) * 0.025, 0.08);
        if (city.challengeType === 'rent_party') {
          this.advanceCityChallenge(1, `SOUND SYSTEM LVL ${this.bumperPowerLevel}!`);
        }
      },
      onWallTrapdoorEnter: (td) => {
        const bonus = td.id === 'mde_cable' ? 14000 : 12000;
        this.addScore(bonus);
        this.suppliesCarried += 1;
        this.audio.playSfx('city_switch', 0.04);
        this.table3d.spawnSparks(td.x, td.y, td.color, 22);
        this.table3d.spawnSparks(td.exitX, td.exitY, td.color, 24);
        this.table3d.triggerShake(0.22, 0.16);
        this.table3d.exciteTaggers(2.0);
        this.showCallout(`${td.label} WARP! +${(bonus * this.multiplier).toLocaleString()}`, 'SECRET WALL PORTAL SHORTCUT · +1 SUPPLY!');
        this.pushSignalFeed(
          `${this.getCurrentCity().name} // ${td.label} opened a secret wall shortcut! (+${bonus.toLocaleString()})`,
          'city',
          'WALL TRAPDOOR',
        );
        const city = this.getCurrentCity();
        if (city.challengeType === 'flood' || city.challengeType === 'disappearing_wall') {
          this.advanceCityChallenge(1, td.label);
        }
      },
      onSlingshotHit: (_side, x, y) => {
        this.addScore(650);
        this.audio.playSfx('slingshot', 0.06);
        this.table3d.spawnSparks(
          x,
          y,
          this.crimsonSwarmActive ? 0xff1e2d : this.getCurrentCity().secondaryColor,
          8,
        );
      },
      onTargetHit: (target) => {
        this.handleTargetHit(target);
      },
      onSprayCanHit: () => {
        this.addScore(2500);
        this.portalCharge = Math.min(PORTAL_CHARGE_MAX, this.portalCharge + 2);
        this.audio.playSfx('spray_can', 0.05);
        this.table3d.spawnSparks(SPRAY_CAN_POS.x, SPRAY_CAN_POS.y, 0xffd24c, 16);
        this.activateGoldSpraycanMode(16, true);
        this.registerFlowShot('spray_can', 'SPRAY CAN');
        const clearedAlert = this.checkRedAlertTargetHit('spray_can');
        if (!clearedAlert) {
          if (this.portalCharge >= PORTAL_CHARGE_MAX) {
            this.showCallout(
              `PORTAL OPEN → ${this.getNextCity().name}!`,
              'GOLD SPRAYCAN LIVE · SHOOT PORTAL TO JUMP CITIES!',
            );
          } else {
            this.showCallout('GOLD SPRAYCAN MODE!', '16s FLIPPER SPARKS · MURAL +1 · PORTAL CHARGED!');
          }
        }
        this.advanceCollaborativeMural('SPRAY CAN');
      },
      onPortalEnter: () => {
        this.handlePortalEnter();
      },
      onRampEnter: (side) => {
        this.audio.playRampClimb(side);
      },
      onRampWallWarp: (side) => {
        const entry = side === 'left' ? RAMP_WALL_PORTALS.leftEntry : RAMP_WALL_PORTALS.rightEntry;
        const exit = side === 'left' ? RAMP_WALL_PORTALS.leftExitOnRightWall : RAMP_WALL_PORTALS.rightExitOnLeftWall;
        this.audio.playWallPortalWarp(side);
        this.table3d.spawnSparks(entry.x, entry.y, entry.color, 16);
        this.table3d.spawnSparks(exit.x, exit.y, exit.color, 18);
        this.table3d.triggerShake(0.14, 0.12);
        this.pushSignalFeed(
          `WALL PORTAL WARP // Ball pierced ${side === 'left' ? 'Back-Left → Right Wall' : 'Back-Right → Left Wall'} portal!`,
          'incoming',
          'WALL PORTAL',
        );
      },
      onRampComplete: (side) => {
        this.handleRampComplete(side);
      },
      onSubwayEnter: (side) => {
        const entry = side === 'left' ? SUBWAY_LEFT_ENTRY : SUBWAY_RIGHT_ENTRY;
        this.audio.playSubwayWhoosh(side);
        this.table3d.spawnSparks(entry.x, entry.y, 0x3ef2a8, 12);
        this.table3d.triggerShake(0.14, 0.12);
      },
      onSubwayExit: (side, destination, ball) => {
        this.subwayGetaways += 1;
        this.audio.playSubwayExit(side, destination);
        const getawayBonus = this.isRedAlertActive() || this.multiballActive ? 20000 : 10000;
        this.addScore(getawayBonus);
        this.shieldCharge = Math.min(100, this.shieldCharge + 15);
        if (this.shieldCharge >= 100 && this.physicsEngine.shieldActiveTimer <= 0) {
          this.activateSafeZoneShield();
        }
        this.ballSaveTimer = Math.max(this.ballSaveTimer, 3.0);
        this.registerFlowShot('subway_getaway', 'SUBWAY GETAWAY');
        this.table3d.spawnSparks(ball.x, ball.y, 0x3ef2a8, 14);
        this.table3d.triggerShake(0.16, 0.12);
        const destLabel = destination === 'inlane' ? 'LEFT INLANE FEED' : 'UPPER ORBIT ESCAPE';
        this.showCallout(
          `SUBWAY GETAWAY! +${(getawayBonus * this.multiplier).toLocaleString()}`,
          `${destLabel} · +15% SHIELD · 3s SAVE!`,
        );
        this.pushSignalFeed(
          `SUBWAY EXPRESS // Underground getaway to ${destLabel}! (+${getawayBonus.toLocaleString()})`,
          'incoming',
          'SUBWAY GETAWAY',
        );
        this.hudDirty = true;
      },
      onRollover: (lane) => {
        this.handleRollover(lane);
      },
      onOrbitPass: (side, _ball, speed) => {
        this.handleOrbitPass(side, speed);
      },
      onSpinnerTick: (vel) => {
        this.addScore(450);
        this.audio.playDjScratch(Math.min(1.4, vel / 28));
        this.table3d.spawnSparks(LEFT_ORBIT_SPINNER.x, LEFT_ORBIT_SPINNER.y, 0x4ae6d8, 3);
      },
      onUpperSecretHit: () => {
        this.handleUpperSecretHit();
      },
      onTowerVaultEnter: () => {
        this.handleTowerVaultEnter();
      },
      onBallHoldStart: (zone) => {
        this.handleBallHoldStart(zone);
      },
      onBallHoldRelease: (zone, ball) => {
        this.handleBallHoldRelease(zone, ball);
      },
      onKickbackFire: () => {
        this.addScore(3500);
        this.audio.playSfx('shield_bounce', 0.05);
        this.table3d.spawnSparks(LEFT_KICKBACK_POS.x, LEFT_KICKBACK_POS.y, 0x3ef2a8, 18);
        this.table3d.triggerShake(0.22, 0.14);
        this.showCallout('DANCER KICKBACK SAVE!', 'BALL BLASTED BACK INTO LEFT ORBIT!');
      },
      onShieldBounce: (ball) => {
        this.addScore(1500);
        this.audio.playSfx('shield_bounce', 0.05);
        this.table3d.spawnSparks(ball.x, ball.y, 0xf4c762, 12);
        this.showCallout('SAFE ZONE SAVE!', 'BREAKER BARRIER DEFLECTED DRAIN');
      },
      onBallDrain: () => {
        this.handleBallDrain();
      },
      onLaunch: (power, inSweetSpot) => {
        this.audio.playSfx('spray_can', 0.04);
        this.audio.playSfx('plunger', 0.04);
        this.table3d.spawnSparks(492, 818, this.getCurrentCity().accentColor, 14);
        if (inSweetSpot) {
          const pct = Math.round(power * 100);
          this.showCallout('SPRAY-CAN SKILLSHOT!', `${pct}% POWER — AIMING FOR PULSING 'O' LANE!`);
        } else {
          this.hideCallout();
        }
      },
      onFlipperHit: (side, x, y, strength, isSwingingUp) => {
        if (this.goldSpraycanTimer <= 0) return;
        // Occasional explosive gold-and-amber spark burst (~45% on strong timed swings, ~38% on normal swings, ~22% on passive deflects)
        const chance = isSwingingUp ? (strength > 260 ? 0.45 : 0.38) : 0.22;
        if (Math.random() < chance) {
          const intensity = Math.min(1.45, Math.max(0.75, strength / 300));
          this.fireGoldFlipperSparkBurst(side, x, y, intensity);
        }
      },
    });

    this.table3d = new PinballTable3D(canvas, this.physicsEngine, this.getCurrentCity());

    this.resizeHandler = () => {
      this.table3d.resize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', this.resizeHandler);

    this.keydownHandler = (e: KeyboardEvent) => this.onKeyDown(e);
    this.keyupHandler = (e: KeyboardEvent) => this.onKeyUp(e);
    window.addEventListener('keydown', this.keydownHandler);
    window.addEventListener('keyup', this.keyupHandler);

    this.bindUiControls();
    this.applyCityCssTheme(this.getCurrentCity());
    this.audio.setCityBeat(this.getCurrentCity().beat);
    this.audio.setCityAmbience(this.getCurrentCity().id);
    this.renderHighScores();
    this.syncHud();

    loadSaveData().then((data) => {
      this.saveData = data;
      this.audio.setMuted(data.muted);
      this.voiceover.setMuted(data.muted);
      this.voiceover.setEnabled(data.voEnabled !== false);
      this.syncAudioButton();
      this.syncVoButton();
      this.syncMuralsButton();
      this.renderHighScores();
    });
    registerAutoSave(() => this.saveData);

    this.physicsEngine.spawnBallInShooter();
    this.startLoop();
  }

  public isRedAlertActive(): boolean {
    return this.screenState === 'playing' && this.activeRedAlert !== null && this.activeRedAlert.remaining > 0;
  }

  public triggerRedAlert(
    duration = 18,
    reason: RedAlertReason = 'warden_sweep',
    explicitTargetId?: RedAlertTargetId,
  ): void {
    if (this.screenState !== 'playing') return;

    let targetId: RedAlertTargetId;
    if (explicitTargetId && RED_ALERT_TARGETS[explicitTargetId]) {
      targetId = explicitTargetId;
    } else if (reason === 'buff_crew') {
      const spot = this.getActiveMovingShotSpot();
      const spotId = spot?.id as RedAlertTargetId | undefined;
      targetId = spotId && RED_ALERT_TARGETS[spotId] ? spotId : 'portal';
    } else if (reason === 'heatwave_surge') {
      targetId = this.redAlertTargetCycle % 2 === 0 ? 'left_ramp' : 'right_ramp';
      this.redAlertTargetCycle += 1;
    } else if (reason === 'warden_sweep') {
      targetId = this.suppliesCarried > 0 ? 'community_fridge' : 'tower_vault';
    } else {
      targetId = PERIODIC_EMERGENCY_TARGETS[this.redAlertTargetCycle % PERIODIC_EMERGENCY_TARGETS.length];
      this.redAlertTargetCycle += 1;
    }

    const targetSpec = RED_ALERT_TARGETS[targetId];
    const titleMap: Record<RedAlertReason, string> = {
      warden_sweep: 'WARDEN SECURITY SWEEP',
      buff_crew: 'BUFF-CREW MURAL RACE',
      heatwave_surge: 'HEATWAVE GRID EMERGENCY',
      city_emergency: 'CITY EMERGENCY CALL',
      feature_finale: `${this.getCurrentCity().shortCode} FEATURE FINALE`,
      multiball_ready: 'MULTIBALL LOCK EMERGENCY',
    };
    const clampedDuration = Math.max(12, Math.min(24, duration));
    const title = titleMap[reason];

    this.activeRedAlert = {
      reason,
      title,
      targetId,
      targetLabel: targetSpec.label,
      x: targetSpec.x,
      y: targetSpec.y,
      remaining: clampedDuration,
      duration: clampedDuration,
      rewardBonus: 25000,
    };
    this.redAlertTimer = clampedDuration;
    this.redAlertCooldown = 36;

    this.audio.playRedAlertCue();
    this.audio.playCivicSfx('police_station');
    this.table3d.triggerShake(0.24, 0.22);
    this.table3d.spawnSparks(targetSpec.x, targetSpec.y, 0xff1e2d, 22);
    this.showCallout(
      `RED ALERT // ${title}!`,
      `HIT ${targetSpec.label} IN ${Math.round(clampedDuration)}s FOR +25K & BALL SAVE!`,
    );
    this.pushSignalFeed(
      `RED ALERT // ${title}: Ambulance dispatched! Hit ${targetSpec.label} before the ${Math.round(clampedDuration)}s timer expires!`,
      'alert',
      `RED ALERT // ${Math.round(clampedDuration)}s`,
    );
    this.voiceover.speakRedAlert(reason);
    this.syncHud();
  }

  public getCityVariationStatusText(): string {
    const city = this.getCurrentCity();
    switch (city.variation.kind) {
      case 'heat_surge': {
        const mult = (1 + Math.max(0, (this.cityTemp - 78) / 34)).toFixed(1);
        return `${Math.round(this.cityTemp)}°F · ${mult}X`;
      }
      case 'solar_overdrive':
        return this.solarOverdriveTimer > 0
          ? `OVERDRIVE ${this.solarOverdriveTimer.toFixed(1)}s`
          : `SOLAR ${Math.round(this.solarCharge)}%`;
      case 'bumper_ramp':
        return this.bumperPowerLevel >= 5 ? 'MAX BASS 5X!' : `BASS LVL ${this.bumperPowerLevel}/5`;
      case 'wall_trapdoor':
        return city.variation.trapdoor ? `${city.variation.trapdoor.side.toUpperCase()} OPEN` : 'PORTAL OPEN';
      case 'transit_express':
        return this.transitTransferTimer > 0 ? 'TRANSFER +10K!' : '2X LOOPS & RAMPS';
      default:
        return city.variation.shortLabel;
    }
  }

  public getStoryLightingMode(): string {
    if (this.isRedAlertActive()) return 'red_alert';
    if (this.isSignalRallyActive()) return 'signal_rally';
    if (this.physicsEngine.shieldActiveTimer > 0) return 'shield_safe';
    const city = this.getCurrentCity();
    if (city.variation.kind === 'heat_surge' && this.cityTemp >= 84) return 'heat_surge';
    if (city.variation.kind === 'solar_overdrive' && this.solarOverdriveTimer > 0) return 'solar_overdrive';
    if (city.variation.kind === 'bumper_ramp' && this.bumperPowerLevel >= 2) return 'bumper_ramp';
    if (city.variation.kind === 'wall_trapdoor') return 'wall_trapdoor';
    if (city.variation.kind === 'transit_express') return 'transit_express';
    return 'normal';
  }

  public getCrowdsourceGoal(): number {
    return FAST_RALLY_CITIES.has(this.getCurrentCity().id) ? 3 : 4;
  }

  public isSignalRallyActive(): boolean {
    return this.screenState === 'playing' && this.activeSignalRally !== null && this.activeSignalRally.remaining > 0;
  }

  public resetRallyTargets(): void {
    this.ralliedOrganizers = [];
    this.crowdsourceMeter = 0;
    for (const t of this.physicsEngine.targets) {
      if (t.category === 'rally') {
        t.lit = false;
        t.cooldown = 0;
      }
    }
  }

  public hitRallyTargetById(id?: string): boolean {
    if (this.screenState !== 'playing') return false;
    const rallyTargets = this.physicsEngine.targets.filter((t) => t.category === 'rally');
    const target = id
      ? rallyTargets.find((t) => t.id === id && !t.lit)
      : rallyTargets.find((t) => !t.lit);
    if (!target) return false;
    target.flashTimer = 0.35;
    this.handleTargetHit(target);
    return true;
  }

  private triggerScreenFlash(kind: 'rally-hit' | 'rally-trigger' | 'rally-victory' | 'celebration'): void {
    const el = this.elRallyFlash;
    if (!el) return;
    el.classList.remove('flash-rally-hit', 'flash-rally-trigger', 'flash-rally-victory', 'flash-celebration');
    void el.offsetWidth; // Restart CSS animation cleanly
    el.classList.add(`flash-${kind}`);
  }

  private showRallyEpicOverlay(title: string, sub: string, _kicker = 'SIGNAL APP CROWDSOURCE FULL', victory = false): void {
    this.elCalloutTitle.textContent = title;
    this.elCalloutSub.textContent = sub;
    this.elCallout.classList.remove('epic', 'victory');
    void this.elCallout.offsetWidth;
    this.elCallout.classList.add('visible', 'epic');
    if (victory) this.elCallout.classList.add('victory');
    this.calloutTimer = 3.6;
  }

  private clearRallyOverlays(): void {
    if (this.elRallyFlash) {
      this.elRallyFlash.classList.remove('flash-rally-hit', 'flash-rally-trigger', 'flash-rally-victory', 'flash-celebration');
    }
    this.elCallout.classList.remove('epic', 'victory');
  }

  public launchSignalRallyMode(duration = SIGNAL_RALLY_DURATION, triggerOrigin?: { x: number; y: number }): void {
    if (this.screenState !== 'playing') return;
    const city = this.getCurrentCity();
    const clampedDur = Math.max(25, Math.min(35, duration));
    const missionName = SIGNAL_RALLY_MISSIONS[city.id] ?? `${city.name} CREW RALLY`;
    const origin = triggerOrigin ?? { x: 245, y: 418 };

    // Clear competing Red Alert banner so the Signal App Rally banner stays front & center
    if (this.activeRedAlert) {
      this.activeRedAlert = null;
      this.redAlertTimer = 0;
    }

    const litShots: CrewAssistShotId[] = CREW_ASSIST_SPOTS.map((s) => s.id);
    this.activeSignalRally = {
      missionName,
      cityName: city.name,
      remaining: clampedDur,
      duration: clampedDur,
      progress: 0,
      goal: SIGNAL_RALLY_SHOT_GOAL,
      litShots,
      completedShots: [],
    };
    this.ballSaveTimer = Math.max(this.ballSaveTimer, 10);

    // Epic Rally Trigger Juice: screen flash, snappy camera shake, radiating particle bursts & bold glowing overlay!
    this.audio.playSfx('multiball', 0.04);
    this.triggerScreenFlash('rally-trigger');
    this.showRallyEpicOverlay(
      'SIGNAL RALLY LIVE!',
      `HIT LIT CREW SHOTS! · ${missionName}`,
      '⚡ SIGNAL APP CROWDSOURCE FULL ⚡',
      false,
    );
    this.table3d.triggerShake(0.36, 0.28);
    this.table3d.exciteStreetBird(3.2);
    this.table3d.exciteTaggers(3.2);
    this.table3d.spawnRallyEpicBurst(origin.x, origin.y);

    this.pushSignalFeed(
      `SIGNAL RALLY LIVE // ${missionName}! Hit ${SIGNAL_RALLY_SHOT_GOAL} lit Ramps, Orbits, Murals or City Gate in ${Math.round(clampedDur)}s!`,
      'crew',
      `RALLY // ${Math.round(clampedDur)}s`,
    );
    this.voiceover.speakRallyStart();
    this.syncHud();
  }

  public checkCrewAssistShot(shotId: CrewAssistShotId): boolean {
    if (!this.activeSignalRally || this.activeSignalRally.remaining <= 0) return false;
    const rally = this.activeSignalRally;
    if (!rally.litShots.includes(shotId) || rally.completedShots.includes(shotId)) {
      return false;
    }

    rally.completedShots.push(shotId);
    rally.progress = rally.completedShots.length;
    const spot = CREW_ASSIST_SPOTS.find((s) => s.id === shotId);
    const assistBonus = 8500;
    this.addScore(assistBonus);
    this.audio.playSfx('comm_relay', 0.04);
    if (spot) {
      this.table3d.spawnSparks(spot.x, spot.y, 0x3ef2a8, 22);
      this.table3d.spawnSparks(spot.x, spot.y, 0xffd24c, 14);
      this.table3d.spawnShockRing(spot.x, spot.y, 0x3ef2a8, 3.8, 0.36);
    }
    this.table3d.triggerShake(0.2, 0.14);

    if (rally.progress >= rally.goal) {
      this.completeSignalRallyVictory();
      return true;
    }

    const left = rally.goal - rally.progress;
    this.showCallout(
      `CREW ASSIST ${rally.progress} / ${rally.goal}! +${(assistBonus * this.multiplier).toLocaleString()}`,
      `${spot?.label ?? 'SHOT'} LINKED · ${left} MORE LIT SHOT${left === 1 ? '' : 'S'} FOR VICTORY!`,
    );
    this.pushSignalFeed(
      `SIGNAL RALLY (${rally.progress}/${rally.goal}) // ${spot?.label ?? 'Crew Assist'} linked with ${rally.remaining.toFixed(1)}s left!`,
      'crew',
      `RALLY // ${rally.progress}/${rally.goal}`,
    );
    this.syncHud();
    return true;
  }

  public hitCrewAssistShot(shotId?: CrewAssistShotId): boolean {
    if (!this.activeSignalRally) return false;
    const targetShot =
      shotId ??
      this.activeSignalRally.litShots.find((s) => !this.activeSignalRally!.completedShots.includes(s));
    if (!targetShot) return false;
    return this.checkCrewAssistShot(targetShot);
  }

  private completeSignalRallyVictory(): void {
    const rally = this.activeSignalRally;
    if (!rally) return;
    const speedBonus = Math.round(rally.remaining * 1000);
    const baseBonus = 40000 + speedBonus;
    const displayedTotal = Math.round(
      baseBonus * this.multiplier * (this.isInFlowState() ? 1.5 : 1.0) * (this.wizardModeActive ? 3.0 : 1.0),
    );

    this.activeSignalRally = null;
    this.signalRallyVictories += 1;
    this.addScore(baseBonus);
    this.ballSaveTimer = Math.max(this.ballSaveTimer, 10);
    this.suppliesCarried += 2;
    this.resetRallyTargets();

    this.audio.playSfx('multiball', 0.04);
    this.audio.playCelebrationSfx('city_clear');
    this.triggerScreenFlash('rally-victory');
    this.showRallyEpicOverlay(
      'COMMUNITY VICTORY!',
      `${rally.missionName} CLEARED · +${displayedTotal.toLocaleString()}!`,
      '⚡ SIGNAL RALLY COMPLETE ⚡',
      true,
    );
    this.table3d.triggerShake(0.34, 0.26);
    this.table3d.exciteStreetBird(3.5);
    this.table3d.exciteTaggers(3.5);
    this.table3d.spawnRallyEpicBurst(245, 418);
    this.table3d.triggerCelebration('city_clear');

    // Instant boost to the City Mission, Collaborative Mural, and City Gate!
    this.advanceCityChallenge(2, 'SIGNAL RALLY VICTORY');
    this.advanceCollaborativeMural('SIGNAL RALLY');
    this.chargeCityGate(1, 'SIGNAL RALLY');

    this.pushSignalFeed(
      'COMMUNITY VICTORY // Crew is rallied! Block secured! City mission & mural boosted!',
      'city',
      'SIGNAL // VICTORY',
    );
    this.voiceover.speakRallyVictory();
    this.syncHud();
  }

  private expireSignalRally(): void {
    const rally = this.activeSignalRally;
    if (!rally) return;
    const partialBonus = rally.progress * 5000;
    this.activeSignalRally = null;
    if (partialBonus > 0) {
      this.addScore(partialBonus);
    }
    this.resetRallyTargets();
    this.showCallout(
      'SIGNAL RALLY ENDED',
      partialBonus > 0
        ? `+${partialBonus.toLocaleString()} PARTIAL ASSIST · HIT RALLY TARGETS TO REGROUP!`
        : 'HIT CRIMSON RALLY TARGETS TO REGROUP THE CREW!',
    );
    this.pushSignalFeed(
      `SIGNAL RALLY OVER // ${rally.progress}/${rally.goal} assists linked — pop-up rally targets reset!`,
      'incoming',
      `CH-${String(this.cityIndex + 1).padStart(2, '0')} // ${this.getCurrentCity().name}`,
    );
    this.syncHud();
  }

  public checkRedAlertTargetHit(hitTargetId: RedAlertTargetId): boolean {
    if (!this.activeRedAlert || this.activeRedAlert.targetId !== hitTargetId) {
      return false;
    }

    const alert = this.activeRedAlert;
    const speedBonus = Math.round(alert.remaining * 1000);
    const baseReward = alert.rewardBonus + speedBonus;
    const totalDisplayed = Math.round(
      baseReward * this.multiplier * (this.isInFlowState() ? 1.5 : 1.0) * (this.wizardModeActive ? 3.0 : 1.0),
    );

    this.activeRedAlert = null;
    this.redAlertTimer = 0;
    this.redAlertClears += 1;
    this.redAlertCooldown = 36;

    this.addScore(baseReward);
    this.ballSaveTimer = Math.max(this.ballSaveTimer, 8);
    this.suppliesCarried += 1;
    if (this.physicsEngine.shieldActiveTimer <= 0) {
      this.shieldCharge = Math.min(100, this.shieldCharge + 35);
      if (this.shieldCharge >= 100) {
        this.activateSafeZoneShield();
      }
    }

    this.audio.playSfx('multiball', 0.04);
    this.table3d.triggerShake(0.26, 0.2);
    this.table3d.exciteStreetBird(2.6);
    this.table3d.spawnSparks(alert.x, alert.y, 0x3ef2a8, 28);
    this.table3d.spawnSparks(alert.x, alert.y, 0xffd24c, 18);

    this.showCallout(
      `RED ALERT CLEARED! +${totalDisplayed.toLocaleString()}`,
      `${alert.targetLabel} SECURED · +8s BALL SAVE & SHIELD BOOST!`,
    );
    this.pushSignalFeed(
      `ALL CLEAR // ${alert.targetLabel} hit with ${alert.remaining.toFixed(1)}s left! +${totalDisplayed.toLocaleString()} & ambulance standing down.`,
      'incoming',
      'SIGNAL // ALL CLEAR',
    );
    this.syncHud();
    return true;
  }

  public hitActiveRedAlertTarget(): boolean {
    if (!this.activeRedAlert) return false;
    return this.checkRedAlertTargetHit(this.activeRedAlert.targetId);
  }

  private expireRedAlert(): void {
    if (!this.activeRedAlert) return;
    const missed = this.activeRedAlert;
    this.activeRedAlert = null;
    this.redAlertTimer = 0;
    this.redAlertCooldown = 34;
    this.showCallout('RED ALERT EXPIRED', `${missed.targetLabel} MISSED · LIGHTS STANDING DOWN`);
    this.pushSignalFeed(
      `RED ALERT OVER // ${missed.title} ended — ambulance lights & red neon returning to normal.`,
      'incoming',
      `CH-${String(this.cityIndex + 1).padStart(2, '0')} // ${this.getCurrentCity().name}`,
    );
    this.syncHud();
  }

  public setCameraView(mode: CameraViewMode): CameraViewMode {
    const next = this.table3d.setCameraMode(mode);
    this.syncCameraViewButtons();
    return next;
  }

  public cycleCameraView(): CameraViewMode {
    const next = this.table3d.cycleCameraMode();
    this.syncCameraViewButtons();
    return next;
  }

  public resetCameraView(): void {
    this.table3d.resetCameraOffsets();
    this.syncCameraViewButtons();
  }

  public toggleVoiceover(): boolean {
    this.audio.unlockAndStartBgm();
    this.voiceover.unlock();
    const enabled = this.voiceover.toggle();
    this.saveData.voEnabled = enabled;
    this.syncVoButton();
    persistSaveData(this.saveData);
    return enabled;
  }

  private syncAudioButton(): void {
    const muted = this.audio.isMuted();
    this.elBtnAudio.classList.toggle('muted', muted);
    this.elBtnAudio.title = muted ? 'Audio: OFF (M)' : 'Audio: ON (M)';
    this.elBtnAudio.setAttribute('aria-pressed', String(!muted));
  }

  private syncMuralsButton(): void {
    this.elBtnMurals.classList.toggle('off', !this.muralsVisible);
    this.elBtnMurals.title = this.muralsVisible ? 'Room Murals: ON' : 'Room Murals: OFF';
    this.elBtnMurals.setAttribute('aria-pressed', String(this.muralsVisible));
  }

  private syncVoButton(): void {
    if (!this.elBtnVoToggle) return;
    const on = this.voiceover.isEnabled() && !this.audio.isMuted();
    this.elBtnVoToggle.classList.toggle('muted', !on);
    this.elBtnVoToggle.title = on ? 'Voiceovers: ON (V)' : 'Voiceovers: OFF (V)';
    this.elBtnVoToggle.setAttribute('aria-pressed', String(on));
  }

  private syncCameraViewButtons(): void {
    const mode = this.table3d.cameraMode;
    const labelMap: Record<CameraViewMode, string> = {
      closeup: 'VIEW: PLAY',
      low: 'VIEW: LOW',
      wide: 'VIEW: WIDE',
      overhead: 'VIEW: TOP',
    };
    if (this.elBtnCamera) {
      this.elBtnCamera.textContent = labelMap[mode];
    }
    for (const btn of this.elCamViewBtns) {
      btn.classList.toggle('active', btn.dataset.camView === mode);
    }
    this.elBtnCamReset?.classList.toggle('has-offset', this.table3d.hasCameraOffsets());
  }

  public getCurrentCity(): CityConfig {
    return CITIES[this.cityIndex % CITIES.length];
  }

  public getNextCity(): CityConfig {
    return CITIES[(this.cityIndex + 1) % CITIES.length];
  }

  public isPortalOpen(): boolean {
    return this.portalCharge >= PORTAL_CHARGE_MAX || this.multiballActive;
  }

  public isInFlowState(): boolean {
    return this.flowCombo >= 3 && this.flowComboTimer > 0;
  }

  public getDeliverMultiplier(): number {
    return 1 + Math.floor(this.suppliesCarried / 2);
  }

  public getActiveMovingShotSpot(): { id: string; label: string; x: number; y: number } | null {
    if (this.getCurrentCity().challengeType !== 'disappearing_wall') return null;
    if (this.completedCities.has(this.getCurrentCity().id)) return null;
    return DISAPPEARING_WALL_SPOTS[this.movingShotIndex % DISAPPEARING_WALL_SPOTS.length];
  }

  private updateMusicStems(): void {
    if (this.multiballActive || this.wizardModeActive) {
      this.audio.setActiveStems(6);
      return;
    }
    const cloakLit = this.physicsEngine.rollovers.filter((r) => r.lit).length;
    const stems = 1 + Math.min(5, cloakLit + this.crewRecruited.length);
    this.audio.setActiveStems(stems);
  }

  private pushSignalFeed(
    msg: string,
    kind: 'incoming' | 'alert' | 'crew' | 'city' = 'incoming',
    channelTag?: string,
  ): void {
    const currentShown =
      this.customFeedTimer > 0 && this.customFeedMessage
        ? this.customFeedMessage
        : this.getCurrentCity().radioMessages[this.radioIdx % this.getCurrentCity().radioMessages.length];
    if (currentShown && currentShown !== msg) {
      this.prevFeedMessage = currentShown;
    }
    this.customFeedMessage = msg;
    this.customFeedTimer = 6.5;
    this.radioFlashTimer = 1.9;
    this.radioFlashKind = kind === 'alert' ? 'alert' : 'incoming';
    const city = this.getCurrentCity();
    const chNum = String(this.cityIndex + 1).padStart(2, '0');
    this.radioChannelLabel =
      channelTag ??
      (kind === 'alert'
        ? 'APEX ALERT // WARDEN'
        : kind === 'crew'
          ? `CREW COMMS // CH-${chNum}`
          : `CH-${chNum} // ${city.name}`);
    this.audio.playRadioSquelch(kind);
  }

  public isHandoffToastActive(): boolean {
    return this.handoffToastTimer > 0;
  }

  public getHandoffToastText(): string {
    return this.handoffToastTimer > 0
      ? `${this.handoffToastKicker} — ${this.handoffToastBody}`
      : '';
  }

  private showHandoffToast(fromCity: CityConfig, toCity: CityConfig, mode: 'victory' | 'advance'): void {
    const fromLead = fromCity.radioChatter.crewLead ?? 'CREW';
    const toLead = toCity.radioChatter.crewLead ?? 'CREW';
    if (mode === 'victory') {
      this.handoffToastKicker = `SIGNAL SWARM VICTORY // ${fromCity.shortCode} → ${toCity.shortCode}`;
      this.handoffToastBody = `${fromLead} & crew beaming ${fromCity.openSourceBlueprint} to ${toLead} in ${toCity.name} — every block rising together!`;
      this.handoffToastTimer = 6.8;
    } else {
      this.handoffToastKicker = `CREW GATHERING IN ${toCity.name} // ${fromCity.shortCode} → ${toCity.shortCode}`;
      this.handoffToastBody = `${fromLead} & ${toLead} linking up with ${fromCity.openSourceBlueprint} so ${toCity.name} thrives!`;
      this.handoffToastTimer = 6.0;
    }
    this.table3d.triggerPortalStoryPulse(1.9);
  }

  public previewCity(idx: number): void {
    this.audio.unlockAndStartBgm();
    this.voiceover.unlock();
    this.switchCity(idx, false, true);
  }

  private bindUiControls(): void {
    document.getElementById('btn-play')?.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.voiceover.unlock();
      this.audio.playSfx('click');
      this.startNewGame(true);
    });

    document.getElementById('btn-replay')?.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.voiceover.unlock();
      this.audio.playSfx('click');
      this.commitHighScore();
      this.startNewGame(false);
    });

    this.elBtnIntroSkip?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.playSfx('click');
      this.skipStoryIntro();
    });

    this.elIntroFrame?.addEventListener('click', () => {
      if (!this.introActive) return;
      this.audio.playSfx('click');
      this.advanceStoryIntroBeat();
    });

    this.elBtnCityPrev?.addEventListener('click', () => {
      this.previewCity(this.cityIndex - 1);
      (this.elBtnCityPrev as HTMLElement)?.blur();
    });

    this.elBtnCityNext?.addEventListener('click', () => {
      this.previewCity(this.cityIndex + 1);
      (this.elBtnCityNext as HTMLElement)?.blur();
    });

    this.elCitySelect?.addEventListener('change', () => {
      const idx = Number(this.elCitySelect?.value ?? '0');
      if (!Number.isNaN(idx)) {
        this.previewCity(idx);
      }
      this.elCitySelect?.blur();
    });

    this.elBtnAudio.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      this.voiceover.unlock();
      const muted = this.audio.toggleMute();
      this.voiceover.setMuted(muted);
      this.saveData.muted = muted;
      this.syncAudioButton();
      this.syncVoButton();
      persistSaveData(this.saveData);
      this.elBtnAudio.blur();
    });

    this.elBtnCamera?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.cycleCameraView();
      this.elBtnCamera?.blur();
    });

    // Sidebar Camera View Switcher buttons
    for (const btn of this.elCamViewBtns) {
      btn.addEventListener('click', () => {
        this.audio.unlockAndStartBgm();
        this.audio.playSfx('click');
        const mode = btn.dataset.camView as CameraViewMode | undefined;
        if (mode) this.setCameraView(mode);
        btn.blur();
      });
    }

    this.elBtnCamReset?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.resetCameraView();
      (this.elBtnCamReset as HTMLElement)?.blur();
    });

    this.elBtnVoToggle?.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.toggleVoiceover();
      (this.elBtnVoToggle as HTMLElement)?.blur();
    });

    // Interactive subtle camera control on the canvas: scroll to zoom, drag to tilt/orbit
    let camDragging = false;
    let lastDragX = 0;
    let lastDragY = 0;

    this.canvas.addEventListener(
      'wheel',
      (e: WheelEvent) => {
        e.preventDefault();
        this.table3d.adjustCamera(0, 0, e.deltaY * 0.0075);
        this.syncCameraViewButtons();
      },
      { passive: false },
    );

    this.canvas.addEventListener('pointerdown', (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 2) return;
      camDragging = true;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
    });

    window.addEventListener('pointermove', (e: PointerEvent) => {
      if (!camDragging) return;
      const dx = e.clientX - lastDragX;
      const dy = e.clientY - lastDragY;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      this.table3d.adjustCamera(-dx * 0.0038, dy * 0.0032, 0);
      this.syncCameraViewButtons();
    });

    const stopDrag = () => {
      camDragging = false;
    };
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);

    this.elBtnMurals.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.toggleMurals();
    });

    this.elBtnClearMurals.addEventListener('click', () => {
      this.audio.playSfx('click');
      this.clearMurals();
    });

    document.querySelectorAll<HTMLButtonElement>('.initial-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playSfx('click');
        const slot = Number(btn.dataset.slot ?? '0');
        const dir = Number(btn.dataset.dir ?? '1');
        this.initialsIndices[slot] = (this.initialsIndices[slot] + dir + ALPHABET.length) % ALPHABET.length;
        const el = document.getElementById(`init-${slot}`);
        if (el) el.textContent = ALPHABET[this.initialsIndices[slot]];
      });
    });

    const bindHold = (id: string, onDown: () => void, onUp: () => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      let activePointerId: number | null = null;
      const down = (e: PointerEvent) => {
        e.preventDefault();
        activePointerId = e.pointerId;
        el.setPointerCapture?.(e.pointerId);
        el.classList.add('pressed');
        onDown();
        this.audio.unlockAndStartBgm();
        this.voiceover.unlock();
      };
      const up = (e: PointerEvent) => {
        if (activePointerId !== null && e.pointerId !== activePointerId) return;
        e.preventDefault();
        activePointerId = null;
        el.classList.remove('pressed');
        onUp();
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    };

    bindHold('touch-left', () => this.pressFlipper('left', true), () => this.pressFlipper('left', false));
    bindHold('touch-right', () => this.pressFlipper('right', true), () => this.pressFlipper('right', false));
    bindHold(
      'touch-launch',
      () => {
        if (this.screenState === 'playing' && this.physicsEngine.hasBallInShooter()) {
          this.physicsEngine.plungerCharging = true;
        }
      },
      () => {
        if (this.screenState === 'playing') this.physicsEngine.releasePlunger();
      },
    );
    document.getElementById('touch-nudge')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlockAndStartBgm();
      this.voiceover.unlock();
      this.triggerNudge();
    });
  }

  public toggleMurals(): void {
    this.muralsVisible = !this.muralsVisible;
    this.table3d.setMuralsVisible(this.muralsVisible);
    this.syncMuralsButton();
  }

  public clearMurals(): void {
    this.table3d.clearMurals();
    this.muralsUnlocked = 0;
    this.pushSignalFeed('ROOM WALLS CLEARED // Ready for fresh street-art pieces.');
  }

  private onKeyDown(e: KeyboardEvent): void {
    const code = e.code;

    // Zero-latency fast path for flippers during active gameplay
    if (this.screenState === 'playing' && !this.introActive) {
      if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyZ' || code === 'ShiftLeft') {
        if (code === 'ArrowLeft') e.preventDefault();
        if (!e.repeat) {
          this.pressFlipper('left', true);
          this.audio.unlockAndStartBgm();
          this.voiceover.unlock();
        }
        return;
      }
      if (code === 'KeyD' || code === 'ArrowRight' || code === 'Slash' || code === 'ShiftRight') {
        if (code === 'ArrowRight') e.preventDefault();
        if (!e.repeat) {
          this.pressFlipper('right', true);
          this.audio.unlockAndStartBgm();
          this.voiceover.unlock();
        }
        return;
      }
    }

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'F1' ||
      code === 'F2' ||
      code === 'F3'
    ) {
      e.preventDefault();
    }

    if (this.introActive) {
      if (!e.repeat && ['Space', 'Enter', 'Escape'].includes(e.code)) {
        e.preventDefault();
        this.audio.playSfx('click');
        this.skipStoryIntro();
      }
      return;
    }

    // Quick City Preview & Camera View hotkeys work on both title and gameplay screens!
    if (!e.repeat && this.screenState !== 'gameover') {
      if (e.code >= 'Digit1' && e.code <= 'Digit8') {
        const idx = Number(e.code.slice(5)) - 1;
        this.previewCity(idx);
        return;
      }
      if (e.code === 'BracketLeft' || e.code === 'Comma') {
        this.previewCity(this.cityIndex - 1);
        return;
      }
      if (e.code === 'BracketRight' || e.code === 'Period') {
        this.previewCity(this.cityIndex + 1);
        return;
      }
      if (e.code === 'KeyC') {
        this.cycleCameraView();
        return;
      }
      if (e.code === 'F1') {
        this.setCameraView('closeup');
        return;
      }
      if (e.code === 'F2') {
        this.setCameraView('wide');
        return;
      }
      if (e.code === 'F3') {
        this.setCameraView('overhead');
        return;
      }
      if (e.code === 'F4') {
        this.setCameraView('low');
        return;
      }
      if (e.code === 'KeyR') {
        this.resetCameraView();
        return;
      }
      if (e.code === 'KeyV') {
        this.toggleVoiceover();
        return;
      }
    }

    // Subtle keyboard zoom/tilt controls
    if (this.screenState !== 'gameover') {
      if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        this.table3d.adjustCamera(0, 0, -1.0);
        this.syncCameraViewButtons();
        return;
      }
      if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        this.table3d.adjustCamera(0, 0, 1.0);
        this.syncCameraViewButtons();
        return;
      }
      if (e.code === 'KeyJ') {
        this.table3d.adjustCamera(-0.08, 0, 0);
        this.syncCameraViewButtons();
        return;
      }
      if (e.code === 'KeyL') {
        this.table3d.adjustCamera(0.08, 0, 0);
        this.syncCameraViewButtons();
        return;
      }
      if (e.code === 'KeyI') {
        this.table3d.adjustCamera(0, 0.06, 0);
        this.syncCameraViewButtons();
        return;
      }
      if (e.code === 'KeyK') {
        this.table3d.adjustCamera(0, -0.06, 0);
        this.syncCameraViewButtons();
        return;
      }
    }

    if (this.screenState === 'title') {
      if (e.code === 'Space' || e.code === 'Enter') {
        this.audio.unlockAndStartBgm();
        this.voiceover.unlock();
        this.startNewGame();
      }
      return;
    }

    if (this.screenState === 'gameover') {
      if (e.code === 'Enter') {
        this.commitHighScore();
        this.startNewGame();
      }
      return;
    }

    this.audio.unlockAndStartBgm();
    this.voiceover.unlock();

    if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'KeyZ' || e.code === 'ShiftLeft') {
      this.pressFlipper('left', true);
    } else if (e.code === 'KeyD' || e.code === 'ArrowRight' || e.code === 'Slash' || e.code === 'ShiftRight') {
      this.pressFlipper('right', true);
    } else if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') {
      if (this.physicsEngine.hasBallInShooter()) {
        this.physicsEngine.plungerCharging = true;
      }
    } else if (e.code === 'KeyW' || e.code === 'ArrowUp') {
      if (!e.repeat) this.triggerNudge();
    } else if (e.code === 'KeyM' && !e.repeat) {
      const muted = this.audio.toggleMute();
      this.voiceover.setMuted(muted);
      this.saveData.muted = muted;
      this.syncAudioButton();
      this.syncVoButton();
      persistSaveData(this.saveData);
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (this.screenState !== 'playing') return;

    if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'KeyZ' || e.code === 'ShiftLeft') {
      this.pressFlipper('left', false);
    } else if (e.code === 'KeyD' || e.code === 'ArrowRight' || e.code === 'Slash' || e.code === 'ShiftRight') {
      this.pressFlipper('right', false);
    } else if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') {
      this.physicsEngine.releasePlunger();
    }
  }

  private pollGamepad(): void {
    if (this.screenState !== 'playing' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads?.[0];
    if (!gp) return;

    const left = Boolean(gp.buttons[4]?.pressed || gp.buttons[6]?.pressed || gp.buttons[14]?.pressed);
    const right = Boolean(gp.buttons[5]?.pressed || gp.buttons[7]?.pressed || gp.buttons[15]?.pressed);
    const launch = Boolean(gp.buttons[0]?.pressed);
    const nudge = Boolean(gp.buttons[3]?.pressed);

    if (left !== this.prevGamepadState.left) this.pressFlipper('left', left);
    if (right !== this.prevGamepadState.right) this.pressFlipper('right', right);
    if (launch && !this.prevGamepadState.launch && this.physicsEngine.hasBallInShooter()) {
      this.physicsEngine.plungerCharging = true;
    } else if (!launch && this.prevGamepadState.launch) {
      this.physicsEngine.releasePlunger();
    }
    if (nudge && !this.prevGamepadState.nudge) this.triggerNudge();

    this.prevGamepadState = { left, right, launch, nudge };
  }

  private pressFlipper(side: 'left' | 'right', pressed: boolean): void {
    if (this.screenState !== 'playing') return;
    const changed = this.physicsEngine.setFlipper(side, pressed);
    if (changed) {
      this.audio.playSfx(pressed ? 'flipper_up' : 'flipper_down', 0.03);
      if (pressed && !this.physicsEngine.tilted) {
        this.physicsEngine.cycleRollovers(side === 'left' ? -1 : 1);
      }
    }
  }

  private triggerNudge(): void {
    if (this.screenState !== 'playing' || this.nudgeCooldown > 0 || this.physicsEngine.tilted) return;
    this.nudgeCooldown = 0.45;
    this.tiltWarnings += 1;
    this.audio.playSfx('nudge');
    this.table3d.triggerShake(0.3, 0.2);

    if (this.tiltWarnings >= 3) {
      this.physicsEngine.tilted = true;
      this.physicsEngine.setFlipper('left', false);
      this.physicsEngine.setFlipper('right', false);
      this.voiceover.speakWardenThreat('tilt');
      this.showCallout('TILT!', 'FLIPPERS LOCKED UNTIL NEXT BALL');
    } else {
      if (this.tiltWarnings >= 2) {
        this.voiceover.speakWardenThreat('tilt');
      }
      const dirX = (Math.random() - 0.5) * 1.4;
      this.physicsEngine.applyNudge(dirX, -1);
      this.showCallout(`NUDGE! (WARNING ${this.tiltWarnings}/3)`, 'CAREFUL — 3 WARNINGS = TILT');
    }
  }

  public startNewGame(playIntro = false): void {
    this.screenState = 'playing';
    this.score = 0;
    this.ballNumber = 1;
    this.maxBalls = 3;
    this.cityIndex = 0; // Oakland opener
    this.multiplier = 1;
    this.shieldCharge = 0;
    this.portalCharge = 0;
    this.multiballActive = false;
    this.crimsonSwarmActive = false;
    this.swarmJackpotMultiplier = 1;
    this.wizardModeActive = false;
    this.redAlertTimer = 0;
    this.activeRedAlert = null;
    this.redAlertClears = 0;
    this.redAlertCooldown = 26;
    this.heatwaveWarned = false;
    this.jackpotsScored = 0;
    this.skillshotCount = 0;
    this.subwayGetaways = 0;
    this.goldSpraycanTimer = 0;
    this.goldFlipperSparkCount = 0;
    this.tiltWarnings = 0;
    this.suppliesCarried = 0;
    this.deliverStreak = 0;
    this.wardensBounty = 25000;
    this.vaultLocks = 0;
    this.flowCombo = 0;
    this.flowComboTimer = 0;
    this.lastFlowShotId = '';
    this.crewRecruited = [];
    this.ballSaveTimer = 10; // Starting grace ball save!
    this.tagShotLit = false;
    this.completedCities.clear();
    this.handoffToastTimer = 0;
    this.cityTransitionPauseTimer = 0;
    this.paused = false;

    this.voiceover.resetForNewBall();
    this.physicsEngine.resetTable();
    this.physicsEngine.spawnBallInShooter();
    this.table3d.setWizardMode(false);
    this.table3d.setCrimsonSwarm(false);
    this.table3d.clearMurals();
    this.muralsUnlocked = 0;
    this.collabMuralStage = 0;
    this.collabMuralsCompleted = 0;
    this.collabMuralResetTimer = 0;
    this.cityGateCharge = 0;
    this.cityGateOpen = false;
    this.cityGatesOpenedCount = 0;
    this.ralliedOrganizers = [];
    this.crowdsourceMeter = 0;
    this.activeSignalRally = null;
    this.signalRallyVictories = 0;
    this.clearRallyOverlays();

    this.elTitleModal.classList.add('hidden');
    this.elGameoverModal.classList.add('hidden');

    const city = this.getCurrentCity();
    this.initCityChallenge(city);
    this.applyCityCssTheme(city);
    this.audio.setCityBeat(city.beat);
    this.audio.setCityAmbience(city.id);
    this.updateMusicStems();
    this.table3d.applyCityTheme(city, false, false);
    this.showCallout(
      `${city.name} // ${city.challengeName}`,
      `OPEN-SOURCE: ${city.openSourceBlueprint.toUpperCase()} · PULL PLUNGER FOR SKILLSHOT!`,
    );
    this.pushSignalFeed(city.radioChatter.challengeStart, 'city', `CH-01 // ${city.name}`);
    if (playIntro && this.elStoryIntro) {
      this.startStoryIntro();
    } else {
      this.introActive = false;
      this.elStoryIntro?.classList.add('hidden');
      this.voiceover.speakCityStart(city);
    }
    this.syncHud();
  }

  private startStoryIntro(): void {
    if (!this.elStoryIntro) return;
    this.introActive = true;
    this.introTimer = 0;
    this.introBeatIndex = -1;
    this.elStoryIntro.classList.remove('hidden');
    this.syncStoryIntroBeat(0);
  }

  private syncStoryIntroBeat(idx: number): void {
    if (idx === this.introBeatIndex) return;
    this.introBeatIndex = idx;
    this.elIntroBeats.forEach((el, i) => {
      el.classList.toggle('active', i === idx);
    });
    this.elIntroPips.forEach((pip, i) => {
      pip.classList.toggle('done', i < idx);
      pip.classList.toggle('active', i === idx);
    });
    if (this.elIntroCaption && this.INTRO_CAPTIONS[idx]) {
      this.elIntroCaption.textContent = this.INTRO_CAPTIONS[idx];
    }
  }

  private advanceStoryIntroBeat(): void {
    if (!this.introActive) return;
    const nextBeat = this.introBeatIndex + 1;
    if (nextBeat >= this.INTRO_CAPTIONS.length) {
      this.skipStoryIntro();
    } else {
      this.introTimer = nextBeat * this.INTRO_BEAT_DURATION;
      this.syncStoryIntroBeat(nextBeat);
    }
  }

  private updateStoryIntro(dt: number): void {
    if (!this.introActive) return;
    this.introTimer += dt;
    const totalDur = this.INTRO_CAPTIONS.length * this.INTRO_BEAT_DURATION;
    if (this.introTimer >= totalDur) {
      this.skipStoryIntro();
      return;
    }
    const beat = Math.min(this.INTRO_CAPTIONS.length - 1, Math.floor(this.introTimer / this.INTRO_BEAT_DURATION));
    this.syncStoryIntroBeat(beat);
  }

  public skipStoryIntro(): void {
    if (!this.introActive) return;
    this.introActive = false;
    this.introTimer = 0;
    this.elStoryIntro?.classList.add('hidden');
    this.table3d.triggerPortalStoryPulse(1.4);
    this.voiceover.speakCityStart(this.getCurrentCity());
    this.syncHud();
  }

  public getActiveHoldState(): ActiveHoldState | null {
    const held = this.physicsEngine.getHeldBall();
    if (!held || !held.holdZone) return null;
    const labelMap: Record<BallHoldZone, string> = {
      vault: 'TOWER VAULT LOCK HOLD',
      fridge: 'COMMUNITY FRIDGE HOLD',
      portal: 'PORTAL LOCK HOLD',
    };
    return {
      zone: held.holdZone,
      remaining: Number(Math.max(0, held.holdTimer).toFixed(2)),
      duration: held.holdDuration,
      x: held.holdX,
      y: held.holdY,
      label: labelMap[held.holdZone],
    };
  }

  private handleBallHoldStart(zone: BallHoldZone): void {
    this.audio.playSfx('comm_relay', 0.04);
    const color = zone === 'vault' ? 0xf4c95d : zone === 'fridge' ? 0x3ef2a8 : 0xff4c5b;
    const pos = zone === 'vault' ? TOWER_VAULT_POS : zone === 'fridge' ? COMMUNITY_FRIDGE_POS : PORTAL_POS;
    this.table3d.spawnSparks(pos.x, pos.y, color, 16);
    if (zone === 'vault') {
      this.pushSignalFeed('TOWER VAULT HOLD (2.0s) // Ball locked in Vault scoop — preparing release!', 'incoming', 'VAULT LOCK');
    } else if (zone === 'fridge') {
      this.pushSignalFeed('COMMUNITY FRIDGE HOLD (2.0s) // Banking mutual-aid supplies — stand by for kickout!', 'incoming', 'FRIDGE HOLD');
    } else {
      this.pushSignalFeed('PORTAL LOCK HOLD (2.0s) // Aligning city portal rift — stand by for kickout!', 'incoming', 'PORTAL LOCK');
    }
  }

  private handleBallHoldRelease(zone: BallHoldZone, ball: { x: number; y: number }): void {
    this.audio.playSfx('plunger', 0.04);
    this.audio.playHoldKickout(zone);
    const color = this.crimsonSwarmActive ? 0xff1e2d : zone === 'vault' ? 0xf4c95d : zone === 'fridge' ? 0x3ef2a8 : 0xff4c5b;
    this.table3d.spawnSparks(ball.x, ball.y, color, 20);
    this.table3d.triggerShake(0.14, 0.12);
  }

  private initCityChallenge(city: CityConfig): void {
    this.challengeProgress = 0;
    this.challengeTimer = city.challengeTimeLimit;
    this.heatwaveWarned = false;
    this.movingShotIndex = 0;
    this.movingShotTimer = 7.0;

    // Reset & apply city-specific playfield variations!
    this.cityTemp = city.variation.kind === 'heat_surge' ? 84 : 78;
    this.solarCharge = 0;
    this.solarOverdriveTimer = 0;
    this.bumperPowerLevel = 1;
    this.transitTransferTimer = 0;
    this.lastTransitKind = null;
    this.physicsEngine.bumperImpulseBoost = 0;
    this.physicsEngine.activeWallTrapdoor = city.variation.trapdoor ?? null;
    this.physicsEngine.applyCityGraffitiLayout(city.id);
  }

  private addScore(basePoints: number): void {
    if (this.physicsEngine.tilted) return;
    const flowBonusMult = this.isInFlowState() ? 1.5 : 1.0;
    const wizardMult = this.wizardModeActive ? 3.0 : 1.0;
    this.score += Math.round(basePoints * this.multiplier * flowBonusMult * wizardMult);
    if (this.score > this.saveData.bestScore) {
      this.saveData.bestScore = this.score;
    }
  }

  private registerFlowShot(shotId: string, label: string): void {
    const hasDj = this.crewRecruited.includes('dj');
    const step = hasDj ? 2 : 1;
    if (this.flowComboTimer > 0 && this.lastFlowShotId !== shotId) {
      this.flowCombo += step;
      const comboPts = 4500 * this.flowCombo * (hasDj ? 2 : 1);
      this.addScore(comboPts);
      if (this.flowCombo >= 3) {
        this.showCallout(
          `FLOW STATE ${this.flowCombo}X! · ${label}`,
          hasDj ? 'THE DJ DOUBLED COMBO! +50% TABLE SCORING!' : 'CONSECUTIVE FLOW CHAIN! +50% SCORING!',
        );
      }
    } else {
      this.flowCombo = Math.max(1, this.flowCombo);
    }
    this.lastFlowShotId = shotId;
    this.flowComboTimer = 7.5;
  }

  private checkDisappearingWallHit(spotId: string): void {
    const activeSpot = this.getActiveMovingShotSpot();
    if (!activeSpot || activeSpot.id !== spotId) return;
    this.movingShotIndex = (this.movingShotIndex + 1) % DISAPPEARING_WALL_SPOTS.length;
    this.movingShotTimer = 7.0;
    this.addScore(8000);
    this.table3d.spawnSparks(activeSpot.x, activeSpot.y, 0x3ef2a8, 22);
    this.advanceCityChallenge(1, `MURAL SAVED AT ${activeSpot.label}!`);
  }

  private getCityFinaleTarget(city: CityConfig): RedAlertTargetId {
    switch (city.challengeType) {
      case 'food_run':
        return 'left_orbit';
      case 'heatwave':
        return 'left_ramp';
      case 'rent_party':
        return 'upper_secret';
      case 'flood':
        return 'community_fridge';
      case 'disappearing_wall': {
        const spot = this.getActiveMovingShotSpot();
        const id = spot?.id as RedAlertTargetId | undefined;
        return id && RED_ALERT_TARGETS[id] ? id : 'portal';
      }
      default:
        return 'tower_vault';
    }
  }

  private advanceCityChallenge(amount: number, label: string): void {
    const city = this.getCurrentCity();
    if (this.completedCities.has(city.id)) return;

    this.challengeProgress = Math.min(city.challengeGoal, this.challengeProgress + amount);
    if (city.challengeTimeLimit > 0) {
      this.challengeTimer = Math.min(city.challengeTimeLimit, this.challengeTimer + 6);
    }

    if (this.challengeProgress >= city.challengeGoal) {
      this.completeCurrentChallenge();
    } else {
      // Every city triggers a timed Red Alert Feature Finale when 1 step away from completing the feature round!
      if (this.challengeProgress === city.challengeGoal - 1 && !this.isRedAlertActive()) {
        this.triggerRedAlert(16, 'feature_finale', this.getCityFinaleTarget(city));
      } else {
        this.pushSignalFeed(`${city.name} // ${label} (${this.challengeProgress}/${city.challengeGoal})`);
      }
    }
  }

  public completeCurrentChallenge(): void {
    const city = this.getCurrentCity();
    if (this.completedCities.has(city.id)) return;

    this.completedCities.add(city.id);
    this.challengeProgress = city.challengeGoal;
    this.addScore(25000);
    this.portalCharge = PORTAL_CHARGE_MAX;
    this.cityGateCharge = CITY_GATE_GOAL;
    this.cityGateOpen = true;
    this.audio.playSfx('multiball');
    this.table3d.triggerShake(0.28, 0.22);

    // Paint an evolving street-art mural on the surrounding city walls!
    this.muralsUnlocked = this.table3d.addChallengeMural(city, city.challengeName);

    // Recruit the next Crew artist!
    this.recruitNextCrew(true);

    const nextCity = this.getNextCity();
    this.showHandoffToast(city, nextCity, 'victory');

    if (this.completedCities.size >= CITIES.length && !this.wizardModeActive) {
      this.pushSignalFeed(
        city.radioChatter.victoryHandoff,
        'city',
        `VICTORY // ${city.shortCode} → GLOBAL`,
      );
      this.triggerWizardMode();
    } else {
      this.audio.playCelebrationSfx('city_clear');
      this.table3d.triggerCelebration('city_clear');
      this.triggerScreenFlash('celebration');
      this.showCallout(
        `PORTAL OPEN → ${nextCity.name}: SHOOT RIGHT ORBIT!`,
        `${city.name} MISSION CLEAR · SHOOT RIGHT ORBIT GATE OR BRICK PORTAL!`,
      );
      this.pushSignalFeed(
        city.radioChatter.victoryHandoff,
        'city',
        `VICTORY // ${city.shortCode} → ${nextCity.shortCode}`,
      );
      this.voiceover.speakHandoff(city, nextCity);
    }
    this.syncHud();
  }

  public recruitNextCrew(silent = false): void {
    const nextRole = CREW_ROLES.find((r) => !this.crewRecruited.includes(r.id));
    if (!nextRole) return;

    this.crewRecruited.push(nextRole.id);
    this.updateMusicStems();
    this.audio.playSfx('comm_relay', 0.04);

    // Apply artist role perk immediately!
    switch (nextRole.id) {
      case 'writer':
        this.tagShotLit = true;
        break;
      case 'dj':
        // Passive 2x Flow Combos
        break;
      case 'mc':
        this.ballSaveTimer = Math.max(this.ballSaveTimer, 12);
        break;
      case 'dancer':
        this.physicsEngine.kickbackLit = true;
        break;
      case 'producer':
        if (this.physicsEngine.balls.length < 4) {
          this.physicsEngine.spawnBallFromVault();
        }
        break;
      case 'photographer':
        this.maxBalls += 1;
        break;
    }

    const city = this.getCurrentCity();
    this.pushSignalFeed(
      `${city.radioChatter.crewRecruit} (${nextRole.name}: +${nextRole.stemName})`,
      'crew',
      `CREW // ${nextRole.shortName}`,
    );
    if (!silent) {
      this.showCallout(`CREW JOINED: ${nextRole.name}!`, `${nextRole.perkDesc} · +${nextRole.stemName} STEM`);
      this.voiceover.speakCrewRecruit(nextRole);
    }
  }

  public advanceCollaborativeMural(sourceLabel = 'MURAL TARGET'): void {
    // If a masterpiece is currently celebrating, start fresh on the next collaborative piece
    if (this.collabMuralStage >= COLLAB_MURAL_GOAL) {
      this.collabMuralStage = 0;
      this.collabMuralResetTimer = 0;
    }

    this.collabMuralStage = Math.min(COLLAB_MURAL_GOAL, this.collabMuralStage + 1);
    const city = this.getCurrentCity();
    this.table3d.triggerPortalStoryPulse(this.collabMuralStage >= COLLAB_MURAL_GOAL ? 1.85 : 1.05);

    if (this.collabMuralStage >= COLLAB_MURAL_GOAL) {
      this.collabMuralsCompleted += 1;
      this.collabMuralResetTimer = 4.0;
      const bonus = 25000;
      this.addScore(bonus);
      this.multiplier = Math.min(8, this.multiplier + 1);
      this.muralsUnlocked = this.table3d.addChallengeMural(city, `${city.shortCode} COLLAB MURAL #${this.collabMuralsCompleted}`);
      this.audio.playSfx('multiball', 0.04);
      this.audio.playCelebrationSfx('city_clear');
      this.triggerScreenFlash('celebration');
      this.table3d.triggerShake(0.26, 0.22);
      this.table3d.exciteStreetBird(3.2);
      this.table3d.spawnSparks(136, 544, 0x3ef2a8, 24);
      this.table3d.spawnSparks(352, 544, 0xffe047, 24);
      this.table3d.triggerCelebration('city_clear');
      this.showCallout(
        `COLLAB MURAL MASTERPIECE! +${(bonus * this.multiplier).toLocaleString()}`,
        `${city.name} WALL LIT · ${this.multiplier}X MULT · CITY GATE BOOSTED!`,
      );
      this.pushSignalFeed(
        `Block is lit! Drop ${city.name} photos straight to the Signal!`,
        'incoming',
        'SIGNAL // MURAL CREW',
      );
      this.voiceover.speakMuralStage(4);
      this.chargeCityGate(2, 'COLLAB MURAL');
    } else {
      const stageScores = [0, 3500, 5000, 7500];
      const stageBonus = stageScores[this.collabMuralStage] ?? 4000;
      this.addScore(stageBonus);
      this.audio.playSfx('spray_can', 0.05);
      this.table3d.exciteStreetBird(1.2);
      const stageMeta: Record<number, { title: string; sub: string; feed: string; channel: string }> = {
        1: {
          title: `COLLAB MURAL 1/${COLLAB_MURAL_GOAL} · CHALK SKETCH`,
          sub: `${sourceLabel} · +${stageBonus.toLocaleString()} · WILDSTYLE OUTLINE UP!`,
          feed: "Chalk grid's up! First mural layer is live!",
          channel: 'SIGNAL // MURAL CREW',
        },
        2: {
          title: `COLLAB MURAL 2/${COLLAB_MURAL_GOAL} · COLOR FILL`,
          sub: `${sourceLabel} · +${stageBonus.toLocaleString()} · AEROSOL COLOR LAYERS LIVE!`,
          feed: 'Copy, crew! Fresh cans landed. Fill those colors!',
          channel: 'SIGNAL // DISPATCH',
        },
        3: {
          title: `COLLAB MURAL 3/${COLLAB_MURAL_GOAL} · NEON SHINE`,
          sub: `${sourceLabel} · +${stageBonus.toLocaleString()} · 1 MORE HIT FOR MASTERPIECE!`,
          feed: 'Drips are glowing! One more hit finishes the wall!',
          channel: 'SIGNAL // NEIGHBORHOOD',
        },
      };
      const info = stageMeta[this.collabMuralStage];
      if (info) {
        this.showCallout(info.title, info.sub);
        this.pushSignalFeed(info.feed, 'incoming', info.channel);
      }
      this.voiceover.speakMuralStage(this.collabMuralStage);
    }
    this.syncHud();
  }

  public chargeCityGate(amount = 1, sourceLabel = 'GATE'): void {
    if (this.cityGateOpen) return;
    this.cityGateCharge = Math.min(CITY_GATE_GOAL, this.cityGateCharge + amount);
    if (this.cityGateCharge >= CITY_GATE_GOAL) {
      this.openCityGateNow(sourceLabel);
    }
  }

  public openCityGateNow(_sourceLabel = 'GATE'): void {
    if (this.cityGateOpen) return;
    this.cityGateCharge = CITY_GATE_GOAL;
    this.cityGateOpen = true;
    this.cityGatesOpenedCount += 1;
    const currCity = this.getCurrentCity();
    const nextCity = this.getNextCity();
    const lead = nextCity.radioChatter.crewLead ?? 'CREW';
    const dispatch =
      nextCity.radioChatter.portalOpenDispatch ??
      `${lead} // Signal's out! Portal to ${nextCity.name} is open—crimson crew, swarm through together!`;
    this.audio.playSfx('city_switch', 0.04);
    this.table3d.triggerShake(0.22, 0.18);
    this.table3d.exciteStreetBird(3.2);
    this.table3d.exciteTaggers(3.5);
    this.table3d.triggerPortalStoryPulse(2.0);
    this.table3d.spawnSparks(RIGHT_ORBIT_GATE.x, RIGHT_ORBIT_GATE.y, 0x3ef2a8, 28);
    this.table3d.spawnSparks(PORTAL_POS.x, PORTAL_POS.y, 0xf4c95d, 22);
    this.showCallout(
      `SIGNAL OUT · PORTAL OPEN → ${nextCity.name}!`,
      `${lead} CALLING CREW · SWARM RIGHT ORBIT OR BRICK PORTAL WITH ${currCity.openSourceBlueprint.toUpperCase()}!`,
    );
    this.pushSignalFeed(dispatch, 'city', `SIGNAL // ${nextCity.shortCode} PORTAL`);
    this.voiceover.speakSignalSwarm();
    this.syncHud();
  }

  public handleCityGateBreakthrough(): void {
    this.cityGateOpen = false;
    this.cityGateCharge = 0;
    const prevCity = this.getCurrentCity();
    const nextCity = this.getNextCity();
    const prevLead = prevCity.radioChatter.crewLead ?? 'CREW';
    const nextLead = nextCity.radioChatter.crewLead ?? 'CREW';
    const bonus = 18000;
    this.addScore(bonus);
    this.suppliesCarried += 2;
    this.audio.playSfx('multiball', 0.04);
    this.audio.playCelebrationSfx('portal_handoff');
    this.triggerScreenFlash('celebration');
    this.table3d.triggerShake(0.28, 0.24);
    this.table3d.exciteStreetBird(3.8);
    this.table3d.exciteTaggers(4.0);
    this.table3d.triggerPortalStoryPulse(2.2);
    this.table3d.spawnSparks(RIGHT_ORBIT_GATE.x, RIGHT_ORBIT_GATE.y, 0xffe047, 34);
    this.table3d.spawnSparks(PORTAL_POS.x, PORTAL_POS.y, 0xff2b3d, 26);
    this.table3d.triggerCelebration('portal_handoff');

    this.recruitNextCrew(true);
    this.handoffToastKicker = `CREW SWARMING THROUGH PORTAL // ${prevCity.shortCode} → ${nextCity.shortCode}`;
    this.handoffToastBody = `${prevLead} & crew linking up with ${nextLead} in ${nextCity.name} — sharing ${prevCity.openSourceBlueprint} so every block thrives!`;
    this.handoffToastTimer = 6.8;

    this.switchCity(undefined, true);
    this.showCallout(
      `CREW ARRIVED IN ${nextCity.name}!`,
      `+${(bonus * this.multiplier).toLocaleString()} · +2 SUPPLIES · ${prevCity.shortCode} & ${nextCity.shortCode} LINKED!`,
    );
    this.pushSignalFeed(
      nextCity.radioChatter.swarmWelcomeDispatch ??
        `${nextLead} // Whole crew's gathering in ${nextCity.name}! ${prevCity.openSourceBlueprint} just landed—let's thrive together!`,
      'city',
      `SWARM // ${nextCity.name}`,
    );
    this.voiceover.speakCityGateHandoff(prevCity, nextCity);
    this.syncHud();
  }

  private handleOrbitPass(side: 'left' | 'right', speed: number): void {
    const clearedAlert = this.checkRedAlertTargetHit(side === 'left' ? 'left_orbit' : 'right_orbit');
    const hitAssist = this.checkCrewAssistShot(side === 'left' ? 'left_orbit' : 'right_orbit');

    // Shooting through an OPEN City Gate on the Right Orbit triggers a City Gate Breakthrough!
    if (side === 'right' && this.cityGateOpen) {
      this.registerFlowShot('city_gate', 'CITY GATE');
      this.handleCityGateBreakthrough();
      return;
    }

    this.suppliesCarried += 1;
    const city = this.getCurrentCity();
    let orbitScore = 3200;
    if (city.variation.kind === 'solar_overdrive') {
      orbitScore += 1500;
      if (this.solarOverdriveTimer > 0) orbitScore *= 2;
      this.solarCharge = Math.min(100, this.solarCharge + 34);
      if (this.solarCharge >= 100 && this.solarOverdriveTimer <= 0) {
        this.solarCharge = 0;
        this.solarOverdriveTimer = 12;
        this.showCallout('SOLAR MICROGRID OVERDRIVE!', '2X ORBIT & BUMPER SCORING FOR 12 SECONDS!');
      }
    } else if (city.variation.kind === 'transit_express') {
      orbitScore *= 2;
      if (this.lastTransitKind === 'ramp' && this.transitTransferTimer > 0) {
        this.addScore(10000);
        this.showCallout('EXPRESS TRANSFER! +10,000', 'RAMP → ORBIT BARRIO TRANSIT COMBO!');
      }
      this.lastTransitKind = 'orbit';
      this.transitTransferTimer = 5.0;
    }
    this.addScore(orbitScore);
    this.audio.playSfx('target', 0.1);
    this.audio.playOrbitWhoosh(side, speed);
    const pos = side === 'left' ? LEFT_ORBIT_SPINNER : RIGHT_ORBIT_GATE;
    this.table3d.spawnSparks(pos.x, pos.y, 0x4ae6d8, 12);

    this.registerFlowShot(`orbit_${side}`, `${side.toUpperCase()} ORBIT`);
    if (side === 'left') {
      this.audio.playCivicSfx('tv_station');
      this.checkDisappearingWallHit('left_orbit');
      if (speed > 420) this.audio.playDjScratch(1.1);
    }

    if (this.getCurrentCity().challengeType === 'food_run') {
      this.advanceCityChallenge(1, `${side.toUpperCase()} DELIVERY LOOP`);
    } else if (this.multiballActive) {
      this.jackpotsScored += 1;
      this.addScore(20000);
      if (!clearedAlert && !hitAssist) {
        this.showCallout('ORBIT JACKPOT!', `+${(20000 * this.multiplier).toLocaleString()} · SUPPLIES: ${this.suppliesCarried}`);
      }
    } else if (!clearedAlert && !hitAssist) {
      this.pushSignalFeed(`RECLAIMED SUPPLIES (${this.suppliesCarried}) // Bank at Community Fridge for ${this.getDeliverMultiplier()}X!`);
    }
  }

  private handleUpperSecretHit(): void {
    this.suppliesCarried += 1;
    this.addScore(12000);
    this.audio.playSfx('comm_relay', 0.05);
    this.audio.playCivicSfx('courthouse');
    this.table3d.spawnSparks(UPPER_SECRET_POS.x, UPPER_SECRET_POS.y, 0x3ef2a8, 22);
    this.registerFlowShot('upper_secret', 'UPPER ARCH SECRET');
    this.checkDisappearingWallHit('upper_secret');
    const clearedAlert = this.checkRedAlertTargetHit('upper_secret');

    if (this.multiballActive && this.wardensBounty > 0) {
      const bounty = this.wardensBounty;
      this.addScore(bounty);
      this.wardensBounty = 25000;
      if (!clearedAlert) {
        this.showCallout('WARDEN\'S BOUNTY COLLECTED!', `+${bounty.toLocaleString()} FROM UPPER ARCH SECRET SHOT!`);
      }
      this.pushSignalFeed(
        `${this.getCurrentCity().radioChatter.wardenBounty} (+${bounty.toLocaleString()} CLAIMED!)`,
        'alert',
        'BOUNTY CLAIMED',
      );
    } else if (!clearedAlert) {
      this.showCallout('UPPER ARCH SECRET SHOT!', `+12,000 · +1 SUPPLY · FLOW CHAIN LIT!`);
    }
  }

  private handleTowerVaultEnter(): void {
    this.suppliesCarried += 2;
    this.addScore(6500);
    this.audio.playSfx('comm_relay', 0.04);
    this.audio.playCivicSfx('police_station');
    this.table3d.spawnSparks(TOWER_VAULT_POS.x, TOWER_VAULT_POS.y, 0xf4c762, 20);
    this.registerFlowShot('tower_vault', 'TOWER VAULT');
    this.checkDisappearingWallHit('tower_vault');
    const clearedAlert = this.checkRedAlertTargetHit('tower_vault');

    if (this.multiballActive) {
      this.jackpotsScored += 1;
      const bountyBonus = this.wardensBounty;
      this.addScore(25000 + bountyBonus);
      this.wardensBounty = 25000;
      this.audio.playSfx('multiball');
      if (!clearedAlert) {
        this.showCallout(
          'VAULT JACKPOT + WARDEN BOUNTY!',
          `+${(25000 + bountyBonus).toLocaleString()} · KEEP ALL BALLS ALIVE!`,
        );
      }
      this.pushSignalFeed(
        `${this.getCurrentCity().radioChatter.wardenBounty} (+${(25000 + bountyBonus).toLocaleString()}!)`,
        'alert',
        'VAULT BOUNTY',
      );
      return;
    }

    this.vaultLocks += 1;
    if (this.vaultLocks >= VAULT_LOCKS_MAX) {
      this.vaultLocks = 0;
      this.launchTakeBackTheBlockMultiball();
    } else if (this.vaultLocks === VAULT_LOCKS_MAX - 1 && !this.isRedAlertActive()) {
      // Warden detects the 2nd Vault Lock and launches a timed Red Alert emergency sweep!
      this.triggerRedAlert(18, 'warden_sweep', 'tower_vault');
    } else if (!clearedAlert) {
      this.showCallout(
        `TOWER VAULT LOCK ${this.vaultLocks} / ${VAULT_LOCKS_MAX}!`,
        `+2 SUPPLIES · LOCK ${VAULT_LOCKS_MAX} FOR TAKE BACK THE BLOCK MULTIBALL!`,
      );
      this.pushSignalFeed(`TOWER VAULT // Lock ${this.vaultLocks}/3 secured against Apex Holdings!`);
    }
  }

  private handleTargetHit(target: { id: string; x: number; y: number; category: string; subType?: string; lit: boolean }): void {
    if (target.category === 'fridge') {
      this.registerFlowShot('fridge', 'COMMUNITY FRIDGE');
      this.checkDisappearingWallHit('community_fridge');
      const clearedAlert = this.checkRedAlertTargetHit('community_fridge');
      if (this.suppliesCarried > 0) {
        this.deliverStreak += 1;
        const mult = this.getDeliverMultiplier();
        const streakBonus = this.deliverStreak > 1 ? this.deliverStreak * 1500 : 0;
        const payout = this.suppliesCarried * 4500 * mult + streakBonus;
        const delivered = this.suppliesCarried;
        this.suppliesCarried = 0;
        this.addScore(payout);
        this.shieldCharge = Math.min(100, this.shieldCharge + 25);
        this.audio.playSfx('comm_relay', 0.04);
        this.table3d.spawnSparks(COMMUNITY_FRIDGE_POS.x, COMMUNITY_FRIDGE_POS.y, 0x3ef2a8, 24);
        if (!clearedAlert) {
          this.showCallout(
            `SUPPLIES DELIVERED! +${payout.toLocaleString()}`,
            `${delivered} CRATES BANKED · ${mult}X${this.deliverStreak > 1 ? ` · STREAK ${this.deliverStreak}X` : ''}!`,
          );
        }
        const city = this.getCurrentCity();
        this.pushSignalFeed(
          `${city.radioChatter.deliverStreak} (${delivered} crates · ${this.deliverStreak}X streak!)`,
          'incoming',
          `FRIDGE // ${this.deliverStreak}X STREAK`,
        );
        if (delivered >= 3) {
          this.voiceover.speakSupplyDelivery(delivered);
          this.recruitNextCrew();
        }
      } else {
        this.addScore(1800);
        this.audio.playSfx('target', 0.08);
        this.table3d.spawnSparks(COMMUNITY_FRIDGE_POS.x, COMMUNITY_FRIDGE_POS.y, 0x3ef2a8, 10);
        if (!clearedAlert) {
          this.showCallout('COMMUNITY FRIDGE', 'RECLAIM SUPPLIES AT ORBITS & TOWER VAULT TO BANK!');
        }
      }
      return;
    }

    if (target.category === 'rally') {
      if (target.lit) return;
      target.lit = true;
      const org = RALLY_ORGANIZERS.find((o) => o.id === target.id);
      const orgName = org?.name ?? target.id.toUpperCase();
      const orgRole = org?.role ?? 'Organizer';
      if (!this.ralliedOrganizers.includes(target.id)) {
        this.ralliedOrganizers.push(target.id);
      }
      this.crowdsourceMeter = Math.min(this.getCrowdsourceGoal(), this.ralliedOrganizers.length);
      this.addScore(3500);
      this.audio.playSfx('comm_relay', 0.04);
      this.table3d.spawnRallyHitBurst(target.x, target.y);
      this.table3d.triggerShake(0.2, 0.14);
      this.table3d.exciteTaggers(2.0);
      this.registerFlowShot(target.id, `${orgName} RALLY`);

      const goal = this.getCrowdsourceGoal();
      if (!this.isSignalRallyActive() && this.crowdsourceMeter >= goal) {
        this.launchSignalRallyMode(SIGNAL_RALLY_DURATION, { x: target.x, y: target.y });
      } else if (this.isSignalRallyActive()) {
        // Extra rally hits while Rally Mode is already live extend the timer & award bonus!
        this.triggerScreenFlash('rally-hit');
        if (this.activeSignalRally) {
          this.activeSignalRally.remaining = Math.min(
            this.activeSignalRally.duration,
            this.activeSignalRally.remaining + 4,
          );
        }
        this.addScore(5000);
        this.showCallout(`${orgName} JOINED THE RALLY!`, `+5,000 · +4s SIGNAL RALLY TIME EXTENDED!`);
        this.pushSignalFeed(`SIGNAL RALLY // ${orgName} (${orgRole}) linked in! +4s mission timer!`, 'crew', 'RALLY BOOST');
      } else {
        this.triggerScreenFlash('rally-hit');
        const pct = Math.round((this.crowdsourceMeter / goal) * 100);
        this.showCallout(
          `${orgName} RALLIED! (${this.crowdsourceMeter} / ${goal})`,
          `${orgRole.toUpperCase()} ON SIGNAL APP · CROWDSOURCE ${pct}%!`,
        );
        this.pushSignalFeed(
          `SIGNAL APP // ${orgName} (${orgRole}) rallied! Hit ${goal - this.crowdsourceMeter} more crimson target${goal - this.crowdsourceMeter === 1 ? '' : 's'} to launch Rally Mode!`,
          'crew',
          `RALLY // ${this.crowdsourceMeter}/${goal}`,
        );
        this.voiceover.speakRallyRecruit();
      }
      this.syncHud();
      return;
    }

    if (target.category === 'mural') {
      target.lit = true;
      this.table3d.spawnSparks(target.x, target.y, 0xff5a9c, 22);
      this.table3d.exciteTaggers(2.4);
      this.registerFlowShot(target.id, 'COLLAB MURAL');
      const hitAssist = this.checkCrewAssistShot('mural');
      if (!hitAssist) {
        this.advanceCollaborativeMural(target.id === 'mural_1' ? 'MURAL L' : 'MURAL R');
      }
      return;
    }

    if (target.category === 'tag') {
      this.table3d.spawnSparks(target.x, target.y, 0xe84894, 20);
      this.table3d.exciteTaggers(2.6);
      this.registerFlowShot('writer_tag', 'TAG SHOT');
      if (this.tagShotLit) {
        this.tagShotLit = false;
        this.addScore(15000);
        this.audio.playSfx('spray_can', 0.05);
        this.muralsUnlocked = this.table3d.addChallengeMural(this.getCurrentCity(), 'WRITER TAG');
        this.showCallout('WRITER TAG SHOT! +15,000', 'FRESH PIECE PAINTED ON CITY WALLS!');
        this.advanceCollaborativeMural('WRITER TAG');
      } else {
        this.addScore(2000);
        this.audio.playSfx('target', 0.08);
        this.advanceCollaborativeMural('TAG WALL');
      }
      return;
    }

    if (target.category === 'comm') {
      const wasLit = target.lit;
      target.lit = true;
      this.addScore(wasLit ? 1200 : 3000);
      this.audio.playSfx('comm_relay', 0.06);
      this.audio.playCivicSfx('tv_station');
      this.table3d.spawnSparks(target.x, target.y, this.getCurrentCity().primaryColor, 14);

      const commTargets = this.physicsEngine.targets.filter((t) => t.category === 'comm');
      const litCount = commTargets.filter((t) => t.lit).length;
      if (litCount >= commTargets.length) {
        for (const ct of commTargets) ct.lit = false;
        this.recruitNextCrew();
        this.launchTakeBackTheBlockMultiball();
      } else if (litCount === commTargets.length - 1 && !this.isRedAlertActive()) {
        this.triggerRedAlert(18, 'multiball_ready', 'tower_vault');
      } else {
        this.showCallout(`MESH RELAY ON (${litCount} / ${commTargets.length})`, 'POWER ALL 4 TO RECRUIT CREW & MULTIBALL!');
      }
    } else if (target.category === 'shield') {
      target.lit = true;
      this.addScore(900);
      this.audio.playSfx('target', 0.08);
      this.table3d.spawnSparks(target.x, target.y, 0xe8a838, 10);

      if (this.physicsEngine.shieldActiveTimer <= 0) {
        this.shieldCharge = Math.min(100, this.shieldCharge + 20);
        if (this.shieldCharge >= 100) {
          this.activateSafeZoneShield();
        }
      }
    } else if (target.category === 'community') {
      const wasLit = target.lit;
      target.lit = true;
      this.addScore(wasLit ? 1200 : 2400);
      this.audio.playSfx('target', 0.05);
      if (target.subType === 'courts') {
        this.audio.playCivicSfx('courthouse');
      }
      this.table3d.spawnSparks(target.x, target.y, 0xf4c762, 12);

      if (!wasLit && !this.multiballActive) {
        this.portalCharge = Math.min(PORTAL_CHARGE_MAX, this.portalCharge + 1);
      }

      const city = this.getCurrentCity();
      const subKey = target.subType as keyof CityConfig['communityNames'] | undefined;
      const placeName = subKey ? city.communityNames[subKey] : 'STREET GATE';

      if (city.challengeType === 'flood' && !wasLit) {
        this.advanceCityChallenge(1, `${placeName} CLEARED`);
      }

      this.chargeCityGate(1, placeName);

      const commu = this.physicsEngine.targets.filter((t) => t.category === 'community');
      if (commu.every((t) => t.lit)) {
        this.addScore(12000);
        for (const t of commu) t.lit = false;
        this.portalCharge = PORTAL_CHARGE_MAX;
        this.openCityGateNow('ALL STREET GATES');
      } else if (!this.cityGateOpen) {
        this.showCallout(
          `GATE DROPPED: ${placeName}`,
          `CITY GATE ${this.cityGateCharge}/${CITY_GATE_GOAL} · PORTAL ${Math.round((this.portalCharge / PORTAL_CHARGE_MAX) * 100)}%`,
        );
      }
    }
  }

  private handleRollover(lane: { id: string; x: number; y: number; label: string; lit: boolean }): void {
    const wasLit = lane.lit;
    lane.lit = true;
    this.addScore(wasLit ? 600 : 1800);
    this.audio.playSfx('target', 0.12);
    this.table3d.spawnSparks(lane.x, lane.y, 0xffe047, 10);
    this.updateMusicStems();

    if (this.physicsEngine.skillshotArmedTimer > 0) {
      const hitBullseye = lane.id === SKILLSHOT_TARGET_LANE_ID;
      const sweetPlunge = this.physicsEngine.skillshotSweetSpotLaunch;
      if (hitBullseye || sweetPlunge) {
        this.physicsEngine.skillshotArmedTimer = 0;
        this.physicsEngine.skillshotSweetSpotLaunch = false;
        this.skillshotCount += 1;
        const isSuper = hitBullseye && sweetPlunge;
        const bonus = isSuper ? 25000 : 15000;
        this.addScore(bonus);
        this.suppliesCarried += isSuper ? 2 : 1;
        this.portalCharge = Math.min(PORTAL_CHARGE_MAX, this.portalCharge + (isSuper ? 2 : 1));
        this.audio.playSfx(isSuper ? 'multiball' : 'comm_relay', 0.04);
        this.table3d.spawnSparks(lane.x, lane.y, 0x3ef2a8, isSuper ? 28 : 18);
        this.table3d.triggerShake(0.2, 0.15);
        this.showCallout(
          isSuper ? `SUPER SKILLSHOT! +${bonus.toLocaleString()}` : `SKILLSHOT! +${bonus.toLocaleString()}`,
          `SPRAY-CAN PRECISION · +${isSuper ? 2 : 1} SUPPLIES!`,
        );
      }
    }

    if (this.physicsEngine.rollovers.every((r) => r.lit)) {
      this.completeCloakLanesForMission();
      return;
    }

    if (!wasLit && !this.multiballActive) {
      this.portalCharge = Math.min(PORTAL_CHARGE_MAX, this.portalCharge + 1);
    }
  }

  public completeCloakLanesForMission(): void {
    this.multiplier = Math.min(8, this.multiplier + 1);
    this.addScore(15000);
    for (const r of this.physicsEngine.rollovers) r.lit = false;
    this.recruitNextCrew(true);
    this.updateMusicStems();
    this.showCallout(`C-L-O-A-K COMPLETE · ${this.multiplier}X!`, '+15,000 · NEW CREW MEMBER & STEM UNLOCKED!');
  }

  private handleRampComplete(side: 'left' | 'right'): void {
    this.suppliesCarried += 1;
    this.portalCharge = Math.min(PORTAL_CHARGE_MAX, this.portalCharge + 2);
    this.audio.playSfx(this.multiballActive ? 'multiball' : 'comm_relay', 0.04);
    this.audio.playRampExitWhoosh(side);
    this.table3d.triggerShake(0.18, 0.14);
    this.registerFlowShot(`ramp_${side}`, `${side.toUpperCase()} RAMP`);
    const clearedAlert = this.checkRedAlertTargetHit(side === 'left' ? 'left_ramp' : 'right_ramp');
    const hitAssist = this.checkCrewAssistShot(side === 'left' ? 'left_ramp' : 'right_ramp');
    if (!hitAssist) {
      this.advanceCollaborativeMural(`${side.toUpperCase()} RAMP`);
    }
    this.chargeCityGate(1, `${side.toUpperCase()} RAMP`);

    const city = this.getCurrentCity();
    if (city.variation.kind === 'heat_surge') {
      this.cityTemp = Math.max(78, this.cityTemp - 18);
      this.addScore(8000);
    } else if (city.variation.kind === 'transit_express') {
      this.addScore(5500);
      if (this.lastTransitKind === 'orbit' && this.transitTransferTimer > 0) {
        this.addScore(10000);
        this.showCallout('EXPRESS TRANSFER! +10,000', 'ORBIT → RAMP BARRIO TRANSIT COMBO!');
      }
      this.lastTransitKind = 'ramp';
      this.transitTransferTimer = 5.0;
    }

    if (city.challengeType === 'heatwave') {
      this.advanceCityChallenge(1, `${side.toUpperCase()} COOLING RAMP`);
    }

    if (this.multiballActive) {
      this.jackpotsScored += 1;
      if (this.crimsonSwarmActive) {
        const pts = 35000 * this.swarmJackpotMultiplier;
        this.swarmJackpotMultiplier = Math.min(8, this.swarmJackpotMultiplier + 1);
        this.addScore(pts);
        this.table3d.spawnSparks(side === 'left' ? 96 : 394, 268, 0xff1e2d, 28);
        if (!clearedAlert) {
          this.showCallout(
            `CRIMSON SWARM JACKPOT! +${(pts * this.multiplier).toLocaleString()}`,
            `${side.toUpperCase()} WALL PORTAL · STACKED ${this.swarmJackpotMultiplier}X SWARM!`,
          );
        }
      } else {
        const isSuper = this.jackpotsScored % 3 === 0;
        const pts = isSuper ? 50000 : 25000;
        this.addScore(pts);
        this.table3d.spawnSparks(side === 'left' ? 96 : 394, 268, 0xffe047, 24);
        if (!clearedAlert) {
          this.showCallout(
            isSuper ? `SUPER JACKPOT! +${(pts * this.multiplier).toLocaleString()}` : `JACKPOT! +${(pts * this.multiplier).toLocaleString()}`,
            `${side.toUpperCase()} WALL PORTAL · JACKPOT #${this.jackpotsScored}`,
          );
        }
      }
    } else {
      this.addScore(5500);
      if (!clearedAlert) {
        this.showCallout(`${side.toUpperCase()} WALL PORTAL RAMP!`, `+1 SUPPLY (${this.suppliesCarried} CARRIED) · BANK AT FRIDGE!`);
      }
    }
  }

  public enterCityPortal(): void {
    this.handlePortalEnter();
  }

  private handlePortalEnter(): void {
    this.table3d.spawnSparks(PORTAL_POS.x, PORTAL_POS.y, this.crimsonSwarmActive ? 0xff1e2d : 0xf4c762, 22);
    this.registerFlowShot('portal', 'BRICK PORTAL');
    this.checkDisappearingWallHit('portal');
    const clearedAlert = this.checkRedAlertTargetHit('portal');

    if (this.multiballActive) {
      this.jackpotsScored += 1;
      if (!this.crimsonSwarmActive) {
        // Portal Lock during active Multiball converges all multiball modes into CRIMSON SWARM!
        this.launchCrimsonSwarmMultiball();
        this.switchCity(undefined, true);
        return;
      }
      const pts = 35000 * this.swarmJackpotMultiplier;
      this.swarmJackpotMultiplier = Math.min(8, this.swarmJackpotMultiplier + 1);
      this.addScore(pts);
      this.audio.playSfx('multiball');
      this.switchCity(undefined, true);
      const city = this.getCurrentCity();
      if (!clearedAlert) {
        this.showCallout(
          `CRIMSON SWARM PORTAL → ${city.name}!`,
          `+${pts.toLocaleString()} · ${this.swarmJackpotMultiplier}X STACKED SWARM CONTINUES!`,
        );
      }
      return;
    }

    if (this.portalCharge >= PORTAL_CHARGE_MAX) {
      this.portalCharge = 0;
      this.switchCity();
    } else {
      this.portalCharge = Math.min(PORTAL_CHARGE_MAX, this.portalCharge + 2);
      this.addScore(3500);
      this.audio.playSfx('spray_can');
      const pct = Math.round((this.portalCharge / PORTAL_CHARGE_MAX) * 100);
      if (!clearedAlert) {
        this.showCallout('PORTAL LOCK HOLD!', `CITY PORTAL CHARGE ${pct}% · HOLDING 2.0s`);
      }
    }
  }

  public launchTakeBackTheBlockMultiball(): void {
    // If Multiball is already active, converging a second multiball mode ignites CRIMSON SWARM MULTIBALL!
    if (this.multiballActive && !this.crimsonSwarmActive) {
      this.launchCrimsonSwarmMultiball();
      return;
    }

    this.multiballActive = true;
    this.portalCharge = 0;
    this.ballSaveTimer = Math.max(this.ballSaveTimer, 12);

    this.audio.playSfx('multiball');
    this.updateMusicStems(); // Drops ALL 6 hip-hop stems in full!
    this.table3d.triggerShake(0.32, 0.28);
    this.table3d.spawnSparks(TOWER_VAULT_POS.x, TOWER_VAULT_POS.y, 0xffe047, 30);

    while (this.physicsEngine.balls.length < 3) {
      this.physicsEngine.spawnBallFromVault();
    }

    const city = this.getCurrentCity();
    this.table3d.applyCityTheme(city, true, this.crimsonSwarmActive);
    this.showCallout(
      'TAKE BACK THE BLOCK! 3-BALL MULTIBALL',
      'SHOOT PORTAL OR RELAYS TO CONVERGE INTO CRIMSON SWARM!',
    );
    this.pushSignalFeed('Signal synced! Three balls live. Light up the block!');
    this.voiceover.speakMultiball('block');
    this.syncHud();
  }

  public launchCrimsonSwarmMultiball(): void {
    this.crimsonSwarmActive = true;
    this.multiballActive = true;
    this.swarmJackpotMultiplier = Math.max(2, this.swarmJackpotMultiplier);
    this.ballSaveTimer = Math.max(this.ballSaveTimer, 20);

    this.audio.playSfx('multiball');
    this.updateMusicStems();
    this.table3d.triggerShake(0.38, 0.36);
    this.table3d.spawnSparks(PORTAL_POS.x, PORTAL_POS.y, 0xff1e2d, 36);
    this.table3d.spawnSparks(TOWER_VAULT_POS.x, TOWER_VAULT_POS.y, 0xff1e2d, 30);

    while (this.physicsEngine.balls.length < 5) {
      if (this.physicsEngine.balls.length % 2 === 0) {
        this.physicsEngine.spawnMultiballFromPortal();
      } else {
        this.physicsEngine.spawnBallFromVault();
      }
    }

    this.table3d.setCrimsonSwarm(true);
    this.showCallout(
      'CRIMSON SWARM MULTIBALL!',
      'ALL MODES CONVERGED · 5 CRIMSON BALLS · STACKED SWARM JACKPOTS!',
    );
    this.pushSignalFeed(
      'Crimson Swarm! Lanes burning red — stack those jackpots!',
      'alert',
      'CRIMSON SWARM',
    );
    this.voiceover.speakMultiball('swarm');
    this.syncHud();
  }

  public triggerMultiball(): void {
    this.launchTakeBackTheBlockMultiball();
  }

  public triggerCrimsonSwarm(): void {
    this.launchCrimsonSwarmMultiball();
  }

  public triggerWizardMode(): void {
    this.wizardModeActive = true;
    this.multiballActive = true;
    this.ballSaveTimer = Math.max(this.ballSaveTimer, 18);
    this.table3d.setWizardMode(true);
    this.updateMusicStems();
    this.audio.playSfx('multiball');
    this.audio.playCelebrationSfx('wizard_win');
    this.triggerScreenFlash('celebration');
    this.table3d.triggerShake(0.36, 0.35);
    this.table3d.triggerCelebration('wizard_win');

    while (this.physicsEngine.balls.length < 4) {
      this.physicsEngine.spawnMultiballFromPortal();
    }

    this.showCallout(
      'WIZARD MODE: EVERY BLOCK LIT!',
      'ALL 8 OPEN-SOURCE BLUEPRINTS LIVE · 4-BALL BLOCK PARTY · 3X SCORING!',
    );
    this.pushSignalFeed(
      'Every block lit! All eight blueprints live worldwide!',
      'city',
      'GLOBAL // ALL 8 LIVE',
    );
    this.voiceover.speakMultiball('wizard');
    this.syncHud();
  }

  public activateSafeZoneShield(): void {
    this.shieldCharge = 0;
    this.physicsEngine.shieldActiveTimer = 10;
    for (const t of this.physicsEngine.targets) {
      if (t.category === 'shield') t.lit = false;
    }
    this.audio.playSfx('shield_on');
    this.voiceover.speakSafeZoneShield();
    this.showCallout('SAFE ZONE SHIELD ACTIVE!', 'DRAIN BARRIER UP FOR 10 SECONDS');
  }

  public switchCity(nextIndex?: number, silentCallout = false, isPreview = false): void {
    const prevCity = this.getCurrentCity();
    this.cityIndex =
      typeof nextIndex === 'number'
        ? ((nextIndex % CITIES.length) + CITIES.length) % CITIES.length
        : (this.cityIndex + 1) % CITIES.length;

    const city = this.getCurrentCity();
    const chainPrevCity = CITIES[(this.cityIndex - 1 + CITIES.length) % CITIES.length];
    const handoffSource = prevCity.id !== city.id ? prevCity : chainPrevCity;

    if (!this.saveData.citiesVisited.includes(city.id)) {
      this.saveData.citiesVisited.push(city.id);
      persistSaveData(this.saveData);
    }

    for (const t of this.physicsEngine.targets) {
      if (t.category === 'community') t.lit = false;
    }

    this.initCityChallenge(city);
    if (!isPreview) {
      this.addScore(10000);
      // Give players a clear 1.25s breathing pause during live city transitions!
      if (this.screenState === 'playing') {
        this.cityTransitionPauseTimer = 1.25;
      }
    }
    this.radioIdx = 0;
    if (!isPreview) {
      this.audio.playSfx('city_switch');
    }
    this.audio.playCityPortalTravel(isPreview);
    this.audio.setCityBeat(city.beat);
    this.audio.setCityAmbience(city.id);
    this.applyCityCssTheme(city);
    this.table3d.triggerPortalTransition(city, this.multiballActive, this.crimsonSwarmActive);
    this.table3d.exciteTaggers(3.2);
    this.table3d.spawnSparks(PORTAL_POS.x, PORTAL_POS.y, city.accentColor, 26);
    this.showHandoffToast(handoffSource, city, 'advance');
    if (!silentCallout) {
      const lead = city.radioChatter.crewLead ?? 'CREW';
      const welcomeLine = city.radioChatter.swarmWelcomeDispatch ?? city.radioChatter.arrival;
      this.showCallout(
        `${isPreview ? 'PREVIEW: ' : ''}${city.name} // ${city.challengeName}`,
        `${lead} & CREW GATHERING · ${handoffSource.openSourceBlueprint.toUpperCase()} SYNCED!`,
      );
      this.pushSignalFeed(
        welcomeLine,
        'city',
        `CH-${String(this.cityIndex + 1).padStart(2, '0')} // ${city.name}`,
      );
      if (isPreview) {
        this.voiceover.speakCityStart(city);
      } else {
        this.voiceover.speakCityWelcome(this.completedCities.size + 1);
      }
    }
    this.syncHud();
  }

  private handleBallDrain(): void {
    // MC / Active Ball Save auto-relaunches cleanly!
    if (this.ballSaveTimer > 0 && this.physicsEngine.balls.length === 0) {
      this.audio.playSfx('shield_bounce');
      this.physicsEngine.spawnBallFromVault();
      this.showCallout('BALL SAVED!', 'CREW BALL SAVE RELAUNCHED YOUR BALL!');
      return;
    }

    this.audio.playSfx('drain');

    if (this.physicsEngine.balls.length === 1 && this.multiballActive) {
      this.multiballActive = false;
      this.crimsonSwarmActive = false;
      this.swarmJackpotMultiplier = 1;
      this.wizardModeActive = false;
      this.table3d.setWizardMode(false);
      this.table3d.setCrimsonSwarm(false);
      this.updateMusicStems();
      this.table3d.applyCityTheme(this.getCurrentCity(), false, false);
      this.switchCity();
      return;
    }

    if (this.physicsEngine.balls.length > 0) {
      return;
    }

    this.deliverStreak = 0;

    // Reclaim & Deliver Risk-Reward: If draining while carrying Supplies, The Warden seizes them & triggers a timed RED ALERT!
    let wardenSweepTriggered = false;
    if (this.suppliesCarried > 0) {
      const seizedVal = this.suppliesCarried * 5000;
      const lostCount = this.suppliesCarried;
      this.wardensBounty += seizedVal;
      this.suppliesCarried = 0;
      wardenSweepTriggered = true;
      this.pushSignalFeed(
        `${this.getCurrentCity().radioChatter.wardenBounty} (${lostCount} seized · Bounty ${this.wardensBounty.toLocaleString()})`,
        'alert',
        'RED ALERT // WARDEN',
      );
      this.voiceover.speakWardenThreat('seize');
    }

    this.multiballActive = false;
    this.crimsonSwarmActive = false;
    this.swarmJackpotMultiplier = 1;
    this.wizardModeActive = false;
    this.table3d.setWizardMode(false);
    this.table3d.setCrimsonSwarm(false);
    this.physicsEngine.tilted = false;
    this.tiltWarnings = 0;
    this.flowCombo = 0;
    this.flowComboTimer = 0;
    this.goldSpraycanTimer = 0;
    this.updateMusicStems();

    if (this.ballNumber < this.maxBalls) {
      this.ballNumber += 1;
      this.ballSaveTimer = 8;
      this.voiceover.resetForNewBall();
      this.physicsEngine.spawnBallInShooter();
      this.table3d.applyCityTheme(this.getCurrentCity(), false, false);
      if (wardenSweepTriggered) {
        this.triggerRedAlert(18, 'warden_sweep', 'tower_vault');
      } else {
        this.showCallout(`BALL ${this.ballNumber} / ${this.maxBalls}`, 'HOLD SPACE FOR SPRAY-CAN LAUNCH!');
      }
    } else {
      this.forceGameOver();
    }
  }

  public forceGameOver(): void {
    const wonAllCities = this.completedCities.size >= CITIES.length;
    const prevTop = this.saveData.highScores[0]?.score ?? 0;
    const lowestTop = this.saveData.highScores.length >= 5 ? this.saveData.highScores[4].score : 0;
    const isNewBest = this.score > 0 && (this.score > this.saveData.bestScore || this.score > prevTop);
    const isTopFive = this.score > 0 && this.score >= lowestTop;

    this.screenState = 'gameover';
    this.physicsEngine.balls = [];
    this.multiballActive = false;
    this.crimsonSwarmActive = false;
    this.swarmJackpotMultiplier = 1;
    this.wizardModeActive = false;
    this.redAlertTimer = 0;
    this.activeRedAlert = null;
    this.activeSignalRally = null;
    this.cityTransitionPauseTimer = 0;
    this.table3d.setWizardMode(false);
    this.table3d.setCrimsonSwarm(false);
    this.elGoScore.textContent = this.score.toLocaleString().padStart(7, '0');
    this.elGoCity.textContent = wonAllCities
      ? `ALL ${CITIES.length} CITIES LINKED · EVERY BLOCK LIT!`
      : `LAST NODE: ${this.getCurrentCity().name} · ${this.completedCities.size}/${CITIES.length} CITIES`;

    if (this.elGoKicker) {
      this.elGoKicker.textContent = wonAllCities
        ? '⚡ GLOBAL SIGNAL VICTORY ⚡'
        : isNewBest
          ? '★ NEW ALL-TIME HIGH SCORE ★'
          : isTopFive
            ? '★ TOP-5 WALL TAG EARNED ★'
            : 'SIGNAL SESSION COMPLETE';
    }
    if (this.elGoTitle) {
      this.elGoTitle.textContent = wonAllCities ? 'EVERY BLOCK LIT!' : isNewBest ? 'NEW RECORD!' : 'FINAL SCORE';
    }

    if (wonAllCities) {
      this.audio.playCelebrationSfx('wizard_win');
      this.table3d.triggerCelebration('wizard_win');
      this.triggerScreenFlash('celebration');
    } else if (isNewBest || isTopFive) {
      this.audio.playCelebrationSfx('high_score');
      this.table3d.triggerCelebration('high_score');
      this.triggerScreenFlash('celebration');
    }

    this.elGameoverModal.classList.remove('hidden');
    document.getElementById('touch-bar')?.classList.add('hidden');
    this.syncHud();
  }

  private commitHighScore(): void {
    if (this.score <= 0) return;
    const initials = this.initialsIndices.map((idx) => ALPHABET[idx]).join('');
    this.saveData.highScores.push({
      initials,
      score: this.score,
      city: this.getCurrentCity().name,
      sketchId: this.cityIndex % 5,
    });
    this.saveData.highScores.sort((a, b) => b.score - a.score);
    this.saveData.highScores = this.saveData.highScores.slice(0, 5);
    this.saveData.bestScore = Math.max(this.saveData.bestScore, this.score);
    persistSaveData(this.saveData);
    this.renderHighScores();
  }

  private applyCityCssTheme(city: CityConfig): void {
    const root = document.documentElement;
    root.style.setProperty('--primary', city.primaryHex);
    root.style.setProperty('--secondary', city.secondaryHex);
    root.style.setProperty('--accent', city.accentHex);
  }

  private showCallout(title: string, sub: string): void {
    this.elCalloutTitle.textContent = title;
    this.elCalloutSub.textContent = sub;
    this.elCallout.classList.remove('epic', 'victory');
    this.elCallout.classList.add('visible');
    this.calloutTimer = 3.2;
  }

  private hideCallout(): void {
    this.calloutTimer = 0;
    this.elCallout.classList.remove('visible', 'epic', 'victory');
  }

  private renderHighScores(): void {
    this.elHighscores.innerHTML = '';
    for (const entry of this.saveData.highScores.slice(0, 3)) {
      const li = document.createElement('li');
      li.className = 'hs-row';
      li.innerHTML = `<span>${entry.initials}</span><span>${entry.score.toLocaleString()}</span>`;
      this.elHighscores.appendChild(li);
    }
  }

  private formatCompactNum(n: number): string {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${Math.round(n / 1000)}K`;
    return String(n);
  }

  public triggerSubwayGetaway(side: 'left' | 'right' = 'left'): boolean {
    if (this.screenState !== 'playing') return false;
    return this.physicsEngine.enterSubway(side);
  }

  public activateGoldSpraycanMode(duration = 16, silent = false): void {
    const clamped = Math.max(4, Math.min(30, duration));
    const wasActive = this.goldSpraycanTimer > 0;
    this.goldSpraycanTimer = Math.max(this.goldSpraycanTimer, clamped);
    if (!silent) {
      this.audio.playSfx('spray_can', 0.04);
      this.table3d.spawnSparks(SPRAY_CAN_POS.x, SPRAY_CAN_POS.y, 0xffe047, 18);
      this.showCallout(
        wasActive ? 'GOLD SPRAYCAN EXTENDED!' : 'GOLD SPRAYCAN MODE!',
        `${Math.round(this.goldSpraycanTimer)}s EXPLOSIVE FLIPPER SPARKS LIVE!`,
      );
    }
    this.pushSignalFeed(
      `GOLD SPRAYCAN // ${Math.round(this.goldSpraycanTimer)}s frenzy active — flippers charged with explosive gold sparks!`,
      'incoming',
      'GOLD SPRAYCAN',
    );
    this.hudDirty = true;
  }

  private fireGoldFlipperSparkBurst(
    side: 'left' | 'right',
    x: number,
    y: number,
    intensity = 1.0,
  ): void {
    this.goldFlipperSparkCount += 1;
    this.addScore(750);
    this.table3d.spawnGoldFlipperExplosion(x, y, side, intensity);
    this.audio.playGoldFlipperSpark(intensity);
    this.table3d.triggerShake(0.085, 0.075);
  }

  public triggerGoldFlipperSpark(side: 'left' | 'right' = 'left'): void {
    const f = this.physicsEngine.flippers.find((fl) => fl.side === side);
    if (!f) return;
    const hitX = f.pivotX + Math.cos(f.angle) * (f.length * 0.62);
    const hitY = f.pivotY + Math.sin(f.angle) * (f.length * 0.62);
    this.fireGoldFlipperSparkBurst(side, hitX, hitY, 1.2);
  }

  private syncHud(): void {
    this.hudDirty = false;
    this.hudSyncAccum = 0;
    const city = this.getCurrentCity();
    this.elCityCounter.textContent = `${this.cityIndex + 1}/${CITIES.length}`;
    this.elCompletedCount.textContent = `${this.completedCities.size}/${CITIES.length}`;
    this.elCityName.textContent = city.name;
    this.elCityName.title = `${city.name} — ${city.tagline}`;
    if (this.elCityTagline) this.elCityTagline.textContent = city.tagline;
    if (this.elCitySelect && this.elCitySelect.value !== String(this.cityIndex)) {
      this.elCitySelect.value = String(this.cityIndex);
    }

    // City Mission -> Next City Portal Progression box (compact icons + dynamic tooltips)
    const isClear = this.completedCities.has(city.id);
    const nextCity = this.getNextCity();
    const portalReady = this.cityGateOpen || this.isPortalOpen();
    const remaining = Math.max(0, city.challengeGoal - this.challengeProgress);

    if (this.elChallengeName) this.elChallengeName.textContent = city.challengeName;
    if (isClear) {
      this.elChallengeProg.textContent = '✓';
      this.elChallengeBar.style.width = '100%';
    } else if (city.challengeTimeLimit > 0) {
      this.elChallengeProg.textContent = `${this.challengeProgress}/${city.challengeGoal}·${Math.ceil(this.challengeTimer)}s`;
      this.elChallengeBar.style.width = `${(this.challengeProgress / Math.max(1, city.challengeGoal)) * 100}%`;
    } else {
      this.elChallengeProg.textContent = `${this.challengeProgress}/${city.challengeGoal}`;
      this.elChallengeBar.style.width = `${(this.challengeProgress / Math.max(1, city.challengeGoal)) * 100}%`;
    }

    const movingSpot = this.getActiveMovingShotSpot();
    const step1ActionMap: Record<CityConfig['challengeType'], string> = {
      food_run: `Rip ${remaining} Orbit Loop${remaining === 1 ? '' : 's'}`,
      heatwave: `Hit ${remaining} Lit Ramp${remaining === 1 ? '' : 's'}`,
      rent_party: `Hit Pop Bumpers ${remaining}x`,
      flood: `Drop ${remaining} Street Gate${remaining === 1 ? '' : 's'}`,
      disappearing_wall: movingSpot
        ? `Hit Lit ${movingSpot.label} (${remaining} left)`
        : `Hit ${remaining} Lit Shot${remaining === 1 ? '' : 's'}`,
    };

    const missionTooltip = this.cityGateOpen
      ? `${city.challengeName}: PORTAL OPEN → Shoot Right Orbit for ${nextCity.name}!`
      : this.isPortalOpen()
        ? `${city.challengeName}: PORTAL OPEN → Shoot Brick Portal for ${nextCity.name}!`
        : isClear
          ? `${city.challengeName} Cleared! Hit ${Math.max(0, CITY_GATE_GOAL - this.cityGateCharge)} Gate/Ramp shots → Open ${nextCity.name} Portal`
          : `${city.challengeName}: ${step1ActionMap[city.challengeType]} → Open ${nextCity.name} Portal`;

    if (this.elChallengeBox) {
      this.elChallengeBox.classList.toggle('portal-ready', portalReady);
      this.elChallengeBox.title = missionTooltip;
    }
    if (this.elStepMission) {
      this.elStepMission.classList.toggle('done', isClear || portalReady);
      this.elStepMission.classList.toggle('active', !isClear && !portalReady);
      this.elStepMission.title = `Step 1 (${city.challengeName}): ${isClear ? 'Cleared' : step1ActionMap[city.challengeType]}`;
    }
    if (this.elStepPortal) {
      const targetLane = this.cityGateOpen ? 'Right Orbit' : this.isPortalOpen() ? 'Brick Portal' : 'Right Orbit / Portal';
      this.elStepPortal.classList.toggle('active', portalReady);
      this.elStepPortal.classList.toggle('done', false);
      this.elStepPortal.title = `Step 2: Shoot ${targetLane} → Jump to ${nextCity.name}`;
    }
    if (this.elStepPortalCode) {
      this.elStepPortalCode.textContent = nextCity.shortCode;
    }
    if (this.elChallengeDesc) {
      this.elChallengeDesc.textContent = missionTooltip;
    }

    const varStatRaw = this.getCityVariationStatusText();
    const compactVarStat = varStatRaw.replace(/^[A-Z]+\s+/i, '');
    if (this.elVariationName) this.elVariationName.textContent = city.variation.name;
    if (this.elVariationStat) this.elVariationStat.textContent = compactVarStat;
    if (this.elVariationChip) this.elVariationChip.title = `${city.variation.name}: ${varStatRaw}`;

    // C-L-O-A-K & Stems
    const lanes = this.physicsEngine.rollovers;
    this.elStemStatus.textContent = `${this.audio.getActiveStems()}/6`;
    this.elCloakLetters.forEach((el, idx) => {
      const lane = lanes[idx];
      if (lane) {
        el.textContent = lane.label;
        el.classList.toggle('lit', lane.lit);
      }
    });

    // Collaborative Mural Pips & Counter
    if (this.elMuralText) {
      const done = this.collabMuralStage >= COLLAB_MURAL_GOAL;
      this.elMuralText.textContent = done
        ? `★${this.collabMuralsCompleted}`
        : `${this.collabMuralStage}/${COLLAB_MURAL_GOAL}`;
    }
    if (this.elMuralBar) {
      this.elMuralBar.style.width = `${(this.collabMuralStage / COLLAB_MURAL_GOAL) * 100}%`;
    }
    this.elMuralPips.forEach((pip, idx) => {
      pip.classList.toggle('lit', idx < this.collabMuralStage);
    });
    if (this.elRowMural) {
      this.elRowMural.title = `Collaborative Mural: ${this.collabMuralStage}/${COLLAB_MURAL_GOAL} stages (${this.collabMuralsCompleted} completed)`;
    }

    // City Gate Meter
    if (this.elGateText && this.elGateBar) {
      this.elGateText.textContent = this.cityGateOpen
        ? `${nextCity.shortCode}!`
        : `${this.cityGateCharge}/${CITY_GATE_GOAL}`;
      this.elGateBar.style.width = `${this.cityGateOpen ? 100 : (this.cityGateCharge / CITY_GATE_GOAL) * 100}%`;
    }
    if (this.elRowGate) {
      this.elRowGate.title = this.cityGateOpen
        ? `City Gate OPEN → Shoot Right Orbit to enter ${nextCity.name}`
        : `City Gate Charge: ${this.cityGateCharge}/${CITY_GATE_GOAL}`;
    }

    // Tower Vault Lock Pips & Counter
    this.elVaultText.textContent = this.multiballActive ? '3×!' : `${this.vaultLocks}/${VAULT_LOCKS_MAX}`;
    if (this.elVaultBar) {
      this.elVaultBar.style.width = `${this.multiballActive ? 100 : (this.vaultLocks / VAULT_LOCKS_MAX) * 100}%`;
    }
    this.elVaultPips.forEach((pip, idx) => {
      pip.classList.toggle('vault-lit', this.multiballActive || idx < this.vaultLocks);
    });
    if (this.elRowVault) {
      this.elRowVault.title = this.multiballActive
        ? 'Tower Vault: MULTIBALL ACTIVE!'
        : `Tower Vault Locks: ${this.vaultLocks}/${VAULT_LOCKS_MAX} (Lock 3 for Multiball)`;
    }

    // Safe Zone Shield
    if (this.physicsEngine.shieldActiveTimer > 0) {
      this.elShieldText.textContent = `${this.physicsEngine.shieldActiveTimer.toFixed(1)}s`;
      this.elShieldBar.style.width = `${(this.physicsEngine.shieldActiveTimer / 10) * 100}%`;
      if (this.elRowShield) {
        this.elRowShield.title = `Safe Zone Shield ACTIVE (${this.physicsEngine.shieldActiveTimer.toFixed(1)}s remaining)`;
      }
    } else {
      this.elShieldText.textContent = `${this.shieldCharge}%`;
      this.elShieldBar.style.width = `${this.shieldCharge}%`;
      if (this.elRowShield) {
        this.elRowShield.title = `Safe Zone Shield Charge: ${this.shieldCharge}%`;
      }
    }

    // Status icon pills
    this.elPillKickback.classList.toggle('active', this.physicsEngine.kickbackLit);
    this.elPillBallsave.classList.toggle('active', this.ballSaveTimer > 0);
    this.elPillTag.classList.toggle('active', this.tagShotLit);

    // Signal App Right Column
    this.elScore.textContent = this.score.toLocaleString().padStart(7, '0');
    if (this.elBallCount) {
      this.elBallCount.textContent = `${this.ballNumber}/${this.maxBalls}`;
    }
    if (this.elMultBadge) {
      this.elMultBadge.textContent = `${this.multiplier}X`;
    }
    if (this.elBallStats) {
      this.elBallStats.textContent = `BALL ${this.ballNumber} / ${this.maxBalls} · ${this.multiplier}X`;
    }
    this.elFlowTag.textContent = this.isInFlowState() ? `⚡ ${this.flowCombo}X!` : `⚡ ${this.flowCombo}X`;

    const delMult = this.getDeliverMultiplier();
    this.elSupplies.textContent = `${this.suppliesCarried}·${delMult}X`;
    this.elCardSupplies.classList.toggle('carrying', this.suppliesCarried > 0);
    this.elCardSupplies.title = `Supplies Carried: ${this.suppliesCarried} (${delMult}X delivery multiplier at Community Fridge)`;
    this.elBounty.textContent = this.formatCompactNum(this.wardensBounty);

    const redAlert = this.isRedAlertActive();
    const alertObj = this.activeRedAlert;
    const rallyActive = this.isSignalRallyActive();
    const rallyObj = this.activeSignalRally;
    document.body.classList.toggle('red-alert-active', redAlert);
    document.body.classList.toggle('rally-mode-active', rallyActive && !redAlert);

    // Signal App Crowdsource Rally Roster & Meter
    const crowdGoal = this.getCrowdsourceGoal();
    if (this.elRallyMeterText && this.elRallyBar) {
      if (rallyActive && rallyObj) {
        this.elRallyMeterText.textContent = `${rallyObj.progress}/${rallyObj.goal}·${rallyObj.remaining.toFixed(0)}s`;
        this.elRallyBar.style.width = `${(rallyObj.progress / Math.max(1, rallyObj.goal)) * 100}%`;
      } else {
        this.elRallyMeterText.textContent = `${this.crowdsourceMeter}/${crowdGoal}`;
        this.elRallyBar.style.width = `${Math.min(100, (this.crowdsourceMeter / Math.max(1, crowdGoal)) * 100)}%`;
      }
    }
    this.elRallyAvatars.forEach((el) => {
      const rid = el.dataset.rallyId;
      if (rid) {
        el.classList.toggle('rallied', this.ralliedOrganizers.includes(rid) || rallyActive);
      }
    });

    this.elJackpotBadge.classList.toggle(
      'active',
      this.multiballActive || this.wizardModeActive || this.crimsonSwarmActive || redAlert || rallyActive,
    );
    this.elJackpotBadge.classList.toggle('crimson-swarm', this.crimsonSwarmActive || redAlert);
    this.elJackpotBadge.textContent = this.crimsonSwarmActive
      ? `🔥 SWARM ${this.swarmJackpotMultiplier}X`
      : redAlert && alertObj
        ? `🚨 ${alertObj.targetLabel} ${alertObj.remaining.toFixed(0)}s`
        : rallyActive && rallyObj
          ? `📡 RALLY ${rallyObj.progress}/${rallyObj.goal} · ${rallyObj.remaining.toFixed(0)}s`
          : this.wizardModeActive
            ? '★ 3X WIZARD MODE'
            : '⚡ ALL STEMS LIVE';

    // Ultra-Slim Top Notice Bar (Essential Timed Features, Red Alerts & Ball/Portal Locks Only)
    if (this.elTopNoticeBar) {
      const hold = this.getActiveHoldState();
      const shieldTimer = this.physicsEngine.shieldActiveTimer;
      const bar = this.elTopNoticeBar;

      const setTopNotice = (
        modeClass: string,
        badge: string,
        text: string,
        timeText: string,
        pct: number,
        urgent = false,
      ) => {
        bar.className = `visible ${modeClass}${urgent ? ' urgent' : ''}`;
        if (this.elTopNoticeBadge) this.elTopNoticeBadge.textContent = badge;
        if (this.elTopNoticeText) this.elTopNoticeText.textContent = text;
        if (this.elTopNoticeTimer) this.elTopNoticeTimer.textContent = timeText;
        if (this.elTopNoticeFill) {
          this.elTopNoticeFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
        }
      };

      if (hold) {
        const pct = (hold.remaining / Math.max(0.01, hold.duration)) * 100;
        setTopNotice('mode-hold', 'LOCK HOLD', hold.label, `${hold.remaining.toFixed(1)}s`, pct);
      } else if (this.cityTransitionPauseTimer > 0) {
        const pct = (this.cityTransitionPauseTimer / 1.25) * 100;
        setTopNotice(
          'mode-city-pause',
          'CITY JUMP',
          `ENTERING ${city.name} · READY FLIPPERS`,
          `${this.cityTransitionPauseTimer.toFixed(1)}s`,
          pct,
        );
      } else if (redAlert && alertObj) {
        const pct = (alertObj.remaining / Math.max(0.01, alertObj.duration)) * 100;
        const targetPrompt = this.physicsEngine.hasBallInShooter()
          ? `LAUNCH & HIT ${alertObj.targetLabel}!`
          : `HIT ${alertObj.targetLabel} NOW!`;
        setTopNotice(
          'mode-red-alert',
          'RED ALERT',
          targetPrompt,
          `${alertObj.remaining.toFixed(1)}s`,
          pct,
          alertObj.remaining <= 5,
        );
      } else if (rallyActive && rallyObj) {
        const remainingLabels = CREW_ASSIST_SPOTS.filter(
          (s) => rallyObj.litShots.includes(s.id) && !rallyObj.completedShots.includes(s.id),
        )
          .slice(0, 2)
          .map((s) => s.label)
          .join(' · ');
        const pct = (rallyObj.progress / Math.max(1, rallyObj.goal)) * 100;
        setTopNotice(
          'mode-rally',
          'SIGNAL RALLY',
          `ASSIST ${rallyObj.progress}/${rallyObj.goal} · ${remainingLabels}`,
          `${rallyObj.remaining.toFixed(1)}s`,
          pct,
          rallyObj.remaining <= 8,
        );
      } else if (this.screenState === 'playing' && shieldTimer > 0) {
        const pct = (shieldTimer / 10) * 100;
        setTopNotice('mode-shield', 'SAFE ZONE', 'DRAIN BARRIER ACTIVE', `${shieldTimer.toFixed(1)}s`, pct);
      } else {
        bar.className = '';
      }
    }

    if (this.elHandoffToast) {
      const showToast = this.handoffToastTimer > 0;
      this.elHandoffToast.classList.toggle('active', showToast);
      if (showToast) {
        if (this.elHandoffKicker) this.elHandoffKicker.textContent = this.handoffToastKicker;
        if (this.elHandoffBody) this.elHandoffBody.textContent = this.handoffToastBody;
      }
    }

    // Crew Roster
    this.elCrewCount.textContent = `${this.crewRecruited.length}/${CREW_ROLES.length}`;
    this.elCrewBadges.forEach((el) => {
      const role = el.dataset.role as CrewRoleId | undefined;
      if (role) {
        el.classList.toggle('recruited', this.crewRecruited.includes(role));
      }
    });

    // Spray-Can Plunger Gauge
    if (this.elSkillshotGauge) {
      const showGauge = this.screenState === 'playing' && this.physicsEngine.hasBallInShooter();
      this.elSkillshotGauge.classList.toggle('hidden', !showGauge);
      if (showGauge) {
        const power = this.physicsEngine.plungerCharge;
        const pct = Math.round(power * 100);
        const inSweet = power >= SKILLSHOT_POWER_MIN && power <= SKILLSHOT_POWER_MAX;
        this.elSkillshotGauge.classList.toggle('sweet', inSweet);
        if (this.elSkillshotFill) this.elSkillshotFill.style.width = `${pct}%`;
        if (this.elSkillshotNeedle) this.elSkillshotNeedle.style.left = `${pct}%`;
        if (this.elSkillshotPct) this.elSkillshotPct.textContent = `${pct}%`;
        if (this.elSkillshotStatus) {
          this.elSkillshotStatus.textContent = inSweet
            ? '★ RELEASE! SWEET SPOT ★'
            : power > 0
              ? 'AIM GOLD-GREEN (56–74%)'
              : 'HOLD SPACE · TARGET O LANE';
        }
      }
    }

    // Signal App Radio Ticker (single-line compact + full hover tooltip)
    const activeMsg =
      this.customFeedTimer > 0 && this.customFeedMessage
        ? this.customFeedMessage
        : city.radioMessages[this.radioIdx % city.radioMessages.length];
    this.elRadio.textContent = activeMsg;
    this.elRadio.title = activeMsg;
    if (this.elRadioPrev) {
      this.elRadioPrev.textContent = this.prevFeedMessage;
    }
    if (this.elRadioChannel) {
      const activeVo = this.voiceover.getActiveSpeakerLabel();
      this.elRadioChannel.textContent = activeVo
        ? `● ${activeVo}`
        : redAlert && alertObj
          ? `ALERT ${alertObj.remaining.toFixed(0)}s`
          : rallyActive && rallyObj
            ? `RALLY ${rallyObj.remaining.toFixed(0)}s`
            : `CH-${String(this.cityIndex + 1).padStart(2, '0')}`;
    }
    if (this.elRadioPanel) {
      const flashing = this.radioFlashTimer > 0;
      this.elRadioPanel.classList.toggle('incoming', (flashing && this.radioFlashKind === 'incoming') || rallyActive);
      this.elRadioPanel.classList.toggle('alert', (flashing && this.radioFlashKind === 'alert') || redAlert);
      this.elRadioPanel.title = activeMsg;
    }
  }

  public getRenderContext() {
    const movingSpot = this.getActiveMovingShotSpot();
    const city = this.getCurrentCity();
    return {
      multiballActive: this.multiballActive,
      crimsonSwarmActive: this.crimsonSwarmActive,
      redAlertActive: this.isRedAlertActive(),
      activeRedAlert: this.activeRedAlert,
      activeSignalRally: this.activeSignalRally,
      isTitle: this.screenState === 'title',
      portalOpen: this.isPortalOpen(),
      nextCity: this.getNextCity(),
      vaultLocks: this.vaultLocks,
      suppliesCarried: this.suppliesCarried,
      tagShotLit: this.tagShotLit,
      collabMuralStage: this.collabMuralStage,
      collabMuralGoal: this.collabMuralGoal,
      cityGateCharge: this.cityGateCharge,
      cityGateGoal: this.cityGateGoal,
      cityGateOpen: this.cityGateOpen,
      inFlowState: this.isInFlowState(),
      wizardModeActive: this.wizardModeActive,
      movingShotPos: movingSpot ? { x: movingSpot.x, y: movingSpot.y } : null,
      activeHold: this.getActiveHoldState(),
      cityTemp: this.cityTemp,
      bumperPowerLevel: this.bumperPowerLevel,
      storyLightingMode: this.getStoryLightingMode(),
      wallTrapdoor: city.variation.trapdoor ?? null,
      challengeType: city.challengeType,
      challengeComplete: this.completedCities.has(city.id),
    };
  }

  public stepSimulation(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.updateStoryIntro(clampedDt);
    if (this.nudgeCooldown > 0) this.nudgeCooldown = Math.max(0, this.nudgeCooldown - clampedDt);
    if (this.customFeedTimer > 0) this.customFeedTimer = Math.max(0, this.customFeedTimer - clampedDt);
    if (this.radioFlashTimer > 0) this.radioFlashTimer = Math.max(0, this.radioFlashTimer - clampedDt);
    if (this.handoffToastTimer > 0) this.handoffToastTimer = Math.max(0, this.handoffToastTimer - clampedDt);
    if (this.solarOverdriveTimer > 0) this.solarOverdriveTimer = Math.max(0, this.solarOverdriveTimer - clampedDt);
    if (this.transitTransferTimer > 0) {
      this.transitTransferTimer = Math.max(0, this.transitTransferTimer - clampedDt);
      if (this.transitTransferTimer <= 0) this.lastTransitKind = null;
    }
    if (this.collabMuralResetTimer > 0) {
      this.collabMuralResetTimer = Math.max(0, this.collabMuralResetTimer - clampedDt);
      if (this.collabMuralResetTimer <= 0 && this.collabMuralStage >= COLLAB_MURAL_GOAL) {
        this.collabMuralStage = 0;
      }
    }

    if (this.calloutTimer > 0) {
      this.calloutTimer -= clampedDt;
      if (this.calloutTimer <= 0) {
        this.elCallout.classList.remove('visible', 'epic', 'victory');
      }
    }

    if (this.flowComboTimer > 0) {
      this.flowComboTimer = Math.max(0, this.flowComboTimer - clampedDt);
      if (this.flowComboTimer <= 0) {
        this.flowCombo = 0;
        this.lastFlowShotId = '';
      }
    }

    this.radioTimer += clampedDt;
    if (this.radioTimer >= 6.5) {
      this.radioTimer = 0;
      this.radioIdx = (this.radioIdx + 1) % this.getCurrentCity().radioMessages.length;
    }

    if (this.screenState === 'playing' && !this.paused) {
      this.pollGamepad();

      // Brief breathing pause during live city transitions so players can take in the new city backdrop & goal
      if (this.cityTransitionPauseTimer > 0) {
        this.cityTransitionPauseTimer = Math.max(0, this.cityTransitionPauseTimer - clampedDt);
        this.syncHud();
        return;
      }

      const ballInShooter = this.physicsEngine.hasBallInShooter();

      if (this.ballSaveTimer > 0 && !ballInShooter) {
        this.ballSaveTimer = Math.max(0, this.ballSaveTimer - clampedDt);
      }

      if (this.goldSpraycanTimer > 0 && !ballInShooter) {
        this.goldSpraycanTimer = Math.max(0, this.goldSpraycanTimer - clampedDt);
      }

      // City-specific rising Heat Index (Los Angeles & Miami)
      const activeCity = this.getCurrentCity();
      if (activeCity.variation.kind === 'heat_surge' && !ballInShooter) {
        this.cityTemp = Math.min(112, this.cityTemp + clampedDt * 1.45);
      }

      // Timed Signal App Rally Mode countdown (pauses while ball is waiting in shooter lane)
      if (this.activeSignalRally) {
        if (!ballInShooter) {
          this.activeSignalRally.remaining = Math.max(0, this.activeSignalRally.remaining - clampedDt);
          if (this.activeSignalRally.remaining <= 0) {
            this.expireSignalRally();
          }
        }
      }

      // Timed Red Alert Emergency countdown (pauses while ball is waiting in shooter lane)
      if (this.activeRedAlert) {
        if (!ballInShooter) {
          this.activeRedAlert.remaining = Math.max(0, this.activeRedAlert.remaining - clampedDt);
          this.redAlertTimer = this.activeRedAlert.remaining;
          if (this.activeRedAlert.remaining <= 0) {
            this.expireRedAlert();
          }
        }
      } else if (!ballInShooter && !this.multiballActive && !this.wizardModeActive && !this.activeSignalRally) {
        // Periodic City Emergency Call during normal play (fires in every city!)
        this.redAlertCooldown -= clampedDt;
        if (this.redAlertCooldown <= 0) {
          const reason: RedAlertReason =
            activeCity.challengeType === 'disappearing_wall' && !this.completedCities.has(activeCity.id)
              ? 'buff_crew'
              : 'city_emergency';
          this.triggerRedAlert(18, reason);
        }
      }

      // Timed City Challenge (Heatwave Cooling Run)
      const city = activeCity;
      if (city.challengeTimeLimit > 0 && !this.completedCities.has(city.id) && !ballInShooter) {
        this.challengeTimer -= clampedDt;
        if (this.challengeTimer <= 15 && !this.heatwaveWarned) {
          this.heatwaveWarned = true;
          this.triggerRedAlert(15, 'heatwave_surge');
          this.voiceover.speakChallengeConcern(city);
        }
        if (this.challengeTimer <= 0) {
          this.challengeTimer = city.challengeTimeLimit;
          this.challengeProgress = 0;
          this.heatwaveWarned = false;
          this.pushSignalFeed(`${city.name} // Heatwave timer reset! Chain 4 Ramp shots!`, 'alert', 'HEATWAVE ALERT');
        }
      }

      // Disappearing Wall moving lit shot timer (triggers Buff-Crew Red Alert race when buff crew moves!)
      if (city.challengeType === 'disappearing_wall' && !this.completedCities.has(city.id) && !ballInShooter) {
        this.movingShotTimer -= clampedDt;
        if (this.movingShotTimer <= 0) {
          this.movingShotTimer = 7.0;
          this.movingShotIndex = (this.movingShotIndex + 1) % DISAPPEARING_WALL_SPOTS.length;
          if (!this.activeRedAlert) {
            this.triggerRedAlert(16, 'buff_crew');
          }
        }
      }

      this.physicsEngine.step(clampedDt);
    }

    this.hudSyncAccum += clampedDt;
    if (this.hudDirty || this.physicsEngine.plungerCharging || this.hudSyncAccum >= 0.08) {
      this.syncHud();
    }
  }

  private startLoop(): void {
    const tick = (now: number) => {
      this.timer.update(now);
      const dt = Math.min(this.timer.getDelta(), 0.05);
      this.stepSimulation(dt);
      this.table3d.syncAndRender(dt, this.physicsEngine, this.getRenderContext());
    };
    this.setUpXR();
    // setAnimationLoop runs on the page's frames and, in a headset, on the headset's frames
    this.table3d.renderer.setAnimationLoop(tick);
  }

  /** VR: the shared XR kit (tables-src/xrkit) with SIGNAL's playfield, street, controls and score panel. */
  private setUpXR(): void {
    const t3 = this.table3d;
    const pf = PinballTable3D.PLAYFIELD;
    const half = pf.length / 2;
    const frontCenter = new THREE.Vector3(0, -half * Math.sin(pf.slope), half * Math.cos(pf.slope));
    const floorY = -4.4;
    const outerW = pf.width + 1.1;
    t3.xr = new XRKit({
      renderer: t3.renderer,
      scene: t3.scene,
      playfield: { frontCenter, width: pf.width, length: pf.length, cabinetWidth: outerW },
      room: {
        floorDepth: frontCenter.y - floorY,
        table: t3.tableRoot,
        // the city sits on one dark street-level plinth down to your floor, so no building floats in the air
        stand: { topY: -0.3, corners: [], floorColor: 0x1a1a1f, slab: { topY: -0.3, color: 0x2a2423 } },
      },
      stances: [
        { name: 'Cabinet', playfieldWidthM: 0.52, frontHeightM: 0.9, standM: 0.24 },
        // sized and placed so the whole table sits inside the Meta VR Glasses' recommended 58° x 54° view
        { name: 'Tabletop', playfieldWidthM: 1.2, frontHeightM: 0.8, standM: 0.95 },
        { name: 'Overlook', playfieldWidthM: 2.2, frontHeightM: 0.5, standM: 0.2 },
      ],
      flipper: (side, down) => {
        if (down) {
          this.audio.unlockAndStartBgm();
          this.voiceover.unlock();
        }
        if (this.introActive) return;
        this.pressFlipper(side, down);
      },
      plunger: (down) => {
        if (this.introActive) {
          if (down) this.skipStoryIntro();
          return;
        }
        if (this.screenState !== 'playing') return;
        if (down) {
          if (this.physicsEngine.hasBallInShooter()) this.physicsEngine.plungerCharging = true;
        } else {
          this.physicsEngine.releasePlunger();
        }
      },
      // hand plunger: the knob's pull sets the launch power (the skill-shot sweet spot included)
      plungerPull: (pull) => {
        if (this.screenState !== 'playing' || !this.physicsEngine.hasBallInShooter()) return;
        this.physicsEngine.plungerCharging = false;
        this.physicsEngine.plungerCharge = pull ?? 0;
      },
      plungerFire: (power) => {
        if (this.introActive) {
          this.skipStoryIntro();
          return;
        }
        if (this.screenState !== 'playing') return;
        this.physicsEngine.releasePlunger(power);
      },
      nudge: () => this.triggerNudge(),
      start: () => {
        if (this.screenState === 'playing') return;
        this.audio.unlockAndStartBgm();
        this.voiceover.unlock();
        if (this.screenState === 'gameover') this.commitHighScore();
        this.startNewGame(false);
      },
      hud: () => {
        const city = this.getCurrentCity();
        const playing = this.screenState === 'playing';
        const done = this.completedCities.has(city.id);
        return {
          title: 'SIGNAL',
          score: this.score.toLocaleString('en-US'),
          accent: '#ff4fd8',
          playing,
          lines: playing
            ? [
                { text: `BALL ${this.ballNumber}/${this.maxBalls}   ${this.multiplier}X`, color: '#ffd23f' },
                { text: `${city.name.toUpperCase()}  ${this.cityIndex + 1}/${CITIES.length}`, color: '#5ef2ff' },
                {
                  text: `${city.challengeName.toUpperCase()} ${done ? 'CLEAR' : `${this.challengeProgress}/${city.challengeGoal}`}`,
                  color: '#9dff5e',
                },
                { text: `CITIES CLEARED ${this.completedCities.size}/${CITIES.length}`, color: '#ff8ad8' },
              ]
            : [
                { text: this.screenState === 'gameover' ? 'GAME OVER' : 'ART & DESIGN BY EVO', color: '#ffd23f' },
                { text: 'START: PANEL, A BUTTON OR PULL THE KNOB', color: '#e6e6ff' },
                { text: 'B / Y: SWITCH VIEW', color: '#e6e6ff' },
              ],
          message: this.calloutTimer > 0 ? (this.elCalloutTitle.textContent ?? '') : '',
        };
      },
      onActiveChange: (active) => {
        document.body.classList.toggle('in-xr', active);
      },
      fonts: { display: 'Audiowide, system-ui, sans-serif', body: 'ChakraPetch, system-ui, sans-serif' },
    });

    // controller rumble, from the table's own sound events (each fires at the moment it should be felt)
    const sfx: Record<string, XRHapticPattern | [XRHapticPattern, number, XRHapticSide?]> = {
      bumper: 'bumper',
      slingshot: 'slingshot',
      target: 'target',
      comm_relay: 'target',
      plunger: ['launch', 1, 'right'],
      shield_bounce: 'ball_save',
      shield_on: ['ball_save', 0.7],
      multiball: 'multiball',
      city_switch: ['jackpot', 0.9],
      drain: 'drain',
    };
    t3.xr.tap(this.audio, {
      playSfx: (key: string) =>
        key === 'nudge'
          ? this.tiltWarnings >= 3
            ? 'tilt'
            : this.tiltWarnings >= 2
              ? 'tilt_warning'
              : 'nudge'
          : (sfx[key] ?? null),
      playRampClimb: (side: 'left' | 'right') => ['ramp', 1, side],
      playSubwayWhoosh: (side: 'left' | 'right') => ['ramp', 0.8, side],
      playWallPortalWarp: (side: 'left' | 'right') => ['ramp', 0.8, side],
      playOrbitWhoosh: (side: 'left' | 'right') => ['rollover', 1.2, side],
      playHoldKickout: () => ['lock', 0.8],
      playGoldFlipperSpark: () => 'flipper_hit',
      playCityPortalTravel: (isPreview: boolean) => (isPreview ? null : 'multiball'),
      playCelebrationSfx: (tier: string) => (tier === 'wizard_win' || tier === 'city_clear' ? 'multiball' : 'jackpot'),
    });
  }

  public dispose(): void {
    this.table3d.renderer.setAnimationLoop(null);
    this.audio.dispose();
    this.voiceover.stop();
    window.removeEventListener('resize', this.resizeHandler);
    window.removeEventListener('keydown', this.keydownHandler);
    window.removeEventListener('keyup', this.keyupHandler);
  }
}
