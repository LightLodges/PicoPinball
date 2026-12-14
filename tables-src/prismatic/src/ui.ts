import {
  ART_STYLE_FILTERS,
  BACKGLASS_DECAL_CATALOG,
  EVO_ART_CATALOG,
  FRONT_CABINET_ART_CATALOG,
  GAME_MODES,
  MAX_BALLS_PER_GAME,
  TYCOON_UPGRADES,
  VIDEO_MODE_PRESETS,
  WIREFRAME_ART_CATALOG,
  buildArtPackageManifest,
  getArtById,
  getArtStyleById,
  getBackglassDecalById,
  getFrontCabinetArtById,
  getGameModeById,
  getUpgradeCost,
  registerCustomArt,
} from './config';
import {
  PinballTableEngine,
  SKILL_SHOT_SWEET_MAX,
  SKILL_SHOT_SWEET_MIN,
  countBoardCollected,
} from './physics';
import { MAX_LEADERBOARD_ENTRIES } from './platform';
import { ArtAsset, BackglassDecalId, GameModeId, LeaderboardEntry, PlayerCount, UpgradeKey } from './types';

const INITIALS_CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const FALLBACK_PLAY_URL = 'https://play.prismatic-pinball.example';

export interface UICallbacks {
  onStartGame: (players: PlayerCount) => void;
  onUnlockAudio: () => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onUpdateRemix: () => void;
  onRegisterCustomArt: (art: ArtAsset) => void;
  onSelectMode: (modeId: GameModeId) => void;
  onTriggerMeteorStorm: () => void;
  onTriggerVideoMode: () => void;
  onTriggerPrismaticSource: () => void;
  onTriggerWizardMode: () => void;
  onCycleCity: () => void;
  onCycleCamera: () => void;
  onFlipperInput: (side: 'left' | 'right', pressed: boolean) => void;
  onPlungerInput: (charging: boolean) => void;
  onNudgeInput: () => void;
  onGetLeaderboard: () => LeaderboardEntry[];
  onSaveLeaderboardScore: (initials: string, score: number) => LeaderboardEntry | null;
  onCaptureTableSnapshot?: () => HTMLCanvasElement | null;
}

export class ArcadeUIController {
  private engine: PinballTableEngine;
  private cb: UICallbacks;
  private selectedPlayers: PlayerCount = 1;
  private openDrawer: 'none' | 'remix' | 'tycoon' = 'none';
  private preloadedArt: HTMLImageElement[] = [];
  private loadedArtImages = new Map<string, HTMLImageElement>();
  private artCanvases = new Map<string, { canvas: HTMLCanvasElement; artId: string; applyStyle: boolean }>();

  // Leaderboard & Game Over session state
  private initialsChars: [string, string, string] = ['A', 'A', 'A'];
  private activeInitialSlot = 0;
  private scoreSavedForSession = false;
  private highlightedEntryId: string | null = null;
  private wasGameOver = false;
  private lastGameOverScore = 0;
  private lastGameOverWinnerLabel = 'P1';

  // Cached DOM references
  private titleOverlay: HTMLElement;
  private gameoverOverlay: HTMLElement;
  private drawerBackdrop: HTMLElement;
  private remixDrawer: HTMLElement;
  private tycoonDrawer: HTMLElement;
  private cabinetBg: HTMLElement;
  private backglassFrame: HTMLElement | null;
  private backglassDecalLayer: HTMLElement | null;
  private backglassImg: HTMLImageElement;
  private backglassCanvas: HTMLCanvasElement | null;
  private leftPosterFrame: HTMLElement | null;
  private leftPosterImg: HTMLImageElement | null;
  private leftPosterCanvas: HTMLCanvasElement | null;
  private leftPosterTitle: HTMLElement | null;
  private leftPosterSub: HTMLElement | null;
  private mobileBackglassImg: HTMLImageElement;
  private rightArtFrame: HTMLElement | null;
  private rightArtImg: HTMLImageElement | null;
  private rightArtCanvas: HTMLCanvasElement | null;
  private titleHeroImg: HTMLImageElement | null;
  private titleHeroCanvas: HTMLCanvasElement | null;
  private gameoverArtImg: HTMLImageElement | null;
  private gameoverArtCanvas: HTMLCanvasElement | null;
  private tycoonArtImg: HTMLImageElement | null;
  private tycoonArtCanvas: HTMLCanvasElement | null;
  private remixPreviewBg: HTMLImageElement | null;
  private remixPreviewBgCanvas: HTMLCanvasElement | null;
  private remixPreviewPf: HTMLImageElement | null;
  private remixPreviewPfCanvas: HTMLCanvasElement | null;
  private remixPreviewBgLabel: HTMLElement | null;
  private remixPreviewPfLabel: HTMLElement | null;
  private titleArtStrip: HTMLElement | null;
  private backglassTitle: HTMLElement;
  private modePillGrid: HTMLElement | null;
  private modePillBtns = new Map<GameModeId, HTMLButtonElement>();
  private scoreP1: HTMLElement;
  private scoreP2: HTMLElement;
  private p2Card: HTMLElement;
  private p1Card: HTMLElement;
  private ballVal: HTMLElement;
  private multVal: HTMLElement;
  private creditsVal: HTMLElement;
  private highScoreVal: HTMLElement;
  private mobileScore: HTMLElement;
  private mobileScoreDelta: HTMLElement | null;
  private mobileBall: HTMLElement;
  private mobileCredits: HTMLElement;
  private scoreFeedList: HTMLElement | null;
  private scoreFeedLastMult: HTMLElement | null;
  private lastScoreFeedTopId = -1;
  private scienceCard: HTMLElement | null;
  private scienceCanvas: HTMLCanvasElement | null;
  private scienceTitle: HTMLElement | null;
  private scienceFormula: HTMLElement | null;
  private lastScienceId = -1;
  private evoBulbs: HTMLElement[];
  private mobileEvoBulbs: HTMLElement[];
  private ballsLeds: HTMLElement[];
  private steelLeds: HTMLElement[];
  private lockLeds: HTMLElement[];
  private lockQuadLed: HTMLElement | null;
  private cavesVal: HTMLElement | null;
  private cluesVal: HTMLElement | null;
  private boardCollectVal: HTMLElement | null;
  private ballsInPlayVal: HTMLElement | null;
  private flipperPowerVal: HTMLElement | null;
  private prismaticBar: HTMLElement | null;
  private prismaticPct: HTMLElement | null;
  private prismaticBtn: HTMLButtonElement | null;
  private wizardBar: HTMLElement | null;
  private wizardProgressVal: HTMLElement | null;
  private postLeftPill: HTMLElement | null;
  private postRightPill: HTMLElement | null;
  private rightModeBadge: HTMLElement | null;
  private physModVal: HTMLElement | null;
  private ebStatusVal: HTMLElement | null;
  private comboVal: HTMLElement;
  private portalBar: HTMLElement;
  private portalPct: HTMLElement;
  private rampCounts: HTMLElement[];
  private vaultStatus: HTMLElement | null;
  private lastEventVal: HTMLElement;
  private gameoverSummary: HTMLElement;
  private tycoonCreditsVal: HTMLElement;
  private tycoonList: HTMLElement;
  private backglassGrid: HTMLElement;
  private backglassDecalGrid: HTMLElement | null;
  private frontCabinetArtGrid: HTMLElement | null;
  private cityGrid: HTMLElement;
  private artStyleGrid: HTMLElement | null;
  private wireframeArtGrid: HTMLElement | null;
  private videoPresetGrid: HTMLElement;
  private customPromptInput: HTMLInputElement;
  private toggleGridChk: HTMLInputElement;
  private toggleClearTableChk: HTMLInputElement | null;
  private toggleVoiceChk: HTMLInputElement;
  private toggleBgmChk: HTMLInputElement;
  private toggleSfxChk: HTMLInputElement;
  private bgmQuickBtn: HTMLButtonElement | null;
  private ambientVolSlider: HTMLInputElement | null;
  private skillShotMeter: HTMLElement | null;
  private ssmNeedle: HTMLElement | null;
  private ssmStatus: HTMLElement | null;
  private lbEntryBox: HTMLElement | null;
  private lbEntryTitle: HTMLElement | null;
  private lbCharBtns: (HTMLButtonElement | null)[] = [];
  private lbSaveBtn: HTMLButtonElement | null;
  private leaderboardList: HTMLElement | null;
  private screenshotBtn: HTMLButtonElement | null;
  private shareBtn: HTMLButtonElement | null;
  private shareStatusEl: HTMLElement | null;

