import { AudioMuteState, CameraViewMode, GameStateSnapshot, HighScoreEntry, IntroOverlayState, TycoonUpgradeId } from './types';
import { PARK_RIDES } from './tableConfig';

export interface UiHandlers {
  onStart: () => void;
  onRestart: () => void;
  onToggleMusicMute: () => boolean;
  onToggleSfxMute: () => boolean;
  onToggleVoMute: () => boolean;
  onSelectCamera: (mode: CameraViewMode) => CameraViewMode;
  onToggleGuide: () => void;
  onCloseGuide: () => void;
  onToggleTycoon: () => void;
  onCloseTycoon: () => void;
  onToggleHighScores: () => void;
  onCloseHighScores: () => void;
  onSubmitInitials: (initials: string) => number;
  onSkipInitials: () => void;
  onBuyTycoonUpgrade: (id: TycoonUpgradeId) => boolean;
  onSkipIntro: () => void;
  onReplayIntro: () => void;
  onPlungerDown: () => void;
  onPlungerUp: () => void;
}

const INITIAL_CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

const SHOP_LIST = [
  { key: 'Park Map', label: 'SOUVENIR' },
  { key: 'Blue Spun Sugar', label: 'CANDY' },
  { key: 'Golden Token', label: 'ARCADE' },
  { key: 'Star Cone', label: 'CREAM' },
  { key: 'Ride Snapshot', label: 'PHOTO' },
];

const CAMERA_LABELS: Record<CameraViewMode, string> = {
  full: 'FULL TABLE',
  action: 'ACTION FOLLOW',
  arcade: 'ARCADE LOW',
  topdown: 'TOP-DOWN',
};

export class PinballUI {
  private titleOverlay: HTMLElement;
  private gameoverOverlay: HTMLElement;
  private hudLayer: HTMLElement;
  private guideOverlay: HTMLElement;
  private tycoonOverlay: HTMLElement;
  private highScoresOverlay: HTMLElement;
  private hsTbodyEl: HTMLElement;
  private tycoonCapitalModalEl: HTMLElement;
  private tycoonCardsEl: HTMLElement;
  private tycoonSecretEl: HTMLElement;
  private introBanner: HTMLElement;
  private welcomeBeatCard: HTMLElement;
  private mbCountdownEl: HTMLElement;
  private mbCdEyebrowEl: HTMLElement;
  private mbCdReasonEl: HTMLElement;
  private mbCdNumberEl: HTMLElement;
  private lastCountdownNum = 0;

  private scoreEl: HTMLElement;
  private highScoreEl: HTMLElement;
  private multEl: HTMLElement;
  private capitalHudEl: HTMLElement;
  private ballEl: HTMLElement;
  private lockEl: HTMLElement;
  private manorEl: HTMLElement;
  private modeBadgeEl: HTMLElement;
  private shopsContainer: HTMLElement;
  private evoContainer: HTMLElement;
  private passportBadgeEl: HTMLElement;

  private calloutEl: HTMLElement;
  private calloutTitleEl: HTMLElement;
  private calloutSubEl: HTMLElement;
  private calloutTimer = 0;

  private eeToastEl: HTMLElement;
  private eeEyebrowEl: HTMLElement;
  private eeTitleEl: HTMLElement;
  private eeSubEl: HTMLElement;
  private eeToastTimer = 0;

  private initialsEntryEl: HTMLElement;
  private initialsRankLabelEl: HTMLElement;
  private initialsSavedMsgEl: HTMLElement;
  private initialCharEls: HTMLElement[] = [];
  private initialChars: [string, string, string] = ['A', 'A', 'A'];
  private activeInitialSlot = 0;

  private plungerDock: HTMLElement;
  private plungerFill: HTMLElement;
  private plungerNeedle: HTMLElement;
  private plungerHintEl: HTMLElement;
  private plungerTycoonBtn: HTMLButtonElement;
  private musicToggleBtn: HTMLButtonElement;
  private sfxToggleBtn: HTMLButtonElement;
  private voToggleBtn: HTMLButtonElement;
  private camBtn: HTMLButtonElement;
  private camMenu: HTMLElement;
  private camOptionBtns: HTMLButtonElement[];
  private guideBtn: HTMLButtonElement;
  private tycoonBtn: HTMLButtonElement;
  private highScoresBtn: HTMLButtonElement;

  private introTitleEl: HTMLElement;
  private introSubEl: HTMLElement;
  private introDotsEl: HTMLElement;
  private introProgressFill: HTMLElement;

  private guideGradStatusEl: HTMLElement;
  private guideFrightStatusEl: HTMLElement;
  private guideTourStatusEl: HTMLElement;
  private guidePassportStatusEl: HTMLElement;
  private guidePassportListEl: HTMLElement;

  private finalScoreEl: HTMLElement;
  private finalHighEl: HTMLElement;
  private finalStatsEl: HTMLElement;