  constructor(engine: PinballTableEngine, cb: UICallbacks) {
    this.engine = engine;
    this.cb = cb;

    const byId = <T extends HTMLElement>(id: string): T => {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing UI element #${id}`);
      return el as T;
    };
    const optById = <T extends HTMLElement>(id: string): T | null =>
      document.getElementById(id) as T | null;

    this.skillShotMeter = optById('skill-shot-meter');
    this.ssmNeedle = optById('ssm-needle');
    this.ssmStatus = optById('ssm-status');

    this.titleOverlay = byId('title-overlay');
    this.gameoverOverlay = byId('gameover-overlay');
    this.drawerBackdrop = byId('drawer-backdrop');
    this.remixDrawer = byId('remix-drawer');
    this.tycoonDrawer = byId('tycoon-drawer');
    this.cabinetBg = byId('cabinet-bg');
    this.backglassFrame = optById('backglass-frame');
    this.backglassDecalLayer = optById('backglass-decal-layer');
    this.backglassImg = byId<HTMLImageElement>('backglass-img');
    this.backglassCanvas = optById<HTMLCanvasElement>('backglass-canvas');
    this.leftPosterFrame = optById('left-poster-frame');
    this.leftPosterImg = optById<HTMLImageElement>('left-poster-img');
    this.leftPosterCanvas = optById<HTMLCanvasElement>('left-poster-canvas');
    this.leftPosterTitle = optById('left-poster-title');
    this.leftPosterSub = optById('left-poster-sub');
    this.mobileBackglassImg = byId<HTMLImageElement>('mobile-bg-img');
    this.rightArtFrame = optById('right-art-frame');
    this.rightArtImg = optById<HTMLImageElement>('right-art-img');
    this.rightArtCanvas = optById<HTMLCanvasElement>('right-art-canvas');
    this.titleHeroImg = optById<HTMLImageElement>('title-hero-img');
    this.titleHeroCanvas = optById<HTMLCanvasElement>('title-hero-canvas');
    this.gameoverArtImg = optById<HTMLImageElement>('gameover-art-img');
    this.gameoverArtCanvas = optById<HTMLCanvasElement>('gameover-art-canvas');
    this.tycoonArtImg = optById<HTMLImageElement>('tycoon-art-img');
    this.tycoonArtCanvas = optById<HTMLCanvasElement>('tycoon-art-canvas');
    this.remixPreviewBg = optById<HTMLImageElement>('remix-preview-bg');
    this.remixPreviewBgCanvas = optById<HTMLCanvasElement>('remix-preview-bg-canvas');
    this.remixPreviewPf = optById<HTMLImageElement>('remix-preview-pf');
    this.remixPreviewPfCanvas = optById<HTMLCanvasElement>('remix-preview-pf-canvas');
    this.remixPreviewBgLabel = optById('remix-preview-bg-label');
    this.remixPreviewPfLabel = optById('remix-preview-pf-label');
    this.titleArtStrip = optById('title-art-strip');
    this.backglassTitle = byId('backglass-title');
    this.modePillGrid = optById('mode-pill-grid');
    this.scoreP1 = byId('score-p1');
    this.scoreP2 = byId('score-p2');
    this.p1Card = byId('p1-card');
    this.p2Card = byId('p2-card');
    this.ballVal = byId('ball-val');
    this.multVal = byId('mult-val');
    this.creditsVal = byId('credits-val');
    this.highScoreVal = byId('highscore-val');
    this.mobileScore = byId('mobile-score');
    this.mobileScoreDelta = optById('mobile-score-delta');
    this.mobileBall = byId('mobile-ball');
    this.mobileCredits = byId('mobile-credits');
    this.scoreFeedList = optById('score-feed-list');
    this.scoreFeedLastMult = optById('score-feed-last-mult');
    this.scienceCard = optById('science-overlay-card');
    this.scienceCanvas = optById<HTMLCanvasElement>('science-diagram-canvas');
    this.scienceTitle = optById('science-title');
    this.scienceFormula = optById('science-formula');
    this.evoBulbs = [byId('evo-0'), byId('evo-1'), byId('evo-2')];
    this.mobileEvoBulbs = [byId('mevo-0'), byId('mevo-1'), byId('mevo-2')];
    this.ballsLeds = [0, 1, 2, 3, 4].map((i) => byId(`balls-led-${i}`));
    this.steelLeds = [0, 1, 2, 3, 4].map((i) => byId(`steel-led-${i}`));
    this.lockLeds = [0, 1, 2].map((i) => optById(`lock-led-${i}`)).filter((el): el is HTMLElement => Boolean(el));
    this.lockQuadLed = optById('lock-led-quad');
    this.cavesVal = optById('caves-val');
    this.cluesVal = optById('clues-val');
    this.boardCollectVal = optById('board-collect-val');
    this.ballsInPlayVal = optById('balls-in-play-val');
    this.flipperPowerVal = optById('flipper-power-val');
    this.prismaticBar = optById('prismatic-bar');
    this.prismaticPct = optById('prismatic-pct');
    this.prismaticBtn = optById<HTMLButtonElement>('prismatic-source-btn');
    this.wizardBar = optById('wizard-bar');
    this.wizardProgressVal = optById('wizard-progress-val');
    this.postLeftPill = optById('post-left-pill');
    this.postRightPill = optById('post-right-pill');
    this.rightModeBadge = optById('right-mode-badge');
    this.physModVal = optById('phys-mod-val');
    this.ebStatusVal = optById('eb-status-val');
    this.comboVal = byId('combo-val');
    this.portalBar = byId('portal-bar');
    this.portalPct = byId('portal-pct');
    this.rampCounts = [byId('ramp-0'), byId('ramp-1'), byId('ramp-2')];
    this.vaultStatus = optById('vault-status');
    this.lastEventVal = byId('last-event-val');
    this.gameoverSummary = byId('gameover-summary');
    this.tycoonCreditsVal = byId('tycoon-credits-val');
    this.tycoonList = byId('tycoon-list');
    this.backglassGrid = byId('backglass-grid');
    this.backglassDecalGrid = optById('backglass-decal-grid');
    this.frontCabinetArtGrid = optById('front-cabinet-art-grid');
    this.cityGrid = byId('city-grid');
    this.artStyleGrid = optById('art-style-grid');
    this.wireframeArtGrid = optById('wireframe-art-grid');
    this.videoPresetGrid = byId('video-preset-grid');
    this.customPromptInput = byId<HTMLInputElement>('custom-prompt-input');
    this.toggleGridChk = byId<HTMLInputElement>('toggle-grid');
    this.toggleClearTableChk = optById<HTMLInputElement>('toggle-clear-table');
    this.toggleVoiceChk = byId<HTMLInputElement>('toggle-voice');
    this.toggleBgmChk = byId<HTMLInputElement>('toggle-bgm');
    this.toggleSfxChk = byId<HTMLInputElement>('toggle-sfx');
    this.bgmQuickBtn = optById<HTMLButtonElement>('bgm-quick-btn');
    this.ambientVolSlider = optById<HTMLInputElement>('ambient-vol-slider');
    this.lbEntryBox = optById('lb-entry-box');
    this.lbEntryTitle = optById('lb-entry-title');
    this.lbCharBtns = [0, 1, 2].map((i) => optById<HTMLButtonElement>(`lb-char-${i}`));
    this.lbSaveBtn = optById<HTMLButtonElement>('lb-save-btn');
    this.leaderboardList = optById('go-leaderboard-list');
    this.screenshotBtn = optById<HTMLButtonElement>('go-screenshot-btn');
    this.shareBtn = optById<HTMLButtonElement>('go-share-btn');
    this.shareStatusEl = optById('go-share-status');

    this.preloadArtwork();
    this.populateModePills();
    this.bindControls();
    this.populateTitleGallery();
    this.populateRemixDrawer();
    this.renderTycoonList();
    this.applyVisualTheme();
    this.syncHUD();
  }

  public onTextureImageLoaded(artId: string, img: HTMLImageElement): void {
    if (!img || img.naturalWidth === 0) return;
    this.loadedArtImages.set(artId, img);
    this.repaintAllArtCanvases();
  }

  private drawImageCoverToCanvas(
    canvas: HTMLCanvasElement,
    img: HTMLImageElement,
    cssFilter = 'none'
  ): void {
    if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) return;
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(160, Math.round((rect.width || canvas.clientWidth || 240) * Math.min(window.devicePixelRatio || 1, 2)));
    const ch = Math.max(88, Math.round((rect.height || canvas.clientHeight || 132) * Math.min(window.devicePixelRatio || 1, 2)));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const canvasAspect = cw / ch;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (imgAspect > canvasAspect) {
      sw = img.naturalHeight * canvasAspect;
      sx = (img.naturalWidth - sw) * 0.5;
    } else {
      sh = img.naturalWidth / canvasAspect;
      sy = (img.naturalHeight - sh) * 0.5;
    }
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
    canvas.style.filter = cssFilter;
    canvas.style.opacity = '1';
  }

  private paintSlotCanvas(
    slotKey: string,
    canvas: HTMLCanvasElement | null,
    artId: string,
    applyStyle = true
  ): void {
    if (!canvas) return;
    this.artCanvases.set(slotKey, { canvas, artId, applyStyle });
    const img = this.loadedArtImages.get(artId);
    if (img && img.naturalWidth > 0) {
      const artStyle = getArtStyleById(this.engine.remix.artStyleId);
      this.drawImageCoverToCanvas(canvas, img, applyStyle ? artStyle.cssFilter : 'none');
    }
  }

  public repaintAllArtCanvases(): void {
    const artStyle = getArtStyleById(this.engine.remix.artStyleId);
    for (const [, entry] of this.artCanvases.entries()) {
      const img = this.loadedArtImages.get(entry.artId);
      if (img && img.naturalWidth > 0) {
        this.drawImageCoverToCanvas(entry.canvas, img, entry.applyStyle ? artStyle.cssFilter : 'none');
      }
    }
  }

  private preloadArtwork(): void {
    this.preloadedArt = EVO_ART_CATALOG.map((art) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        if (img.naturalWidth > 0) {
          this.loadedArtImages.set(art.id, img);
          this.repaintAllArtCanvases();
        }
      };
      img.src = art.src;
      return img;
    });
    const auroraImg = new Image();
    auroraImg.crossOrigin = 'anonymous';
    auroraImg.decoding = 'async';
    auroraImg.onload = () => {
      if (auroraImg.naturalWidth > 0) {
        this.loadedArtImages.set('__aurora_sky__', auroraImg);
      }
    };
    auroraImg.src = 'assets/art/aurora_sky.jpg';
    this.preloadedArt.push(auroraImg);
  }

  private populateModePills(): void {
    if (!this.modePillGrid) return;
    this.modePillGrid.innerHTML = '';
    this.modePillBtns.clear();
    for (const mode of GAME_MODES) {
      const modeArt = getArtById(mode.artId);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mode-pill-btn';
      btn.style.setProperty('--mode-c', mode.primaryColor);
      btn.style.backgroundImage = `url('${modeArt.src}')`;
      const cvs = document.createElement('canvas');
      cvs.className = 'art-canvas';
      btn.appendChild(cvs);
      const iconSpan = document.createElement('span');
      iconSpan.textContent = mode.icon;
      const nameSpan = document.createElement('span');
      nameSpan.textContent = mode.shortName;
      btn.appendChild(iconSpan);
      btn.appendChild(nameSpan);
      btn.title = `${mode.name} — ${mode.ruleTag}`;
      this.paintSlotCanvas(`mode_${mode.id}`, cvs, mode.artId, false);
      btn.addEventListener('click', () => {
        this.cb.onUnlockAudio();
        this.cb.onSelectMode(mode.id);
      });
      this.modePillGrid.appendChild(btn);
      this.modePillBtns.set(mode.id, btn);
    }
  }

  private populateTitleGallery(): void {
    if (!this.titleArtStrip) return;
    this.titleArtStrip.innerHTML = '';
    const artStyle = getArtStyleById(this.engine.remix.artStyleId);
    for (const art of EVO_ART_CATALOG.slice(0, 8)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `title-art-btn ${this.engine.remix.backglassId === art.id ? 'selected' : ''}`;
      btn.title = `${art.title} — Click to preview on cabinet`;
      const img = document.createElement('img');
      img.crossOrigin = 'anonymous';
      img.src = art.src;
      img.alt = art.title;
      img.loading = 'eager';
      img.style.filter = artStyle.cssFilter;
      img.onerror = () => {
        if (!img.src.endsWith('evo_prism_portal.jpg')) {
          img.src = 'assets/art/evo_prism_portal.jpg';
        }
      };
      btn.appendChild(img);
      const cvs = document.createElement('canvas');
      cvs.className = 'art-canvas';
      btn.appendChild(cvs);
      this.paintSlotCanvas(`title_thumb_${art.id}`, cvs, art.id, true);
      btn.addEventListener('click', () => {
        this.engine.remix.backglassId = art.id;
        this.applyVisualTheme();
        this.populateTitleGallery();
        this.populateRemixDrawer();
        this.cb.onUpdateRemix();
      });
      this.titleArtStrip.appendChild(btn);
    }
  }

  private bindControls(): void {
    const mode1Btn = document.getElementById('mode-1p-btn');
    const mode2Btn = document.getElementById('mode-2p-btn');
    const startBtn = document.getElementById('start-btn');
    const playAgainBtn = document.getElementById('play-again-btn');

    const selectPlayers = (count: PlayerCount) => {
      this.selectedPlayers = count;
      mode1Btn?.classList.toggle('active', count === 1);
      mode2Btn?.classList.toggle('active', count === 2);
    };

    mode1Btn?.addEventListener('click', () => selectPlayers(1));
    mode2Btn?.addEventListener('click', () => selectPlayers(2));

    startBtn?.addEventListener('click', () => {
      this.cb.onUnlockAudio();
      this.closeDrawers();
      this.cb.onStartGame(this.selectedPlayers);
      this.syncHUD();
    });

    playAgainBtn?.addEventListener('click', () => {
      this.cb.onUnlockAudio();
      this.closeDrawers();
      this.cb.onStartGame(this.selectedPlayers);
      this.syncHUD();
    });

    document.querySelectorAll('[data-open-drawer="remix"]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.cb.onUnlockAudio();
        this.openModal('remix');
      })
    );
    document.querySelectorAll('[data-open-drawer="tycoon"]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.cb.onUnlockAudio();
        this.openModal('tycoon');
      })
    );
    document.querySelectorAll('[data-action="cycle-city"]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.cb.onUnlockAudio();
        this.cb.onCycleCity();
        this.applyVisualTheme();
        this.populateRemixDrawer();
      })
    );
    document.querySelectorAll('[data-action="video-mode"]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.cb.onUnlockAudio();
        this.closeDrawers();
        this.cb.onTriggerVideoMode();
      })
    );
    document.querySelectorAll('[data-action="prismatic-source"]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.cb.onUnlockAudio();
        this.closeDrawers();
        this.cb.onTriggerPrismaticSource();
      })
    );
    document.querySelectorAll('[data-action="meteor-storm"]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.cb.onUnlockAudio();
        this.closeDrawers();
        this.cb.onTriggerMeteorStorm();
      })
    );
    document.querySelectorAll('[data-action="cycle-camera"]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.cb.onUnlockAudio();
        this.cb.onCycleCamera();
      })
    );
    document.querySelectorAll('[data-action="export-art-pack"]').forEach((btn) =>
      btn.addEventListener('click', () => {
        this.cb.onUnlockAudio();
        const manifest = buildArtPackageManifest(this.engine.remix);
        const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'prismatic-art-package.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.engine.triggerCallout(
          'ART PACKAGE EXPORTED',
          `BACKGLASS + PLAYFIELD + 3D WIREFRAME (${manifest.wireframe3D.style.title})`,
          '#00e5ff'
        );
      })
    );

    document.querySelectorAll('[data-close-drawer]').forEach((btn) =>
      btn.addEventListener('click', () => this.closeDrawers())
    );
    this.drawerBackdrop.addEventListener('click', (e) => {
      if (e.target === this.drawerBackdrop) this.closeDrawers();
    });

    this.customPromptInput.value = this.engine.remix.customPrompt;
    this.customPromptInput.addEventListener('input', () => {
      this.engine.remix.customPrompt = this.customPromptInput.value.slice(0, 120);
      this.cb.onUpdateRemix();
    });

    this.toggleGridChk.checked = this.engine.remix.wireframeGrid;
    this.toggleGridChk.addEventListener('change', () => {
      this.engine.remix.wireframeGrid = this.toggleGridChk.checked;
      this.cb.onUpdateRemix();
    });

    if (this.toggleClearTableChk) {
      this.toggleClearTableChk.checked = Boolean(this.engine.remix.clearTableMode);
      this.toggleClearTableChk.addEventListener('change', () => {
        this.engine.remix.clearTableMode = Boolean(this.toggleClearTableChk?.checked);
        this.cb.onUpdateRemix();
      });
    }

    this.toggleVoiceChk.checked = this.engine.remix.voiceoversEnabled;
    this.toggleVoiceChk.addEventListener('change', () => {
      this.engine.remix.voiceoversEnabled = this.toggleVoiceChk.checked;
      this.cb.onUpdateRemix();
    });

    const syncMusicBtnLabel = () => {
      if (this.bgmQuickBtn) {
        this.bgmQuickBtn.textContent = this.engine.remix.bgmEnabled ? 'MUSIC: ON' : 'MUSIC: MUTE';
        this.bgmQuickBtn.classList.toggle('primary', this.engine.remix.bgmEnabled);
      }
      this.toggleBgmChk.checked = this.engine.remix.bgmEnabled;
      if (this.ambientVolSlider) {
        this.ambientVolSlider.value = String(Math.round((this.engine.remix.ambientVolume ?? 0.72) * 100));
      }
    };
    syncMusicBtnLabel();

    this.toggleBgmChk.addEventListener('change', () => {
      this.cb.onUnlockAudio();
      this.engine.remix.bgmEnabled = this.toggleBgmChk.checked;
      syncMusicBtnLabel();
      this.cb.onUpdateRemix();
    });

    this.bgmQuickBtn?.addEventListener('click', () => {
      this.cb.onUnlockAudio();
      this.engine.remix.bgmEnabled = !this.engine.remix.bgmEnabled;
      syncMusicBtnLabel();
      this.cb.onUpdateRemix();
    });

    this.ambientVolSlider?.addEventListener('input', () => {
      this.cb.onUnlockAudio();
      const val = Math.max(0, Math.min(100, Number(this.ambientVolSlider?.value ?? 72)));
      this.engine.remix.ambientVolume = val / 100;
      if (val > 0 && !this.engine.remix.bgmEnabled) {
        this.engine.remix.bgmEnabled = true;
        syncMusicBtnLabel();
      }
      this.cb.onUpdateRemix();
    });

    this.toggleSfxChk.checked = this.engine.remix.sfxEnabled;
    this.toggleSfxChk.addEventListener('change', () => {
      this.engine.remix.sfxEnabled = this.toggleSfxChk.checked;
      this.cb.onUpdateRemix();
    });

    const customArtInput = document.getElementById('custom-art-upload') as HTMLInputElement | null;
    customArtInput?.addEventListener('change', () => {
      const file = customArtInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().toUpperCase().slice(0, 22) || 'CUSTOM ART';
        const art = registerCustomArt({
          id: `custom_${Date.now()}`,
          title: cleanName,
          subtitle: 'Community Remix • Creative Commons: CC:BY',
          src: dataUrl,
          accentColor: '#00e5ff',
          beamHue: 192,
          cityBonusLabel: 'REMIX +25%',
        });
        this.cb.onRegisterCustomArt(art);
        this.engine.remix.backglassId = art.id;
        this.engine.remix.cityId = art.id;
        this.applyVisualTheme();
        this.populateRemixDrawer();
        this.cb.onUpdateRemix();
        this.engine.triggerCallout(`ART ADDED: ${art.title}`, 'APPLIED TO BACKGLASS & PLAYFIELD', '#00e5ff');
      };
      reader.readAsDataURL(file);
      customArtInput.value = '';
    });

    const bindHold = (id: string, down: () => void, up: () => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.cb.onUnlockAudio();
        el.classList.add('pressed');
        down();
      });
      const release = (e: Event) => {
        e.preventDefault();
        el.classList.remove('pressed');
        up();
      };
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('pointerleave', release);
    };

    bindHold(
      'touch-left-btn',
      () => this.cb.onFlipperInput('left', true),
      () => this.cb.onFlipperInput('left', false)
    );
    bindHold(
      'touch-right-btn',
      () => this.cb.onFlipperInput('right', true),
      () => this.cb.onFlipperInput('right', false)
    );
    bindHold(
      'touch-plunge-btn',
      () => this.cb.onPlungerInput(true),
      () => this.cb.onPlungerInput(false)
    );

    const nudgeBtn = document.getElementById('touch-nudge-btn');
    nudgeBtn?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.cb.onUnlockAudio();
      this.cb.onNudgeInput();
    });

    // Leaderboard 3-letter arcade initials controls (arrows + slot select + direct keyboard typing + save)
    document.querySelectorAll<HTMLElement>('[data-lb-up]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const slot = Number(btn.dataset.lbUp || 0);
        this.cycleInitialChar(slot, 1);
      });
    });
    document.querySelectorAll<HTMLElement>('[data-lb-down]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const slot = Number(btn.dataset.lbDown || 0);
        this.cycleInitialChar(slot, -1);
      });
    });
    this.lbCharBtns.forEach((btn, idx) => {
      btn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.activeInitialSlot = idx;
        this.renderInitialsSlots();
      });
    });
    this.lbSaveBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.submitLeaderboardInitials();
    });

    window.addEventListener('keydown', (e) => {
      if (this.engine.screen !== 'gameover' || this.isDrawerOpen()) return;
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      if (this.scoreSavedForSession) {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.cb.onUnlockAudio();
          this.closeDrawers();
          this.cb.onStartGame(this.selectedPlayers);
          this.syncHUD();
        }
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        this.submitLeaderboardInitials();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        this.activeInitialSlot = Math.max(0, this.activeInitialSlot - 1);
        this.renderInitialsSlots();
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.cycleInitialChar(this.activeInitialSlot, 1);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.cycleInitialChar(this.activeInitialSlot, -1);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.activeInitialSlot = Math.max(0, this.activeInitialSlot - 1);
        this.renderInitialsSlots();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.activeInitialSlot = Math.min(2, this.activeInitialSlot + 1);
        this.renderInitialsSlots();
        return;
      }
      if (e.key.length === 1) {
        const ch = e.key.toUpperCase();
        if (INITIALS_CHARSET.includes(ch)) {
          e.preventDefault();
          this.initialsChars[this.activeInitialSlot] = ch;
          if (this.activeInitialSlot < 2) {
            this.activeInitialSlot += 1;
          }
          this.renderInitialsSlots();
        }
      }
    });

    this.screenshotBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.downloadScoreScreenshot();
    });
    this.shareBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      void this.shareScore();
    });
  }

  private cycleInitialChar(slot: number, dir: 1 | -1): void {
    const idx = Math.max(0, Math.min(2, slot));
    this.activeInitialSlot = idx;
    const cur = INITIALS_CHARSET.indexOf(this.initialsChars[idx]);
    const next = (cur + dir + INITIALS_CHARSET.length) % INITIALS_CHARSET.length;
    this.initialsChars[idx] = INITIALS_CHARSET[next];
    this.renderInitialsSlots();
  }

  private renderInitialsSlots(): void {
    this.lbCharBtns.forEach((btn, idx) => {
      if (!btn) return;
      btn.textContent = this.initialsChars[idx];
      btn.classList.toggle('active-slot', idx === this.activeInitialSlot);
    });
  }

  private submitLeaderboardInitials(): void {
    if (this.scoreSavedForSession) return;
    const initials = this.initialsChars.join('');
    const saved = this.cb.onSaveLeaderboardScore(initials, this.lastGameOverScore);
    this.scoreSavedForSession = true;
    this.highlightedEntryId = saved ? saved.id : null;
    if (this.lbEntryBox) {
      this.lbEntryBox.classList.add('hidden');
    }
    this.renderLeaderboardList();
    this.setShareStatus(`SAVED ${initials} — ${this.lastGameOverScore.toLocaleString()} PTS!`);
  }

  public renderLeaderboardList(): void {
    if (!this.leaderboardList) return;
    const entries = this.cb.onGetLeaderboard();
    this.leaderboardList.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'lb-row lb-head';
    head.innerHTML = '<span>#</span><span>INIT</span><span style="text-align:right">SCORE</span>';
    this.leaderboardList.appendChild(head);

    entries.slice(0, MAX_LEADERBOARD_ENTRIES).forEach((entry, i) => {
      const row = document.createElement('div');
      const isHighlight = this.highlightedEntryId !== null && entry.id === this.highlightedEntryId;
      row.className = `lb-row${i === 0 ? ' rank-1' : ''}${isHighlight ? ' highlight' : ''}`;
      row.innerHTML = `<span class="lb-rank">${i + 1}</span><span class="lb-init">${entry.initials}</span><span class="lb-score">${entry.score.toLocaleString()}</span>`;
      this.leaderboardList!.appendChild(row);
    });
  }

  private setShareStatus(msg: string): void {
    if (!this.shareStatusEl) return;
    this.shareStatusEl.textContent = msg;
  }

  private getSharePlayUrl(): string {
    try {
      const href = window.location.href;
      if (/^https?:\/\//i.test(href) && !/localhost|127\.0\.0\.1/i.test(href)) {
        return href;
      }
    } catch {
      // ignore
    }
    return FALLBACK_PLAY_URL;
  }

  private downloadScoreScreenshot(): void {
    const W = 1200;
    const H = 675;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawCover = (
      img: HTMLImageElement | HTMLCanvasElement,
      dx: number,
      dy: number,
      dw: number,
      dh: number,
      biasY = 0.5
    ) => {
      const iw = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
      const ih = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
      if (iw <= 0 || ih <= 0) return;
      const srcAspect = iw / ih;
      const dstAspect = dw / dh;
      let sx = 0;
      let sy = 0;
      let sw = iw;
      let sh = ih;
      if (srcAspect > dstAspect) {
        sw = ih * dstAspect;
        sx = (iw - sw) * 0.5;
      } else {
        sh = iw / dstAspect;
        sy = (ih - sh) * biasY;
      }
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    };

    // 1. Rich Cosmic Prismatic & Aurora Background
    const baseGrad = ctx.createLinearGradient(0, 0, W, H);
    baseGrad.addColorStop(0, '#050817');
    baseGrad.addColorStop(0.42, '#0c1230');
    baseGrad.addColorStop(0.75, '#190b2e');
    baseGrad.addColorStop(1, '#060814');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);

    // Layer aurora_sky.jpg for authentic luminous cosmic aurora texture
    const auroraImg = this.loadedArtImages.get('__aurora_sky__');
    if (auroraImg && auroraImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.62;
      drawCover(auroraImg, 0, 0, W, H, 0.35);
      ctx.restore();
    }

    // Subtle ambient blend of the player's active backglass art
    const bgArt = getArtById(this.engine.remix.backglassId);
    const bgImg = this.loadedArtImages.get(bgArt.id);
    if (bgImg && bgImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.globalCompositeOperation = 'screen';
      drawCover(bgImg, 0, 0, W, H, 0.5);
      ctx.restore();
    }

    // Vibrant Prismatic Aurora Ribbons & Radial Spectral Blooms
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const blooms: [number, number, number, string][] = [
      [210, 140, 420, 'rgba(0, 229, 255, 0.34)'],
      [540, 560, 460, 'rgba(255, 46, 147, 0.28)'],
      [980, 160, 440, 'rgba(168, 85, 247, 0.32)'],
      [1040, 540, 380, 'rgba(57, 255, 20, 0.18)'],
      [600, 90, 360, 'rgba(255, 212, 0, 0.22)'],
    ];
    for (const [bx, by, br, col] of blooms) {
      const rg = ctx.createRadialGradient(bx, by, 10, bx, by, br);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }

    // Sweeping 1970s prismatic light-refraction rays fanning behind the cabinet
    const rayColors = ['#ff1744', '#ff7b00', '#ffd400', '#39ff14', '#00e5ff', '#7c4dff', '#ff2e93'];
    const originX = 334;
    const originY = 345;
    rayColors.forEach((rc, idx) => {
      const angle = -0.58 + idx * 0.19;
      ctx.save();
      ctx.translate(originX, originY);
      ctx.rotate(angle);
      const rayGrad = ctx.createLinearGradient(0, 0, 920, 0);
      rayGrad.addColorStop(0, rc);
      rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(920, -46);
      ctx.lineTo(920, 46);
      ctx.lineTo(0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();

    // Subtle dark edge vignette so foreground chrome & typography pop crisply
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, 220, W * 0.5, H * 0.5, W * 0.72);
    vig.addColorStop(0, 'rgba(4, 7, 18, 0.08)');
    vig.addColorStop(1, 'rgba(3, 5, 12, 0.78)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 2. Full-Spectrum Rainbow Strips & Mitred Chrome Outer Frame
    const drawRainbow = (y: number, h: number) => {
      const rg = ctx.createLinearGradient(0, 0, W, 0);
      rg.addColorStop(0, '#ff1744');
      rg.addColorStop(0.18, '#ff7b00');
      rg.addColorStop(0.36, '#ffd400');
      rg.addColorStop(0.54, '#39ff14');
      rg.addColorStop(0.74, '#00e5ff');
      rg.addColorStop(0.88, '#7c4dff');
      rg.addColorStop(1, '#ff2e93');
      ctx.fillStyle = rg;
      ctx.fillRect(0, y, W, h);
    };
    drawRainbow(0, 8);
    drawRainbow(H - 8, 8);

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 20, W - 36, H - 40);

    // 3. Souvenir Header
    const initials = this.initialsChars.join('');
    const scoreStr = this.lastGameOverScore.toLocaleString();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 13px SpaceMono, monospace';
    ctx.fillText('★ 3D RETRO-FUTURISTIC VIRTUAL PINBALL SOUVENIR ★', 46, 54);

    const titleGrad = ctx.createLinearGradient(46, 62, 420, 102);
    titleGrad.addColorStop(0, '#ffd400');
    titleGrad.addColorStop(0.5, '#ffffff');
    titleGrad.addColorStop(1, '#00e5ff');
    ctx.fillStyle = titleGrad;
    ctx.font = 'bold 42px Audiowide, sans-serif';
    ctx.fillText('PRISMATIC', 46, 98);

    const mode = getGameModeById(this.engine.activeModeId);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f472b6';
    ctx.font = 'bold 14px Audiowide, sans-serif';
    ctx.fillText(`${mode.icon} ${mode.name} • ${bgArt.title}`, W - 46, 92);

    // 4. LEFT HERO PANEL: Live 3D Prismatic Pinball Table Capture!
    const tx = 46;
    const ty = 118;
    const tw = 582;
    const th = 486;

    // Outer neon drop glow behind 3D table card
    ctx.save();
    ctx.shadowColor = 'rgba(0, 229, 255, 0.45)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#060a18';
    ctx.fillRect(tx, ty, tw, th);
    ctx.restore();

    const tableSnap = this.cb.onCaptureTableSnapshot?.() ?? null;
    ctx.save();
    ctx.beginPath();
    ctx.rect(tx + 3, ty + 3, tw - 6, th - 6);
    ctx.clip();
    if (tableSnap && tableSnap.width > 0 && tableSnap.height > 0) {
      drawCover(tableSnap, tx + 3, ty + 3, tw - 6, th - 6, 0.48);
    } else if (bgImg && bgImg.naturalWidth > 0) {
      drawCover(bgImg, tx + 3, ty + 3, tw - 6, th - 6, 0.5);
    }
    // Crisp lower gradient badge bar inside 3D table frame
    const capGrad = ctx.createLinearGradient(0, ty + th - 76, 0, ty + th);
    capGrad.addColorStop(0, 'rgba(5, 8, 20, 0)');
    capGrad.addColorStop(1, 'rgba(5, 8, 20, 0.88)');
    ctx.fillStyle = capGrad;
    ctx.fillRect(tx + 3, ty + th - 76, tw - 6, 73);
    ctx.restore();

    // Iridescent prismatic border around 3D table shot
    const frameGrad = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
    frameGrad.addColorStop(0, '#00e5ff');
    frameGrad.addColorStop(0.5, '#ffd400');
    frameGrad.addColorStop(1, '#ff2e93');
    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 3;
    ctx.strokeRect(tx, ty, tw, th);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 12px SpaceMono, monospace';
    ctx.fillText('LIVE 3D CABINET CAPTURE', tx + 16, ty + th - 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd400';
    ctx.font = 'bold 12px SpaceMono, monospace';
    ctx.fillText(
      this.engine.remix.clearTableMode ? 'CLEAR WIREFRAME MODE' : `PLAYFIELD: ${getArtById(this.engine.remix.cityId).title}`,
      tx + tw - 16,
      ty + th - 16
    );

    // 5. RIGHT PANEL: Score, Initials, Run Stats & Top 5 Leaderboard
    const rx = 650;
    const ry = 118;
    const rw = 504;
    const rh = 486;

    ctx.fillStyle = 'rgba(7, 11, 24, 0.86)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, rw, rh);

    // Initials + Score hero header inside right card
    const cardCx = rx + rw * 0.5;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px Audiowide, sans-serif';
    ctx.fillText('PLAYER INITIALS', cardCx, ry + 34);

    ctx.save();
    ctx.shadowColor = 'rgba(57, 255, 20, 0.55)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#39ff14';
    ctx.font = 'bold 54px Audiowide, sans-serif';
    ctx.fillText(initials, cardCx, ry + 94);
    ctx.restore();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px Audiowide, sans-serif';
    ctx.fillText('FINAL SCORE', cardCx, ry + 124);

    ctx.save();
    ctx.shadowColor = 'rgba(255, 212, 0, 0.45)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffd400';
    ctx.font = 'bold 42px SpaceMono, monospace';
    ctx.fillText(scoreStr, cardCx, ry + 174);
    ctx.restore();

    // Compact run stat pills (BEST / RAMPS / MULTIBALLS)
    const p = this.engine.players[0];
    const statItems = [
      { label: 'BEST', val: this.engine.highScore.toLocaleString(), col: '#00e5ff' },
      { label: 'RAMPS', val: String(p.totalRampHits), col: '#ff2e93' },
      { label: 'MULTIBALLS', val: String(p.multiballCount), col: '#ffd400' },
    ];
    const pillW = 148;
    const pillGap = 12;
    const pillsStartX = rx + (rw - (pillW * 3 + pillGap * 2)) * 0.5;
    statItems.forEach((st, idx) => {
      const px = pillsStartX + idx * (pillW + pillGap);
      const py = ry + 194;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(px, py, pillW, 48);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, pillW, 48);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 10px SpaceMono, monospace';
      ctx.fillText(st.label, px + pillW * 0.5, py + 17);
      ctx.fillStyle = st.col;
      ctx.font = 'bold 16px SpaceMono, monospace';
      ctx.fillText(st.val, px + pillW * 0.5, py + 38);
    });

    // Divider line
    ctx.strokeStyle = 'rgba(255, 46, 147, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx + 22, ry + 260);
    ctx.lineTo(rx + rw - 22, ry + 260);
    ctx.stroke();

    // Top 5 Leaderboard
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 14px Audiowide, sans-serif';
    ctx.fillText('TOP LEADERBOARD', rx + 24, ry + 286);

    const topEntries = this.cb.onGetLeaderboard().slice(0, 5);
    topEntries.forEach((entry, idx) => {
      const ly = ry + 322 + idx * 34;
      const isHl = this.highlightedEntryId !== null && entry.id === this.highlightedEntryId;
      if (isHl) {
        ctx.fillStyle = 'rgba(0, 229, 255, 0.22)';
        ctx.fillRect(rx + 18, ly - 21, rw - 36, 28);
      }
      ctx.font = 'bold 17px SpaceMono, monospace';
      ctx.fillStyle = idx === 0 ? '#ffd400' : '#94a3b8';
      ctx.textAlign = 'left';
      ctx.fillText(`#${idx + 1}`, rx + 26, ly);
      ctx.fillStyle = isHl ? '#39ff14' : '#ffffff';
      ctx.fillText(entry.initials, rx + 78, ly);
      ctx.fillStyle = '#ffd400';
      ctx.textAlign = 'right';
      ctx.fillText(entry.score.toLocaleString(), rx + rw - 26, ly);
    });

    // 6. CC:BY Attribution Footer
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 13px ChakraPetch, sans-serif';
    ctx.fillText('Art & Design by Evo • Creative Commons: CC:BY', 46, H - 30);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#00e5ff';
    ctx.font = '12px SpaceMono, monospace';
    ctx.fillText(this.getSharePlayUrl(), W - 46, H - 30);

    try {
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `prismatic-score-${initials}-${this.lastGameOverScore}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      this.setShareStatus(`SAVED 3D SOUVENIR PNG FOR ${initials}!`);
    } catch {
      this.setShareStatus('SCREENSHOT EXPORT UNAVAILABLE');
    }
  }

  private async shareScore(): Promise<void> {
    const initials = this.initialsChars.join('');
    const scoreStr = this.lastGameOverScore.toLocaleString();
    const playUrl = this.getSharePlayUrl();
    const shareText = `I scored ${scoreStr} (${initials}) on PRISMATIC 3D Pinball! Can you beat my score?`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'PRISMATIC — 3D Virtual Pinball',
          text: shareText,
          url: playUrl,
        });
        this.setShareStatus('SCORE SHARED!');
        return;
      } catch {
        // User canceled or Web Share unsupported in iframe; fall back to clipboard copy
      }
    }

    const fullCopy = `${shareText} ${playUrl}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullCopy);
        this.setShareStatus('SCORE & LINK COPIED TO CLIPBOARD!');
        return;
      }
    } catch {
      // Fallback below
    }

    try {
      const ta = document.createElement('textarea');
      ta.value = fullCopy;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      this.setShareStatus('SCORE & LINK COPIED!');
    } catch {
      this.setShareStatus(fullCopy);
    }
  }

  public isDrawerOpen(): boolean {
    return this.openDrawer !== 'none';
  }

  public openModal(which: 'remix' | 'tycoon'): void {
    this.openDrawer = which;
    this.drawerBackdrop.classList.add('open');
    this.remixDrawer.classList.toggle('active', which === 'remix');
    this.tycoonDrawer.classList.toggle('active', which === 'tycoon');
    if (which === 'tycoon') this.renderTycoonList();
    if (which === 'remix') this.populateRemixDrawer();
  }

  public closeDrawers(): void {
    this.openDrawer = 'none';
    this.drawerBackdrop.classList.remove('open');
    this.remixDrawer.classList.remove('active');
    this.tycoonDrawer.classList.remove('active');
  }

  public applyVisualTheme(): void {
    const bgArt = getArtById(this.engine.remix.backglassId);
    const cityArt = getArtById(this.engine.remix.cityId);
    const artStyle = getArtStyleById(this.engine.remix.artStyleId);
    const mode = getGameModeById(this.engine.activeModeId);

    const setImgSrc = (
      img: HTMLImageElement | null,
      src: string,
      applyStyle = true,
      frameEl: HTMLElement | null = null
    ) => {
      if (!img) return;
      img.crossOrigin = 'anonymous';
      img.loading = 'eager';
      img.decoding = 'async';
      img.style.display = 'block';
      img.style.opacity = '1';
      img.style.visibility = 'visible';
      img.onerror = () => {
        const fallback = 'assets/art/evo_prism_portal.jpg';
        if (img.getAttribute('src') !== fallback) {
          img.src = fallback;
        }
        if (frameEl) {
          frameEl.style.backgroundImage = `url('${fallback}')`;
        }
      };
      if (img.getAttribute('src') !== src || (img.complete && img.naturalWidth === 0)) {
        img.src = src;
      }
      if (applyStyle) {
        img.style.filter = artStyle.cssFilter;
      }
      if (frameEl) {
        frameEl.style.backgroundImage = `url('${src}')`;
      }
    };

    setImgSrc(this.backglassImg, bgArt.src, true, this.backglassFrame);
    setImgSrc(this.leftPosterImg, cityArt.src, true, this.leftPosterFrame);
    setImgSrc(this.mobileBackglassImg, bgArt.src);
    setImgSrc(this.rightArtImg, cityArt.src, true, this.rightArtFrame);
    setImgSrc(this.titleHeroImg, bgArt.src);
    setImgSrc(this.gameoverArtImg, bgArt.src);
    setImgSrc(this.tycoonArtImg, cityArt.src);
    setImgSrc(this.remixPreviewBg, bgArt.src);
    setImgSrc(this.remixPreviewPf, cityArt.src);

    // Paint verified HTMLImageElement textures directly onto every sidebar & welcome canvas
    this.paintSlotCanvas('backglass', this.backglassCanvas, bgArt.id, true);
    this.paintSlotCanvas('left_poster', this.leftPosterCanvas, cityArt.id, true);
    this.paintSlotCanvas('right_art', this.rightArtCanvas, cityArt.id, true);
    this.paintSlotCanvas('title_hero', this.titleHeroCanvas, bgArt.id, true);
    this.paintSlotCanvas('gameover_art', this.gameoverArtCanvas, bgArt.id, true);
    this.paintSlotCanvas('tycoon_art', this.tycoonArtCanvas, cityArt.id, true);
    this.paintSlotCanvas('remix_bg', this.remixPreviewBgCanvas, bgArt.id, true);
    this.paintSlotCanvas('remix_pf', this.remixPreviewPfCanvas, cityArt.id, true);

    if (this.remixPreviewBgLabel) {
      this.remixPreviewBgLabel.textContent = `BACKGLASS: ${bgArt.title}`;
    }
    if (this.remixPreviewPfLabel) {
      this.remixPreviewPfLabel.textContent = `PLAYFIELD: ${cityArt.title}`;
    }
    if (this.leftPosterTitle) {
      this.leftPosterTitle.textContent = cityArt.title;
    }
    if (this.leftPosterSub) {
      this.leftPosterSub.textContent = cityArt.cityBonusLabel;
    }

    this.renderBackglassDecal(this.engine.remix.backglassDecalId);

    this.backglassTitle.textContent = this.engine.telemetry.multiballBuildupTimer > 0
      ? '⚡ MULTIBALL! GET READY!'
      : this.engine.telemetry.wizardModeActive
        ? '⚡ WIZARD MULTIBALL!'
        : this.engine.balls.length >= 2
          ? '⚡ MULTIBALL ACTIVE!'
          : `${mode.icon} ${mode.name}`;
    this.cabinetBg.style.backgroundImage = `url('${cityArt.src}')`;
    document.documentElement.style.setProperty(
      '--prism-accent',
      this.engine.telemetry.wizardModeActive ? '#ff2e93' : mode.primaryColor
    );
  }

  private renderBackglassDecal(decalId: BackglassDecalId): void {
    if (!this.backglassDecalLayer) return;
    const decal = getBackglassDecalById(decalId);
    if (decal.id === 'classic_chrome') {
      this.backglassDecalLayer.innerHTML = `<svg viewBox="0 0 260 110" width="100%" height="100%" preserveAspectRatio="none"><rect x="4" y="4" width="252" height="102" fill="none" stroke="${decal.accentColor}" stroke-opacity="0.55" stroke-width="1.5"/><path d="M4 18 L18 4 M242 4 L256 18 M4 92 L18 106 M242 106 L256 92" stroke="${decal.secondaryColor}" stroke-width="2" stroke-opacity="0.7"/></svg>`;
      return;
    }
    if (decal.id === 'prism_starburst') {
      this.backglassDecalLayer.innerHTML = `<svg viewBox="0 0 260 110" width="100%" height="100%" preserveAspectRatio="none"><g stroke-opacity="0.55" stroke-width="1.4"><line x1="130" y1="55" x2="0" y2="0" stroke="${decal.accentColor}"/><line x1="130" y1="55" x2="260" y2="0" stroke="${decal.secondaryColor}"/><line x1="130" y1="55" x2="0" y2="110" stroke="#00e5ff"/><line x1="130" y1="55" x2="260" y2="110" stroke="#39ff14"/></g><polygon points="130,14 156,55 130,96 104,55" fill="none" stroke="${decal.accentColor}" stroke-width="2" stroke-opacity="0.72"/></svg>`;
      return;
    }
    if (decal.id === 'laser_horizon') {
      this.backglassDecalLayer.innerHTML = `<svg viewBox="0 0 260 110" width="100%" height="100%" preserveAspectRatio="none"><line x1="0" y1="74" x2="260" y2="74" stroke="${decal.accentColor}" stroke-width="1.6" stroke-opacity="0.7"/><path d="M20 110 L90 74 M130 110 L130 74 M240 110 L170 74" stroke="${decal.secondaryColor}" stroke-width="1.4" stroke-opacity="0.65"/><polygon points="50,20 72,56 28,56" fill="none" stroke="${decal.accentColor}" stroke-width="1.8" stroke-opacity="0.75"/><polygon points="210,20 232,56 188,56" fill="none" stroke="${decal.secondaryColor}" stroke-width="1.8" stroke-opacity="0.75"/></svg>`;
      return;
    }
    this.backglassDecalLayer.innerHTML = `<svg viewBox="0 0 260 110" width="100%" height="100%" preserveAspectRatio="none"><circle cx="130" cy="52" r="34" fill="none" stroke="${decal.accentColor}" stroke-width="2.2" stroke-opacity="0.78"/><circle cx="130" cy="52" r="24" fill="none" stroke="${decal.secondaryColor}" stroke-width="1.5" stroke-dasharray="6 4" stroke-opacity="0.75"/><path d="M12 52 H92 M168 52 H248" stroke="#ffd400" stroke-width="1.8" stroke-opacity="0.75"/></svg>`;
  }

  private populateRemixDrawer(): void {
    const activeArtStyle = getArtStyleById(this.engine.remix.artStyleId);
    const activeBgArt = getArtById(this.engine.remix.backglassId);

    const attachFallback = (container: HTMLElement) => {
      container.querySelectorAll('img').forEach((img) => {
        img.crossOrigin = 'anonymous';
        img.onerror = () => {
          if (!img.src.endsWith('evo_prism_portal.jpg')) {
            img.src = 'assets/art/evo_prism_portal.jpg';
          }
        };
      });
    };

    this.backglassGrid.innerHTML = '';
    for (const art of EVO_ART_CATALOG) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `art-tile ${this.engine.remix.backglassId === art.id ? 'selected' : ''}`;
      btn.innerHTML = `<div class="art-thumb" style="background-image:url('${art.src}')"><img src="${art.src}" crossorigin="anonymous" alt="${art.title}" loading="eager" decoding="async" style="filter:${activeArtStyle.cssFilter}"><canvas class="art-canvas"></canvas></div><span>${art.title}</span>`;
      const cvs = btn.querySelector('canvas');
      this.paintSlotCanvas(`remix_bg_tile_${art.id}`, cvs, art.id, true);
      btn.addEventListener('click', () => {
        this.engine.remix.backglassId = art.id;
        this.applyVisualTheme();
        this.populateTitleGallery();
        this.populateRemixDrawer();
        this.cb.onUpdateRemix();
      });
      this.backglassGrid.appendChild(btn);
    }
    attachFallback(this.backglassGrid);

    const artTier = this.engine.getEffectiveArtTier();
    if (this.backglassDecalGrid) {
      this.backglassDecalGrid.innerHTML = '';
      for (const decal of BACKGLASS_DECAL_CATALOG) {
        const unlocked = artTier >= decal.unlockTier;
        const selected = this.engine.remix.backglassDecalId === decal.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `preset-btn ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}`;
        btn.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
            <strong style="color:${decal.accentColor}">${decal.title}</strong>
            <span class="lock-tier-tag ${unlocked ? 'unlocked' : ''}">${unlocked ? 'UNLOCKED' : `UPG LV ${decal.unlockTier}`}</span>
          </div>
          <span>${decal.subtitle}</span>
        `;
        btn.addEventListener('click', () => {
          if (!unlocked) {
            this.engine.triggerCallout('DECAL LOCKED', `UPGRADE MODULAR ART TO LV ${decal.unlockTier}`, '#ff2e93');
            return;
          }
          this.engine.remix.backglassDecalId = decal.id;
          this.applyVisualTheme();
          this.populateRemixDrawer();
          this.cb.onUpdateRemix();
          this.engine.triggerCallout(`DECAL: ${decal.title}`, 'BACKGLASS OVERLAY APPLIED', decal.accentColor);
        });
        this.backglassDecalGrid.appendChild(btn);
      }
    }

    if (this.frontCabinetArtGrid) {
      this.frontCabinetArtGrid.innerHTML = '';
      for (const fArt of FRONT_CABINET_ART_CATALOG) {
        const unlocked = artTier >= fArt.unlockTier;
        const selected = this.engine.remix.frontCabinetArtId === fArt.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `preset-btn ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}`;
        btn.innerHTML = `
          <div style="height:18px;width:100%;margin-bottom:4px;border:1px solid rgba(255,255,255,0.22);background:linear-gradient(90deg, ${fArt.primaryColor} 0%, ${fArt.secondaryColor} 55%, ${fArt.accentColor} 100%)"></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
            <strong style="color:${fArt.accentColor}">${fArt.title}</strong>
            <span class="lock-tier-tag ${unlocked ? 'unlocked' : ''}">${unlocked ? 'UNLOCKED' : `UPG LV ${fArt.unlockTier}`}</span>
          </div>
          <span>${fArt.subtitle}</span>
        `;
        btn.addEventListener('click', () => {
          if (!unlocked) {
            this.engine.triggerCallout('CABINET ART LOCKED', `UPGRADE MODULAR ART TO LV ${fArt.unlockTier}`, '#ff2e93');
            return;
          }
          this.engine.remix.frontCabinetArtId = fArt.id;
          this.applyVisualTheme();
          this.populateRemixDrawer();
          this.cb.onUpdateRemix();
          this.engine.triggerCallout(`CABINET ART: ${fArt.title}`, 'FRONT APRON APPLIED', fArt.accentColor);
        });
        this.frontCabinetArtGrid.appendChild(btn);
      }
    }

    this.cityGrid.innerHTML = '';
    for (const art of EVO_ART_CATALOG) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `art-tile ${this.engine.remix.cityId === art.id ? 'selected' : ''}`;
      btn.innerHTML = `<div class="art-thumb" style="background-image:url('${art.src}')"><img src="${art.src}" crossorigin="anonymous" alt="${art.title}" loading="eager" decoding="async" style="filter:${activeArtStyle.cssFilter}"><canvas class="art-canvas"></canvas></div><span>${art.title}</span><small>${art.cityBonusLabel}</small>`;
      const cvs = btn.querySelector('canvas');
      this.paintSlotCanvas(`remix_pf_tile_${art.id}`, cvs, art.id, true);
      btn.addEventListener('click', () => {
        this.engine.remix.cityId = art.id;
        this.applyVisualTheme();
        this.populateRemixDrawer();
        this.cb.onUpdateRemix();
      });
      this.cityGrid.appendChild(btn);
    }
    attachFallback(this.cityGrid);

    if (this.artStyleGrid) {
      this.artStyleGrid.innerHTML = '';
      for (const style of ART_STYLE_FILTERS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `art-tile ${this.engine.remix.artStyleId === style.id ? 'selected' : ''}`;
        btn.innerHTML = `<div class="art-thumb"><img src="${activeBgArt.src}" alt="${style.title}" loading="eager" decoding="async" style="filter:${style.cssFilter}"></div><span style="color:${style.accentColor}">${style.title}</span><small>${style.subtitle}</small>`;
        btn.addEventListener('click', () => {
          this.engine.remix.artStyleId = style.id;
          this.applyVisualTheme();
          this.populateTitleGallery();
          this.populateRemixDrawer();
          this.cb.onUpdateRemix();
          this.engine.triggerCallout(`ART STYLE: ${style.title}`, 'PRISMATIC SPIN APPLIED', style.accentColor);
        });
        this.artStyleGrid.appendChild(btn);
      }
      attachFallback(this.artStyleGrid);
    }

    if (this.wireframeArtGrid) {
      this.wireframeArtGrid.innerHTML = '';
      for (const wf of WIREFRAME_ART_CATALOG) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `preset-btn ${this.engine.remix.wireframeArtId === wf.id ? 'selected' : ''}`;
        btn.innerHTML = `
          <svg viewBox="0 0 180 44" width="100%" height="44" style="display:block;background:#050711;border:1px solid rgba(255,255,255,0.16);margin-bottom:4px" aria-hidden="true">
            <line x1="0" y1="36" x2="180" y2="36" stroke="${wf.gridColor}" stroke-opacity="0.7" stroke-width="1"/>
            <line x1="15" y1="44" x2="55" y2="12" stroke="${wf.gridColor}" stroke-opacity="0.55" stroke-width="1"/>
            <line x1="90" y1="44" x2="90" y2="10" stroke="${wf.gridColor}" stroke-opacity="0.55" stroke-width="1"/>
            <line x1="165" y1="44" x2="125" y2="12" stroke="${wf.gridColor}" stroke-opacity="0.55" stroke-width="1"/>
            <path d="M 18 40 Q 90 -6 162 40" fill="none" stroke="${wf.archColor}" stroke-width="1.8" stroke-opacity="0.9"/>
            <polygon points="90,8 104,22 90,36 76,22" fill="${wf.accentColor}" fill-opacity="0.18" stroke="${wf.accentColor}" stroke-width="1.4"/>
          </svg>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
            <strong style="color:${wf.gridColor}">${wf.title}</strong>
          </div>
          <span>${wf.subtitle}</span>
        `;
        btn.addEventListener('click', () => {
          this.engine.remix.wireframeArtId = wf.id;
          this.populateRemixDrawer();
          this.cb.onUpdateRemix();
          this.engine.triggerCallout(`3D WIREFRAME: ${wf.title}`, 'ART PACKAGE UPDATED', wf.gridColor);
        });
        this.wireframeArtGrid.appendChild(btn);
      }
    }

    this.videoPresetGrid.innerHTML = '';
    for (const preset of VIDEO_MODE_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `preset-btn ${this.engine.remix.videoPresetId === preset.id ? 'selected' : ''}`;
      btn.innerHTML = `<strong>${preset.title}</strong><span>${preset.tagline}</span>`;
      btn.addEventListener('click', () => {
        this.engine.remix.videoPresetId = preset.id;
        this.populateRemixDrawer();
        this.cb.onUpdateRemix();
      });
      this.videoPresetGrid.appendChild(btn);
    }
  }

  public renderTycoonList(): void {
    this.tycoonCreditsVal.textContent = `${this.engine.lifetimeCredits.toLocaleString()} CR`;
    this.tycoonList.innerHTML = '';

    for (const def of TYCOON_UPGRADES) {
      const lvl = this.engine.upgrades[def.key];
      const maxed = lvl >= def.maxLevel;
      const cost = getUpgradeCost(def, lvl);
      const canBuy = !maxed && this.engine.lifetimeCredits >= cost;

      const card = document.createElement('div');
      card.className = 'upgrade-card';
      const pips = Array.from({ length: def.maxLevel }, (_, idx) => `<i class="pip ${idx < lvl ? 'filled' : ''}" style="--pip-c:${def.accent}"></i>`).join('');

      card.innerHTML = `
        <div class="upgrade-info">
          <div class="upgrade-head">
            <strong style="color:${def.accent}">${def.name}</strong>
            <div class="pips">${pips}</div>
          </div>
          <p>${def.shortDesc}</p>
        </div>
        <button type="button" class="upgrade-buy-btn ${canBuy ? '' : 'disabled'}" ${canBuy ? '' : 'disabled'}>
          ${maxed ? 'MAX' : `${cost} CR`}
        </button>
      `;

      const buyBtn = card.querySelector('button');
      buyBtn?.addEventListener('click', () => {
        if (!canBuy) return;
        this.cb.onBuyUpgrade(def.key);
        this.renderTycoonList();
      });

      this.tycoonList.appendChild(card);
    }
  }

  public syncHUD(): void {
    const e = this.engine;
    const p = e.activePlayer;
    const mode = getGameModeById(e.activeModeId);
    const vaultReq = e.getVaultRampsRequired();

    this.titleOverlay.classList.toggle('hidden', e.screen !== 'title');
    this.gameoverOverlay.classList.toggle('hidden', e.screen !== 'gameover');

    // Progressive Clear Table Wireframe Mode: smoothly fade interface & background artwork
    const clearAmt = Math.max(0, Math.min(1, e.clearTableProgress));
    document.body.style.setProperty('--clear-table', clearAmt.toFixed(3));
    document.body.classList.toggle('clear-table-active', clearAmt >= 0.72);
    if (this.toggleClearTableChk && this.toggleClearTableChk.checked !== Boolean(e.remix.clearTableMode)) {
      this.toggleClearTableChk.checked = Boolean(e.remix.clearTableMode);
    }

    if (e.screen === 'gameover') {
      if (!this.wasGameOver) {
        this.wasGameOver = true;
        this.scoreSavedForSession = false;
        this.highlightedEntryId = null;
        this.activeInitialSlot = 0;
        this.setShareStatus('');
        const p1Score = e.players[0].score;
        const p2Score = e.playerCount === 2 ? e.players[1].score : -1;
        this.lastGameOverScore = Math.max(p1Score, p2Score);
        this.lastGameOverWinnerLabel = e.playerCount === 2 ? (p1Score >= p2Score ? 'P1' : 'P2') : 'P1';

        const lb = this.cb.onGetLeaderboard();
        const qualifies = lb.length < MAX_LEADERBOARD_ENTRIES || this.lastGameOverScore >= (lb[lb.length - 1]?.score ?? 0);
        if (this.lbEntryBox) {
          this.lbEntryBox.classList.toggle('hidden', !qualifies);
        }
        if (this.lbEntryTitle) {
          this.lbEntryTitle.textContent = e.playerCount === 2
            ? `★ ${this.lastGameOverWinnerLabel} ENTER INITIALS ★`
            : '★ TOP SCORE! ENTER INITIALS ★';
        }
        this.renderInitialsSlots();
        this.renderLeaderboardList();
        if (e.playerCount === 2) {
          const w = e.players[0].score >= e.players[1].score ? 'P1 WINS!' : 'P2 WINS!';
          this.gameoverSummary.innerHTML = `
            <div class="go-winner">${w}</div>
            <div class="go-row"><span>P1</span><strong>${e.players[0].score.toLocaleString()}</strong></div>
            <div class="go-row"><span>P2</span><strong>${e.players[1].score.toLocaleString()}</strong></div>
            <div class="go-row"><span>BEST</span><strong>${e.highScore.toLocaleString()}</strong></div>
          `;
        } else {
          this.gameoverSummary.innerHTML = `
            <div class="go-row"><span>SCORE</span><strong>${e.players[0].score.toLocaleString()}</strong></div>
            <div class="go-row"><span>BEST</span><strong>${e.highScore.toLocaleString()}</strong></div>
            <div class="go-row"><span>CREDITS</span><strong>${e.lifetimeCredits.toLocaleString()}</strong></div>
          `;
        }
        this.repaintAllArtCanvases();
        requestAnimationFrame(() => this.repaintAllArtCanvases());
      }
    } else if (this.wasGameOver) {
      this.wasGameOver = false;
    }

    this.backglassTitle.textContent = e.telemetry.multiballBuildupTimer > 0
      ? '⚡ MULTIBALL! GET READY!'
      : e.telemetry.wizardModeActive
        ? '⚡ WIZARD MULTIBALL!'
        : e.balls.length >= 2
          ? '⚡ MULTIBALL ACTIVE!'
          : `${mode.icon} ${mode.name}`;

    this.scoreP1.textContent = e.players[0].score.toLocaleString();
    this.scoreP2.textContent = e.players[1].score.toLocaleString();
    this.p1Card.classList.toggle('active-turn', e.activePlayerIndex === 0);
    this.p2Card.classList.toggle('active-turn', e.activePlayerIndex === 1);
    this.p2Card.classList.toggle('dimmed', e.playerCount === 1);

    this.ballVal.textContent = `${Math.min(p.ball, p.maxBalls)}/${p.maxBalls}`;
    this.multVal.textContent =
      e.balls.length >= 2 && e.telemetry.multiballMultiplier > 1
        ? `${p.multiplier}×${e.telemetry.multiballMultiplier}X`
        : `${p.multiplier}X`;
    this.creditsVal.textContent = `${e.lifetimeCredits.toLocaleString()}`;
    this.highScoreVal.textContent = e.highScore.toLocaleString();

    this.mobileScore.textContent = p.score.toLocaleString();
    this.mobileBall.textContent = e.balls.length > 1 ? `${e.balls.length}B` : `B${Math.min(p.ball, p.maxBalls)}`;
    this.mobileCredits.textContent = `${e.lifetimeCredits} CR`;

    // Highlight active mode pill + gold completed badge toward Retro Wizard Mode
    for (const [id, btn] of this.modePillBtns.entries()) {
      btn.classList.toggle('active', id === e.activeModeId);
      btn.classList.toggle('completed', p.modesCompleted.includes(id));
    }

    // Retro Wizard Mode Progress Bar & Endgame Qualification Status
    if (this.wizardBar && this.wizardProgressVal) {
      if (e.telemetry.wizardModeActive) {
        const wPct = Math.max(0, Math.min(100, Math.round((e.telemetry.wizardModeTimer / 22) * 100)));
        this.wizardBar.style.width = `${wPct}%`;
        this.wizardBar.classList.add('active');
        this.wizardProgressVal.textContent = `⚡ ${Math.ceil(e.telemetry.wizardModeTimer)}s`;
        this.wizardProgressVal.style.color = '#ff2e93';
      } else {
        const q = e.getWizardQualification(p);
        this.wizardBar.style.width = `${q.pct}%`;
        this.wizardBar.classList.toggle('active', q.qualified);
        this.wizardProgressVal.textContent = q.qualified ? 'READY [W]' : `${q.modes}/6 • ${q.pct}%`;
        this.wizardProgressVal.style.color = q.qualified ? '#39ff14' : '#ffd400';
      }
    }

    // One-Time Side Lane Save Post Indicators
    if (this.postLeftPill) {
      const lUp = e.sideLanePosts[0].active;
      this.postLeftPill.classList.toggle('up', lUp);
      this.postLeftPill.textContent = lUp ? 'L-POST UP' : 'L-POST OFF';
    }
    if (this.postRightPill) {
      const rUp = e.sideLanePosts[1].active;
      this.postRightPill.classList.toggle('up', rUp);
      this.postRightPill.textContent = rUp ? 'R-POST UP' : 'R-POST OFF';
    }

    // E-V-O Bulbs
    for (let i = 0; i < 3; i++) {
      this.evoBulbs[i].classList.toggle('lit', p.evoLit[i]);
      this.mobileEvoBulbs[i].classList.toggle('lit', p.evoLit[i]);
    }

    // Lock LEDs
    const isMulti = e.balls.length >= 2;
    for (let i = 0; i < this.lockLeds.length; i++) {
      this.lockLeds[i].classList.toggle('lit', isMulti || i < p.locksLit);
    }
    if (this.lockQuadLed) {
      this.lockQuadLed.classList.toggle('lit', e.balls.length >= 4 || e.telemetry.prismaticSourceActive || e.telemetry.wizardModeActive);
    }

    if (this.ballsInPlayVal) {
      this.ballsInPlayVal.textContent = `${e.balls.length}`;
      this.ballsInPlayVal.style.color = e.balls.length >= 4 ? '#ff2e93' : e.balls.length >= 2 ? '#39ff14' : '#ffffff';
    }
    if (this.cavesVal) {
      this.cavesVal.textContent = `${p.cavesDiscovered.filter(Boolean).length}/2`;
    }
    if (this.cluesVal) {
      this.cluesVal.textContent = `${p.cluesFound.filter(Boolean).length}/4`;
    }
    if (this.physModVal) {
      const modParams = e.getPhysicsModParams();
      const shortMap: Record<string, string> = {
        none: 'STD',
        turbo_flippers: 'TURBO',
        low_grav_prism: 'LOW-G',
        hyper_gravity: 'HYPER',
        super_elastic: 'ELASTIC',
      };
      this.physModVal.textContent = shortMap[e.activePhysicsModifier] || 'STD';
      this.physModVal.style.color = modParams.color;
    }
    if (this.ebStatusVal) {
      if (p.ebLit) {
        this.ebStatusVal.textContent = `MOUTH ${Math.ceil(p.ebWindowTimer)}s`;
        this.ebStatusVal.style.color = '#39ff14';
      } else if (p.extraBallsEarned > 0) {
        this.ebStatusVal.textContent = `+${p.extraBallsEarned} EB`;
        this.ebStatusVal.style.color = '#ffd400';
      } else {
        const banksDone = (p.ebEvoDone ? 1 : 0) + (p.ebBallsDone ? 1 : 0) + (p.ebSteelDone ? 1 : 0);
        this.ebStatusVal.textContent = banksDone < 3 ? `EB ${banksDone}/3` : `RAMP ${p.ebRampStreak}/3`;
        this.ebStatusVal.style.color = banksDone === 3 ? '#ff7b00' : '#ffd400';
      }
    }
    if (this.boardCollectVal) {
      this.boardCollectVal.textContent = `${countBoardCollected(p.boardCollected)}/10`;
    }
    if (this.rightModeBadge) {
      this.rightModeBadge.textContent = e.telemetry.wizardModeActive
        ? `⚡ WIZARD 5X • ${Math.ceil(e.telemetry.wizardModeTimer)}s`
        : e.telemetry.prismaticSourceActive
          ? `🌈 SOURCE ${Math.ceil(e.telemetry.prismaticSourceTimer)}s`
          : e.balls.length >= 2
            ? `${e.balls.length}B • ${e.telemetry.multiballMultiplier}X • ${e.telemetry.physicsModifierLabel}`
            : `${mode.icon} ${mode.shortName} • ${mode.ruleTag}`;
    }

    if (this.flipperPowerVal) {
      this.flipperPowerVal.textContent = `${Math.round(e.telemetry.flipperPowerMult * 100)}%`;
      this.flipperPowerVal.style.color =
        e.telemetry.flipperPowerMode === 'PRISMATIC'
          ? '#ff2e93'
          : e.telemetry.flipperPowerMode === 'OVERDRIVE'
            ? '#ff7b00'
            : e.telemetry.flipperPowerMode === 'COMBO'
              ? '#ffd400'
              : '#00e5ff';
    }

    const prisPct = e.telemetry.prismaticSourceActive
      ? Math.round((e.telemetry.prismaticSourceTimer / 25) * 100)
      : Math.round(p.prismaticCharge);
    if (this.prismaticBar) {
      this.prismaticBar.style.width = `${prisPct}%`;
      this.prismaticBar.classList.toggle('charged', prisPct >= 100 || e.telemetry.prismaticSourceActive);
    }
    if (this.prismaticPct) {
      this.prismaticPct.textContent = e.telemetry.prismaticSourceActive
        ? `${Math.ceil(e.telemetry.prismaticSourceTimer)}s`
        : `${prisPct}%`;
    }
    if (this.prismaticBtn) {
      this.prismaticBtn.classList.toggle('ready', prisPct >= 100 || e.telemetry.prismaticSourceActive);
    }
    const stormBtn = document.getElementById('meteor-storm-btn');
    if (stormBtn) {
      if (e.meteorStorm.active) {
        stormBtn.textContent = `☄️ ${Math.ceil(e.meteorStorm.timer)}s`;
        stormBtn.classList.add('ready');
      } else {
        stormBtn.textContent = '☄️ STORM';
        stormBtn.classList.remove('ready');
      }
    }

    for (let i = 0; i < 5; i++) {
      this.ballsLeds[i].classList.toggle('lit', p.ballsLit[i]);
      this.steelLeds[i].classList.toggle('lit', p.steelLit[i]);
    }

    this.comboVal.textContent = `${e.telemetry.comboChain}x`;

    const pct = Math.round(p.portalCharge);
    this.portalBar.style.width = `${pct}%`;
    this.portalBar.classList.toggle('charged', pct >= 100);
    this.portalPct.textContent = pct >= 100 ? 'WARP' : `${pct}%`;

    for (let i = 0; i < 3; i++) {
      this.rampCounts[i].textContent = `${e.ramps[i].hits}`;
    }

    if (this.vaultStatus) {
      this.vaultStatus.textContent = e.trapDoors[0].open ? 'OPEN' : `${p.vaultRampHits}/${vaultReq}`;
      this.vaultStatus.classList.toggle('open', e.trapDoors[0].open);
    }

    this.lastEventVal.textContent = e.telemetry.lastEvent;

    this.syncScoreFeed();
    this.syncScienceOverlay();
    this.syncSkillShotMeter();
  }

  private syncSkillShotMeter(): void {
    if (!this.skillShotMeter) return;
    const e = this.engine;
    const hasPlungerBall = e.screen === 'playing' && e.balls.some((b) => b.inPlunger);
    this.skillShotMeter.classList.toggle('visible', hasPlungerBall);
    if (!hasPlungerBall) {
      this.skillShotMeter.classList.remove('in-sweet');
      return;
    }
    const pull = Math.max(0, Math.min(1, e.plungerPull));
    const inSweet = pull >= SKILL_SHOT_SWEET_MIN && pull <= SKILL_SHOT_SWEET_MAX;
    this.skillShotMeter.classList.toggle('in-sweet', inSweet);
    if (this.ssmNeedle) {
      this.ssmNeedle.style.bottom = `${(pull * 100).toFixed(1)}%`;
    }
    const laneLetter = ['E', 'V', 'O'][e.telemetry.skillShotLane] || 'V';
    if (this.ssmStatus) {
      if (inSweet && e.plungerCharging) {
        this.ssmStatus.textContent = `★ RELEASE [${laneLetter}] ★`;
      } else if (e.plungerCharging) {
        this.ssmStatus.textContent = `[${laneLetter}] ${Math.round(pull * 100)}%`;
      } else {
        const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
        this.ssmStatus.textContent = isTouch ? `AIM ${laneLetter} • HOLD` : `AIM ${laneLetter} • SPACE`;
      }
    }
  }

  private syncScoreFeed(): void {
    const e = this.engine;
    const p = e.activePlayer;

    if (this.scoreFeedLastMult) {
      this.scoreFeedLastMult.textContent =
        e.balls.length >= 2 && e.telemetry.multiballMultiplier > 1
          ? `${p.multiplier}×${e.telemetry.multiballMultiplier}X`
          : `${p.multiplier}X`;
    }

    const latest = e.scoreFeed[0];
    if (this.mobileScoreDelta) {
      if (latest && latest.age < 2.2) {
        this.mobileScoreDelta.textContent = `+${latest.points.toLocaleString()}`;
        this.mobileScoreDelta.style.color = latest.color;
        this.mobileScoreDelta.classList.add('visible');
      } else {
        this.mobileScoreDelta.classList.remove('visible');
      }
    }

    if (!this.scoreFeedList) return;
    const topId = latest ? latest.id : 0;
    if (topId === this.lastScoreFeedTopId) return;
    this.lastScoreFeedTopId = topId;

    this.scoreFeedList.innerHTML = '';
    if (e.scoreFeed.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'score-feed-empty';
      empty.textContent = e.screen === 'playing' ? 'HIT TARGETS TO SCORE' : 'LAUNCH BALL TO SCORE';
      this.scoreFeedList.appendChild(empty);
      return;
    }

    const visible = e.scoreFeed.slice(0, 3);
    visible.forEach((entry, idx) => {
      const row = document.createElement('div');
      row.className = `score-feed-row${idx === 0 ? ' newest' : idx >= 2 ? ' faded' : ''}`;
      row.style.setProperty('--sf-c', entry.color);

      const lbl = document.createElement('span');
      lbl.className = 'score-feed-label';
      lbl.textContent = entry.label;

      const pts = document.createElement('span');
      pts.className = 'score-feed-pts';
      pts.textContent = `+${entry.points.toLocaleString()}`;

      row.appendChild(lbl);
      row.appendChild(pts);
      this.scoreFeedList!.appendChild(row);
    });
  }

  private syncScienceOverlay(): void {
    const e = this.engine;
    const sci = e.activeScienceOverlay;
    const isActive = Boolean(sci && sci.timer > 0);
    const kind = sci ? sci.kind : 'prism';
    const title = sci ? sci.title : 'PRISM READY';
    const formula = sci ? sci.formula : 'n₁sinθ₁ = n₂sinθ₂';
    const color = sci ? sci.color : '#00e5ff';

    if (this.scienceCard) {
      this.scienceCard.classList.toggle('active', isActive);
      this.scienceCard.style.setProperty('--sci-c', color);
    }
    const sciId = sci ? sci.id : 0;
    if (sciId !== this.lastScienceId) {
      this.lastScienceId = sciId;
      if (this.scienceTitle) this.scienceTitle.textContent = title;
      if (this.scienceFormula) this.scienceFormula.textContent = formula;
    }

    if (this.scienceCanvas) {
      this.drawScienceDiagram(this.scienceCanvas, kind, e.time, isActive);
    }
  }

  private drawScienceDiagram(
    canvas: HTMLCanvasElement,
    kind: 'prism' | 'wave' | 'refract' | 'spectrum',
    time: number,
    active: boolean
  ): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const dx = w * 0.5;
    const dy = h * 0.5;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = active ? 1.0 : 0.72;

    if (kind === 'prism') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dx - 17, dy + 5);
      ctx.lineTo(dx - 6, dy);
      ctx.stroke();

      const rays = ['#ff1744', '#ffd400', '#39ff14', '#00e5ff'];
      rays.forEach((rc, ri) => {
        ctx.strokeStyle = rc;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(dx + 5, dy - 3 + ri * 2);
        ctx.lineTo(dx + 18, dy - 9 + ri * 6);
        ctx.stroke();
      });

      ctx.beginPath();
      ctx.moveTo(dx, dy - 12);
      ctx.lineTo(dx + 11, dy + 10);
      ctx.lineTo(dx - 11, dy + 10);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0, 229, 255, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (kind === 'wave') {
      ctx.strokeStyle = 'rgba(255, 212, 0, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4, dy);
      ctx.lineTo(w - 4, dy);
      ctx.stroke();

      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 4; x <= w - 4; x += 2) {
        const wy = dy + Math.sin((x - dx) * 0.35 + time * 7) * 9;
        if (x === 4) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    } else if (kind === 'refract') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(dx, 5);
      ctx.lineTo(dx, h - 5);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, 9);
      ctx.lineTo(dx, dy);
      ctx.stroke();

      ctx.strokeStyle = '#ffd400';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(w - 9, h - 6);
      ctx.stroke();

      ctx.strokeStyle = '#00e5ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(dx, dy, 8, Math.PI * 0.18, Math.PI * 0.5);
      ctx.stroke();
    } else {
      const cols = ['#ff1744', '#ff7b00', '#ffd400', '#39ff14', '#00e5ff', '#d500f9'];
      cols.forEach((sc, si) => {
        ctx.fillStyle = sc;
        const pulse = active ? Math.sin(time * 6 + si * 0.9) * 3 : 0;
        const bh = Math.max(6, 12 + ((si * 7) % 14) + pulse);
        ctx.fillRect(5 + si * 6, h - 7 - bh, 4, bh);
      });
    }

    ctx.restore();
  }
}