  constructor(private handlers: UiHandlers, initialAudio: AudioMuteState) {
    this.titleOverlay = document.getElementById('title-overlay')!;
    this.gameoverOverlay = document.getElementById('gameover-overlay')!;
    this.hudLayer = document.getElementById('hud-layer')!;
    this.guideOverlay = document.getElementById('guide-overlay')!;
    this.tycoonOverlay = document.getElementById('tycoon-overlay')!;
    this.highScoresOverlay = document.getElementById('highscores-overlay')!;
    this.hsTbodyEl = document.getElementById('hs-tbody')!;
    this.tycoonCapitalModalEl = document.getElementById('tycoon-modal-capital')!;
    this.tycoonCardsEl = document.getElementById('tycoon-upgrade-grid')!;
    this.tycoonSecretEl = document.getElementById('tycoon-secret-card')!;
    this.introBanner = document.getElementById('intro-banner')!;
    this.welcomeBeatCard = document.getElementById('welcome-beat-card')!;
    this.mbCountdownEl = document.getElementById('multiball-countdown')!;
    this.mbCdEyebrowEl = document.getElementById('mb-cd-eyebrow')!;
    this.mbCdReasonEl = document.getElementById('mb-cd-reason')!;
    this.mbCdNumberEl = document.getElementById('mb-cd-number')!;

    this.scoreEl = document.getElementById('hud-score')!;
    this.highScoreEl = document.getElementById('hud-highscore')!;
    this.multEl = document.getElementById('hud-mult')!;
    this.capitalHudEl = document.getElementById('hud-capital')!;
    this.ballEl = document.getElementById('hud-balls')!;
    this.lockEl = document.getElementById('hud-lock')!;
    this.manorEl = document.getElementById('hud-manor')!;
    this.modeBadgeEl = document.getElementById('hud-mode')!;
    this.shopsContainer = document.getElementById('hud-shops')!;
    this.evoContainer = document.getElementById('hud-evo')!;
    this.passportBadgeEl = document.getElementById('hud-passport')!;

    this.calloutEl = document.getElementById('hud-callout')!;
    this.calloutTitleEl = document.getElementById('callout-title')!;
    this.calloutSubEl = document.getElementById('callout-sub')!;

    this.eeToastEl = document.getElementById('easter-egg-toast')!;
    this.eeEyebrowEl = document.getElementById('ee-eyebrow')!;
    this.eeTitleEl = document.getElementById('ee-title')!;
    this.eeSubEl = document.getElementById('ee-sub')!;

    this.initialsEntryEl = document.getElementById('initials-entry')!;
    this.initialsRankLabelEl = document.getElementById('initials-rank-label')!;
    this.initialsSavedMsgEl = document.getElementById('initials-saved-msg')!;
    this.initialCharEls = [
      document.getElementById('initial-char-0')!,
      document.getElementById('initial-char-1')!,
      document.getElementById('initial-char-2')!,
    ];

    this.plungerDock = document.getElementById('plunger-dock')!;
    this.plungerFill = document.getElementById('plunger-fill')!;
    this.plungerNeedle = document.getElementById('plunger-needle')!;
    this.plungerHintEl = document.getElementById('plunger-zone-label')!;
    this.plungerTycoonBtn = document.getElementById('btn-plunger-tycoon') as HTMLButtonElement;
    this.musicToggleBtn = document.getElementById('btn-toggle-music') as HTMLButtonElement;
    this.sfxToggleBtn = document.getElementById('btn-toggle-sfx') as HTMLButtonElement;
    this.voToggleBtn = document.getElementById('btn-toggle-vo') as HTMLButtonElement;
    this.camBtn = document.getElementById('btn-cam') as HTMLButtonElement;
    this.camMenu = document.getElementById('cam-menu')!;
    this.camOptionBtns = Array.from(this.camMenu.querySelectorAll<HTMLButtonElement>('.cam-option'));
    this.guideBtn = document.getElementById('btn-guide') as HTMLButtonElement;
    this.tycoonBtn = document.getElementById('btn-tycoon') as HTMLButtonElement;
    this.highScoresBtn = document.getElementById('btn-highscores') as HTMLButtonElement;

    this.introTitleEl = document.getElementById('intro-title')!;
    this.introSubEl = document.getElementById('intro-sub')!;
    this.introDotsEl = document.getElementById('intro-dots')!;
    this.introProgressFill = document.getElementById('intro-progress-fill')!;

    this.guideGradStatusEl = document.getElementById('guide-grad-status')!;
    this.guideFrightStatusEl = document.getElementById('guide-fright-status')!;
    this.guideTourStatusEl = document.getElementById('guide-tour-status')!;
    this.guidePassportStatusEl = document.getElementById('guide-passport-status')!;
    this.guidePassportListEl = document.getElementById('guide-passport-list')!;

    this.finalScoreEl = document.getElementById('final-score')!;
    this.finalHighEl = document.getElementById('final-high')!;
    this.finalStatsEl = document.getElementById('final-stats')!;

    this.applyAudioToggleVisual(this.musicToggleBtn, 'Music', initialAudio.musicMuted);
    this.applyAudioToggleVisual(this.sfxToggleBtn, 'Sound Effects', initialAudio.sfxMuted);
    this.applyAudioToggleVisual(this.voToggleBtn, 'Voiceover', initialAudio.voMuted);

    document.getElementById('btn-start')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.handlers.onStart();
    });
    document.getElementById('btn-title-guide')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.handlers.onToggleGuide();
    });
    document.getElementById('btn-title-highscores')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.handlers.onToggleHighScores();
    });
    document.getElementById('btn-gameover-highscores')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.handlers.onToggleHighScores();
    });
    document.getElementById('btn-restart')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.handlers.onRestart();
    });
    this.musicToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.musicToggleBtn.blur();
      const muted = this.handlers.onToggleMusicMute();
      this.applyAudioToggleVisual(this.musicToggleBtn, 'Music', muted);
    });
    this.sfxToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.sfxToggleBtn.blur();
      const muted = this.handlers.onToggleSfxMute();
      this.applyAudioToggleVisual(this.sfxToggleBtn, 'Sound Effects', muted);
    });
    this.voToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.voToggleBtn.blur();
      const muted = this.handlers.onToggleVoMute();
      this.applyAudioToggleVisual(this.voToggleBtn, 'Voiceover', muted);
    });

    // Camera view selector dropdown
    this.camBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.camBtn.blur();
      this.camMenu.classList.toggle('hidden');
    });
    for (const opt of this.camOptionBtns) {
      opt.addEventListener('click', (e) => {
        e.stopPropagation();
        opt.blur();
        const mode = opt.dataset.cam as CameraViewMode;
        if (mode) {
          const applied = this.handlers.onSelectCamera(mode);
          this.setCameraModeLabel(applied);
        }
        this.camMenu.classList.add('hidden');
      });
    }
    window.addEventListener('click', () => {
      this.camMenu.classList.add('hidden');
    });

    // Table Overview & Target Order Guide controls
    this.guideBtn.addEventListener('click', () => {
      this.guideBtn.blur();
      this.camMenu.classList.add('hidden');
      this.handlers.onToggleGuide();
    });
    document.getElementById('btn-close-guide')!.addEventListener('click', () => {
      this.handlers.onCloseGuide();
    });
    document.getElementById('btn-close-guide-top')!.addEventListener('click', () => {
      this.handlers.onCloseGuide();
    });
    document.getElementById('btn-replay-intro')!.addEventListener('click', () => {
      this.handlers.onReplayIntro();
    });
    this.guideOverlay.addEventListener('click', (e) => {
      if (e.target === this.guideOverlay) {
        this.handlers.onCloseGuide();
      }
    });

    // Evoland Hall of Fame High Score Board controls
    this.highScoresBtn.addEventListener('click', () => {
      this.highScoresBtn.blur();
      this.camMenu.classList.add('hidden');
      this.handlers.onToggleHighScores();
    });
    document.getElementById('btn-close-highscores')!.addEventListener('click', () => {
      this.handlers.onCloseHighScores();
    });
    document.getElementById('btn-close-highscores-top')!.addEventListener('click', () => {
      this.handlers.onCloseHighScores();
    });
    this.highScoresOverlay.addEventListener('click', (e) => {
      if (e.target === this.highScoresOverlay) {
        this.handlers.onCloseHighScores();
      }
    });

    // Arcade 3-Initial Entry controls
    this.initialsEntryEl.addEventListener('click', (e) => {
      const stepBtn = (e.target as HTMLElement).closest<HTMLButtonElement>('.initial-step-btn');
      if (stepBtn) {
        stepBtn.blur();
        const slot = Number(stepBtn.dataset.slot ?? 0);
        const dir = Number(stepBtn.dataset.dir ?? 1);
        this.activeInitialSlot = Math.max(0, Math.min(2, slot));
        this.stepInitialChar(this.activeInitialSlot, dir >= 0 ? 1 : -1);
        return;
      }
      const charBox = (e.target as HTMLElement).closest<HTMLElement>('.initial-char-box');
      if (charBox) {
        const slot = Number(charBox.dataset.slot ?? 0);
        this.activeInitialSlot = Math.max(0, Math.min(2, slot));
        this.syncInitialSlotsVisual();
      }
    });
    document.getElementById('btn-save-initials')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.handlers.onSubmitInitials(this.initialChars.join(''));
    });
    document.getElementById('btn-skip-initials')!.addEventListener('click', (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.hideInitialsPrompt();
      this.handlers.onSkipInitials();
    });

    // Coaster Tycoon Shop modal controls
    this.tycoonBtn.addEventListener('click', () => {
      this.tycoonBtn.blur();
      this.camMenu.classList.add('hidden');
      this.handlers.onToggleTycoon();
    });
    this.plungerTycoonBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.plungerTycoonBtn.blur();
      this.handlers.onToggleTycoon();
    });
    document.getElementById('btn-close-tycoon')!.addEventListener('click', () => {
      this.handlers.onCloseTycoon();
    });
    document.getElementById('btn-close-tycoon-top')!.addEventListener('click', () => {
      this.handlers.onCloseTycoon();
    });
    this.tycoonOverlay.addEventListener('click', (e) => {
      if (e.target === this.tycoonOverlay) {
        this.handlers.onCloseTycoon();
      }
    });
    this.tycoonOverlay.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-tycoon-id]');
      if (!btn || btn.disabled) return;
      const id = btn.dataset.tycoonId as TycoonUpgradeId | undefined;
      if (id) {
        btn.blur();
        this.handlers.onBuyTycoonUpgrade(id);
      }
    });

    // Intro skip button & Welcome Beat tap-to-skip
    document.getElementById('btn-skip-intro')!.addEventListener('click', (e) => {
      e.stopPropagation();
      (e.currentTarget as HTMLButtonElement).blur();
      this.handlers.onSkipIntro();
    });
    this.welcomeBeatCard.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlers.onSkipIntro();
    });

    const launchBtn = document.getElementById('btn-launch')!;
    launchBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      launchBtn.blur();
      this.handlers.onPlungerDown();
    });
    window.addEventListener('pointerup', () => {
      this.handlers.onPlungerUp();
    });
  }

  private applyAudioToggleVisual(btn: HTMLButtonElement, label: string, muted: boolean): void {
    btn.classList.toggle('muted', muted);
    btn.setAttribute('aria-pressed', String(muted));
    const action = muted ? `Unmute ${label}` : `Mute ${label}`;
    btn.title = action;
    btn.setAttribute('aria-label', `${label}: ${muted ? 'Off' : 'On'}. Click to ${action.toLowerCase()}.`);
  }

  public setCameraModeLabel(mode: CameraViewMode): void {
    this.camBtn.textContent = `CAM: ${CAMERA_LABELS[mode]} ▾`;
    for (const opt of this.camOptionBtns) {
      opt.classList.toggle('active', opt.dataset.cam === mode);
    }
  }

  public setGuideOpen(open: boolean): void {
    this.guideOverlay.classList.toggle('hidden', !open);
    if (open) {
      this.camMenu.classList.add('hidden');
    }
  }

  public setTycoonOpen(open: boolean): void {
    this.tycoonOverlay.classList.toggle('hidden', !open);
    if (open) {
      this.camMenu.classList.add('hidden');
    }
  }

  public setHighScoresOpen(open: boolean): void {
    this.highScoresOverlay.classList.toggle('hidden', !open);
    if (open) {
      this.camMenu.classList.add('hidden');
    }
  }

  public renderHighScores(entries: HighScoreEntry[], highlightRank = -1): void {
    this.hsTbodyEl.innerHTML = entries
      .map((entry, idx) => {
        const rank = idx + 1;
        const rankCls = rank <= 3 ? `rank-${rank}` : '';
        const newCls = rank === highlightRank ? 'hs-new' : '';
        const ridesTxt = typeof entry.rides === 'number' ? `${entry.rides}/18` : '—';
        return `
          <tr class="${rankCls} ${newCls}">
            <td>#${rank}</td>
            <td class="hs-initials">${entry.initials}</td>
            <td class="num hs-score">${entry.score.toLocaleString()}</td>
            <td class="num">${ridesTxt}</td>
          </tr>
        `;
      })
      .join('');
  }

  private syncInitialSlotsVisual(): void {
    this.initialCharEls.forEach((el, idx) => {
      el.textContent = this.initialChars[idx];
      el.classList.toggle('active', idx === this.activeInitialSlot);
    });
  }

  private stepInitialChar(slot: number, delta: number): void {
    const cur = this.initialChars[slot];
    const idx = INITIAL_CHARSET.indexOf(cur);
    const nextIdx = ((idx < 0 ? 0 : idx) + delta + INITIAL_CHARSET.length) % INITIAL_CHARSET.length;
    this.initialChars[slot] = INITIAL_CHARSET[nextIdx];
    this.syncInitialSlotsVisual();
  }

  public promptInitials(predictedRank: number): void {
    this.initialChars = ['A', 'A', 'A'];
    this.activeInitialSlot = 0;
    this.initialsRankLabelEl.textContent = `★ NEW HALL OF FAME SCORE — RANK #${predictedRank}! ★`;
    this.syncInitialSlotsVisual();
    this.initialsSavedMsgEl.classList.add('hidden');
    this.initialsEntryEl.classList.remove('hidden');
  }

  public hideInitialsPrompt(): void {
    this.initialsEntryEl.classList.add('hidden');
    this.initialsSavedMsgEl.classList.add('hidden');
  }

  public showInitialsSaved(initials: string, rank: number): void {
    this.initialsEntryEl.classList.add('hidden');
    this.initialsSavedMsgEl.textContent =
      rank > 0 ? `★ SAVED AS ${initials} — HALL OF FAME #${rank}! ★` : `★ SAVED AS ${initials}! ★`;
    this.initialsSavedMsgEl.classList.remove('hidden');
  }

  public handleInitialsKey(e: KeyboardEvent): boolean {
    if (this.initialsEntryEl.classList.contains('hidden')) return false;

    if (e.code === 'ArrowUp') {
      e.preventDefault();
      this.stepInitialChar(this.activeInitialSlot, 1);
      return true;
    }
    if (e.code === 'ArrowDown') {
      e.preventDefault();
      this.stepInitialChar(this.activeInitialSlot, -1);
      return true;
    }
    if (e.code === 'ArrowLeft') {
      e.preventDefault();
      this.activeInitialSlot = (this.activeInitialSlot + 2) % 3;
      this.syncInitialSlotsVisual();
      return true;
    }
    if (e.code === 'ArrowRight' || e.code === 'Tab') {
      e.preventDefault();
      this.activeInitialSlot = (this.activeInitialSlot + 1) % 3;
      this.syncInitialSlotsVisual();
      return true;
    }
    if (e.code === 'Backspace') {
      e.preventDefault();
      this.activeInitialSlot = Math.max(0, this.activeInitialSlot - 1);
      this.syncInitialSlotsVisual();
      return true;
    }
    if (e.code === 'Enter') {
      e.preventDefault();
      this.handlers.onSubmitInitials(this.initialChars.join(''));
      return true;
    }
    if (e.key && e.key.length === 1) {
      const ch = e.key.toUpperCase();
      if (INITIAL_CHARSET.includes(ch)) {
        e.preventDefault();
        this.initialChars[this.activeInitialSlot] = ch;
        if (this.activeInitialSlot < 2) this.activeInitialSlot++;
        this.syncInitialSlotsVisual();
        return true;
      }
    }
    return false;
  }

  public showEasterEggToast(title: string, sub: string, foundCount: number, totalCount: number): void {
    this.eeEyebrowEl.textContent = `SECRET DISCOVERED (${foundCount}/${totalCount})`;
    this.eeTitleEl.textContent = title;
    this.eeSubEl.textContent = sub;
    this.eeToastEl.classList.add('visible');
    this.eeToastTimer = 4.2;
  }

  public updateIntro(state: IntroOverlayState, guideOpen: boolean): void {
    const showTour = state.active && !state.isWelcomeBeat && !guideOpen;
    const showWelcome = state.active && state.isWelcomeBeat && !guideOpen;
    this.introBanner.classList.toggle('hidden', !showTour);
    this.welcomeBeatCard.classList.toggle('hidden', !showWelcome);
    if (!showTour) return;

    this.introTitleEl.textContent = state.title;
    this.introTitleEl.style.color = state.accentColor;
    this.introSubEl.textContent = state.subtitle;
    this.introProgressFill.style.width = `${Math.round(state.progress * 100)}%`;

    const dots = Array.from(this.introDotsEl.children);
    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === state.stepIndex);
      dot.classList.toggle('done', idx < state.stepIndex);
    });
  }

  public showCallout(title: string, sub = '', color = '#38e8ff'): void {
    this.calloutTitleEl.textContent = title;
    this.calloutTitleEl.style.color = color;
    this.calloutSubEl.textContent = sub;
    this.calloutEl.classList.add('visible');
    this.calloutTimer = 2.6;
  }

  public tick(dt: number): void {
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) {
        this.calloutEl.classList.remove('visible');
      }
    }
    if (this.eeToastTimer > 0) {
      this.eeToastTimer -= dt;
      if (this.eeToastTimer <= 0) {
        this.eeToastEl.classList.remove('visible');
      }
    }
  }

  private lastPassportKey = '__init__';
  private lastShopsKey = '__init__';
  private lastTycoonKey = '__init__';
  private lastScoreVal = -1;
  private lastHighVal = -1;
  private lastCapitalVal = -1;
  private lastModeKey = '';
  private lastTycoonBtnKey = '';
  private lastMultText = '';
  private lastBallText = '';
  private lastLockKey = '';
  private lastManorKey = '';
  private lastPassportBadgeKey = '';
  private lastEvoKey = '';
  private lastGuideKey = '';
  private lastPlungerKey = '';
  private lastGameOverKey = '';
  private evoPills: HTMLElement[] = [];

  public update(snap: GameStateSnapshot, introActive = false): void {
    const isTitle = snap.screen === 'title';
    const isOver = snap.screen === 'gameover';

    this.titleOverlay.classList.toggle('hidden', !isTitle);
    this.gameoverOverlay.classList.toggle('hidden', !isOver);
    this.hudLayer.classList.toggle('hidden', isTitle);

    if (snap.score !== this.lastScoreVal) {
      this.lastScoreVal = snap.score;
      this.scoreEl.textContent = snap.score.toLocaleString();
    }
    if (snap.highScore !== this.lastHighVal) {
      this.lastHighVal = snap.highScore;
      this.highScoreEl.textContent = `BEST ${snap.highScore.toLocaleString()}`;
    }
    if (snap.tycoonCapital !== this.lastCapitalVal) {
      this.lastCapitalVal = snap.tycoonCapital;
      this.capitalHudEl.textContent = `$${snap.tycoonCapital.toLocaleString()}`;
      this.tycoonCapitalModalEl.textContent = `CAPITAL $${snap.tycoonCapital.toLocaleString()}`;
    }

    const canAffordAny = snap.tycoonAffordableCount > 0;
    const tycoonBtnKey = `${canAffordAny ? 1 : 0}|${canAffordAny ? snap.tycoonCapital : 0}`;
    if (tycoonBtnKey !== this.lastTycoonBtnKey) {
      this.lastTycoonBtnKey = tycoonBtnKey;
      this.tycoonBtn.classList.toggle('tycoon-ready', canAffordAny);
      this.tycoonBtn.textContent = canAffordAny
        ? `TYCOON [T] • $${snap.tycoonCapital.toLocaleString()}`
        : 'TYCOON [T]';
    }

    const multText = `${snap.multiplier}X`;
    if (multText !== this.lastMultText) {
      this.lastMultText = multText;
      this.multEl.textContent = multText;
    }

    const totalBalls = 3 + snap.extraBallsPurchased;
    const currentBallNum = Math.max(1, totalBalls - snap.lives + 1);
    const ballText =
      snap.extraBallsPurchased > 0
        ? `BALL ${currentBallNum}/${totalBalls} ★`
        : `BALL ${currentBallNum}/${totalBalls}`;
    if (ballText !== this.lastBallText) {
      this.lastBallText = ballText;
      this.ballEl.textContent = ballText;
    }

    const lockText =
      snap.trapDoorOpen && snap.mode === 'afternoon'
        ? `LOCK ${snap.lockedBalls}/${snap.locksRequired} OPEN ${Math.ceil(snap.lockWindowTimer)}s`
        : `LOCK ${snap.lockedBalls}/${snap.locksRequired} (${snap.lockProgress}/${snap.lockGoal})`;
    const lockCol = snap.trapDoorOpen && snap.mode === 'afternoon' ? '#fde047' : '#99f6e4';
    const lockKey = `${lockText}|${lockCol}`;
    if (lockKey !== this.lastLockKey) {
      this.lastLockKey = lockKey;
      this.lockEl.textContent = lockText;
      this.lockEl.style.color = lockCol;
    }

    let manorText: string;
    let manorCol: string;
    if (snap.mode === 'fright_night') {
      manorText = 'MANOR ACTIVE!';
      manorCol = '#c4b5fd';
    } else if (snap.manorSeals >= 2) {
      manorText = 'MANOR 2/3 READY!';
      manorCol = '#fde047';
    } else {
      manorText = `MANOR ${snap.manorSeals}/3`;
      manorCol = '#c4b5fd';
    }
    const manorKey = `${manorText}|${manorCol}`;
    if (manorKey !== this.lastManorKey) {
      this.lastManorKey = manorKey;
      this.manorEl.textContent = manorText;
      this.manorEl.style.color = manorCol;
    }

    // Dramatic Multiball Freeze & 3-2-1 Launch Sequence Overlay
    const showCountdown = snap.multiballCountdownActive && !isTitle && !isOver && !introActive;
    this.mbCountdownEl.classList.toggle('hidden', !showCountdown);
    if (showCountdown) {
      const isFright = snap.multiballCountdownMode === 'fright_night';
      const isTycoon = snap.multiballCountdownMode === 'tycoon_rush';
      this.mbCountdownEl.classList.toggle('fright', isFright);
      this.mbCountdownEl.classList.toggle('tycoon', isTycoon);
      this.mbCdEyebrowEl.textContent = isTycoon
        ? 'VIP COASTER RUSH 4-BALL!'
        : isFright
        ? 'FRIGHT NIGHT MULTIBALL!'
        : 'GRADUATE DAY MULTIBALL!';
      this.mbCdReasonEl.textContent = snap.multiballCountdownReason;
      if (snap.multiballCountdownNumber !== this.lastCountdownNum) {
        this.lastCountdownNum = snap.multiballCountdownNumber;
        this.mbCdNumberEl.textContent = String(Math.max(1, snap.multiballCountdownNumber));
        // Retrigger crisp pop animation on each beat (3 -> 2 -> 1)
        this.mbCdNumberEl.style.animation = 'none';
        void this.mbCdNumberEl.offsetWidth;
        this.mbCdNumberEl.style.animation = '';
      }
      this.calloutEl.classList.remove('visible');
    } else {
      this.lastCountdownNum = 0;
    }

    let modeText = 'EVOLAND DAY';
    let modeCls = 'mode-pill day';
    if (snap.multiballCountdownActive) {
      modeText = `MULTIBALL LAUNCH IN ${snap.multiballCountdownNumber}...`;
      modeCls =
        snap.multiballCountdownMode === 'tycoon_rush'
          ? 'mode-pill tycoon'
          : snap.multiballCountdownMode === 'fright_night'
          ? 'mode-pill fright'
          : 'mode-pill grad';
    } else if (snap.mode === 'tycoon_rush') {
      modeText = `VIP COASTER RUSH ${Math.ceil(snap.modeTimer)}s • 4X!`;
      modeCls = 'mode-pill tycoon';
    } else if (snap.mode === 'fright_night') {
      modeText = `FRIGHT NIGHT ${Math.ceil(snap.modeTimer)}s`;
      modeCls = 'mode-pill fright';
    } else if (snap.mode === 'graduate_day') {
      modeText = `GRADUATE DAY ${Math.ceil(snap.modeTimer)}s`;
      modeCls = 'mode-pill grad';
    } else if (snap.boardingRideName) {
      modeText = `BOARDING: ${snap.boardingRideName}`;
      modeCls = 'mode-pill boarding';
    } else if (snap.parkStatus === 'sunset') {
      modeText = `GOLDEN SUNSET ${Math.ceil(snap.parkStatusTimer)}s`;
      modeCls = 'mode-pill sunset';
    } else if (snap.parkStatus === 'storm') {
      modeText = `THUNDERSTORM ${Math.ceil(snap.parkStatusTimer)}s • INDOOR 2X`;
      modeCls = 'mode-pill storm';
    } else if (snap.parkStatus === 'open_late') {
      modeText = `OPEN LATE ${Math.ceil(snap.parkStatusTimer)}s • ALL 2X!`;
      modeCls = 'mode-pill late';
    } else if (snap.skillShotActive) {
      modeText = `SKILL SHOT ${snap.skillShotTimer.toFixed(1)}s`;
      modeCls = 'mode-pill grad';
    } else if (snap.ballSaveTimer > 0) {
      modeText = `BALL SAVE ${Math.ceil(snap.ballSaveTimer)}s`;
    }
    const modeKey = `${modeText}|${modeCls}`;
    if (modeKey !== this.lastModeKey) {
      this.lastModeKey = modeKey;
      this.modeBadgeEl.textContent = modeText;
      this.modeBadgeEl.className = modeCls;
    }

    // E-V-O mini HUD pills & Park Passport badge (cached DOM refs — zero per-frame querySelectorAll!)
    if (this.evoPills.length === 0) {
      this.evoPills = Array.from(this.evoContainer.querySelectorAll<HTMLElement>('.evo-pill'));
    }
    const evoKey = `${snap.evoLetters.E ? 1 : 0}${snap.evoLetters.V ? 1 : 0}${snap.evoLetters.O ? 1 : 0}`;
    if (evoKey !== this.lastEvoKey) {
      this.lastEvoKey = evoKey;
      for (const pill of this.evoPills) {
        const letter = pill.dataset.evo as 'E' | 'V' | 'O' | undefined;
        if (!letter) continue;
        pill.classList.toggle(`lit-${letter}`, snap.evoLetters[letter]);
      }
    }
    const riddenCount = snap.ridesCompleted.length;
    const isChamp = snap.parkChampionCount > 0 || riddenCount >= snap.totalRides;
    const passportBadgeKey = `${isChamp ? 1 : 0}|${riddenCount}|${snap.totalRides}`;
    if (passportBadgeKey !== this.lastPassportBadgeKey) {
      this.lastPassportBadgeKey = passportBadgeKey;
      this.passportBadgeEl.textContent = isChamp
        ? `CHAMPION ${riddenCount}/${snap.totalRides}`
        : `RIDES ${riddenCount}/${snap.totalRides}`;
      this.passportBadgeEl.classList.toggle('champion', isChamp);
    }

    // Update Coaster Tycoon Shop modal cards only when capital or purchase status changes
    const tycoonKey = `${snap.tycoonCapital}|${snap.tycoonUpgrades
      .map((u) => `${u.id}:${u.purchased ? 1 : 0}:${u.cost}:${u.level ?? 0}`)
      .join(',')}`;
    if (tycoonKey !== this.lastTycoonKey) {
      this.lastTycoonKey = tycoonKey;
      const permanent = snap.tycoonUpgrades.filter((u) => u.category === 'permanent');
      const repeatable = snap.tycoonUpgrades.filter((u) => u.category === 'repeatable');
      const secret = snap.tycoonUpgrades.find((u) => u.id === 'vipMultiball');

      const renderCard = (u: (typeof snap.tycoonUpgrades)[number]): string => {
        const isRepeatable = Boolean(u.repeatable);
        const canBuy = (!u.purchased || isRepeatable) && snap.tycoonCapital >= u.cost;
        const cardCls =
          u.purchased && !isRepeatable
            ? 'tycoon-card owned'
            : canBuy
            ? 'tycoon-card affordable'
            : 'tycoon-card';
        const btnCls = u.purchased && !isRepeatable ? 'tycoon-buy-btn owned' : 'tycoon-buy-btn';
        const btnText =
          u.buttonLabel ??
          (u.purchased && !isRepeatable ? 'ACTIVE ✓' : `UNLOCK $${u.cost.toLocaleString()}`);
        const badgeHtml =
          u.level !== undefined && (u.level > 0 || u.maxLevel !== undefined)
            ? `<span class="tycoon-level-pill">${
                u.maxLevel ? `LV ${u.level}/${u.maxLevel}` : `LV ${u.level}`
              }</span>`
            : '';
        return `
          <div class="${cardCls}">
            <div>
              <div class="tycoon-card-head">
                <div class="tycoon-card-title" style="color:${u.accentHex}">${u.name.toUpperCase()}</div>
                ${badgeHtml}
              </div>
              <div class="tycoon-card-desc">${u.tagline}</div>
            </div>
            <div class="tycoon-card-foot">
              <span class="tycoon-cost">$${u.cost.toLocaleString()}</span>
              <button class="${btnCls}" type="button" data-tycoon-id="${u.id}" ${!canBuy ? 'disabled' : ''}>${btnText}</button>
            </div>
          </div>
        `;
      };

      this.tycoonCardsEl.innerHTML = `
        <div class="tycoon-section-label">PERMANENT PARK UPGRADES</div>
        <div class="tycoon-grid tycoon-grid-3">${permanent.map(renderCard).join('')}</div>
        <div class="tycoon-section-label">REPEATABLE INVESTMENTS &amp; LIVE PARK EVENTS</div>
        <div class="tycoon-grid">${repeatable.map(renderCard).join('')}</div>
      `;

      if (secret) {
        const canLaunch = snap.tycoonCapital >= secret.cost;
        this.tycoonSecretEl.innerHTML = `
          <div>
            <div class="score-label" style="color:#ff8a75; margin-bottom:2px;">SECRET TYCOON MULTIBALL ATTRACTION</div>
            <div class="tycoon-card-title" style="font-size:15px; color:#fde047;">${secret.name.toUpperCase()}</div>
            <div class="tycoon-card-desc">${secret.tagline}</div>
          </div>
          <button class="cta-btn" style="padding: 10px 20px; font-size: 13px; ${canLaunch ? '' : 'opacity:0.45; cursor:not-allowed; box-shadow:none;'}" type="button" data-tycoon-id="${secret.id}" ${!canLaunch ? 'disabled' : ''}>
            LAUNCH 4-BALL ($${secret.cost.toLocaleString()})
          </button>
        `;
      }
    }

    // Update live progress badges inside Table Guide modal only when visible and changed
    if (!this.guideOverlay.classList.contains('hidden')) {
      const evoLitCount = Number(snap.evoLetters.E) + Number(snap.evoLetters.V) + Number(snap.evoLetters.O);
      const guideKey = `${snap.trapDoorOpen ? 1 : 0}|${snap.mode}|${snap.lockedBalls}|${snap.locksRequired}|${snap.lockProgress}|${snap.lockGoal}|${snap.manorSeals}|${snap.dropTowerCount}|${evoLitCount}|${snap.tycoonCapital}|${riddenCount}|${isChamp ? 1 : 0}`;
      if (guideKey !== this.lastGuideKey) {
        this.lastGuideKey = guideKey;
        if (snap.trapDoorOpen && snap.mode === 'afternoon') {
          this.guideGradStatusEl.textContent = `LOCK ${snap.lockedBalls}/${snap.locksRequired} • DOOR OPEN!`;
        } else {
          this.guideGradStatusEl.textContent = `LOCK ${snap.lockedBalls}/${snap.locksRequired} • QUALIFY ${snap.lockProgress}/${snap.lockGoal}`;
        }
        this.guideFrightStatusEl.textContent =
          snap.mode === 'fright_night'
            ? 'FRIGHT NIGHT ACTIVE!'
            : `SEALS ${snap.manorSeals}/3 • DROPS ${snap.dropTowerCount}`;
        this.guideTourStatusEl.textContent = `E-V-O ${evoLitCount}/3 • CAPITAL $${snap.tycoonCapital}`;
        this.guidePassportStatusEl.textContent = isChamp
          ? `GRAND CHAMPION! (${riddenCount}/${snap.totalRides})`
          : `RIDES ${riddenCount}/${snap.totalRides}`;
      }

      // Only rebuild passport innerHTML when the actual set of ridden/closed rides changes!
      const passportKey = `${snap.ridesCompleted.join(',')}|${snap.closedRides.join(',')}`;
      if (passportKey !== this.lastPassportKey) {
        this.lastPassportKey = passportKey;
        const riddenSet = new Set(snap.ridesCompleted);
        const closedSet = new Set(snap.closedRides);
        this.guidePassportListEl.innerHTML = PARK_RIDES.map((r) => {
          const isRidden = riddenSet.has(r.id);
          const isClosed = closedSet.has(r.id);
          const cls = isClosed ? 'closed' : isRidden ? 'ridden' : '';
          const prefix = isClosed ? '⚡ ' : isRidden ? '✓ ' : '';
          return `<span class="passport-pill ${cls}">${prefix}${r.short}</span>`;
        }).join('');
      }
    }

    const shopsKey = snap.shopsCollected.join(',');
    if (shopsKey !== this.lastShopsKey) {
      this.lastShopsKey = shopsKey;
      const collected = new Set(snap.shopsCollected);
      this.shopsContainer.innerHTML = SHOP_LIST.map(
        (s) => `<span class="shop-tag ${collected.has(s.key) ? 'lit' : ''}">${s.label}</span>`
      ).join('');
    }

    // Hide top callout while intro flyover banner is active so focus stays on the tour spotlight
    if (introActive) {
      this.calloutEl.classList.remove('visible');
    }

    // Color-coded Plunger Skill Shot gauge (visible when a ball sits in the shooter lane)
    const showPlunger = snap.player.inPlunger && !isOver && !isTitle && !introActive;
    const pct = showPlunger ? Math.round(snap.plungerCharge * 100) : -1;
    const plungerKey = `${showPlunger ? 1 : 0}|${canAffordAny ? 1 : 0}|${pct}|${snap.plungerZone}`;
    if (plungerKey !== this.lastPlungerKey) {
      this.lastPlungerKey = plungerKey;
      this.plungerDock.classList.toggle('hidden', !showPlunger);
      if (showPlunger) {
        this.plungerTycoonBtn.classList.toggle('hidden', !canAffordAny);
        this.plungerFill.style.width = `${pct}%`;
        this.plungerNeedle.style.left = `${pct}%`;
        if (snap.plungerCharge <= 0.02) {
          this.plungerHintEl.textContent = 'GOLD/GREEN = +10K • CYAN = +4K';
          this.plungerHintEl.style.color = '#fde047';
        } else if (snap.plungerZone === 'perfect') {
          this.plungerHintEl.textContent = 'RELEASE NOW! PERFECT +10,000!';
          this.plungerHintEl.style.color = '#4ade80';
        } else if (snap.plungerZone === 'good') {
          this.plungerHintEl.textContent = 'GOOD SHOT ZONE (+4,000)';
          this.plungerHintEl.style.color = '#38e8ff';
        } else if (snap.plungerZone === 'under') {
          this.plungerHintEl.textContent = 'UNDERPOWER — HOLD LONGER';
          this.plungerHintEl.style.color = '#fb923c';
        } else {
          this.plungerHintEl.textContent = 'OVERPOWER — TOO HOT!';
          this.plungerHintEl.style.color = '#f87171';
        }
      }
    }

    if (isOver) {
      const totalRamps = Object.values(snap.rampsCompleted).reduce((a, b) => a + b, 0);
      const goKey = `${snap.score}|${snap.highScore}|${riddenCount}|${totalRamps}|${snap.tycoonTotalEarned}|${snap.skillShotsHit}|${snap.easterEggsFound.length}`;
      if (goKey !== this.lastGameOverKey) {
        this.lastGameOverKey = goKey;
        this.finalScoreEl.textContent = snap.score.toLocaleString();
        this.finalHighEl.textContent = snap.highScore.toLocaleString();
        const secretsPart =
          snap.easterEggsFound.length > 0
            ? `  •  SECRETS: ${snap.easterEggsFound.length}/${snap.totalEasterEggs}`
            : '';
        this.finalStatsEl.textContent = `RIDES: ${riddenCount}/${snap.totalRides}  •  COASTERS: ${totalRamps}  •  CAPITAL: $${snap.tycoonTotalEarned}  •  SKILL SHOTS: ${snap.skillShotsHit}${secretsPart}`;
      }
    }
  }
}
