import { TOUR_STOPS } from './tableScene';
import type { LeaderboardEntry } from './platform';
import type { CameraPresetId, PinballState } from './types';

function fmtScore(n: number): string {
  return Math.floor(n).toLocaleString('en-US').padStart(7, '0');
}

export class HudController {
  private elScore = document.getElementById('hud-score')!;
  private elBest = document.getElementById('hud-best')!;
  private elBall = document.getElementById('hud-ball')!;
  private elClock = document.getElementById('hud-clock');
  private elMult = document.getElementById('hud-mult')!;
  private elBallSaveBadge = document.getElementById('hud-ballsave-badge');
  private elModeTimer = document.getElementById('hud-mode-timer')!;
  private elItBadge = document.getElementById('hud-it-badge');
  private elDmdHousing = document.getElementById('dmd-housing')!;
  private elDmdTitle = document.getElementById('dmd-title')!;
  private elDmdSubtitle = document.getElementById('dmd-subtitle')!;
  private elTvCanvas = document.getElementById('tv-static-canvas') as HTMLCanvasElement;
  private tvCtx = this.elTvCanvas.getContext('2d');

  private elMysteryBar = document.getElementById('mystery-bar');
  private elMysteryStatus = document.getElementById('mystery-status');
  private elMysteryLetters = Array.from(document.querySelectorAll<HTMLElement>('.mystery-letter'));
  private elJackpotBar = document.getElementById('jackpot-bar');
  private elJackpotBadge = document.getElementById('jackpot-badge');
  private elJackpotText = document.getElementById('jackpot-text');

  private elCalloutBanner = document.getElementById('callout-banner');
  private elCalloutTitle = document.getElementById('callout-title');
  private elCalloutSub = document.getElementById('callout-sub');
  private elFreezeBanner = document.getElementById('freeze-banner');
  private elFreezeBadge = document.getElementById('freeze-badge');
  private elFreezeTimer = document.getElementById('freeze-timer');
  private elFreezeSub = document.getElementById('freeze-sub');
  private elFreezeBarFill = document.getElementById('freeze-bar-fill');
  private elScorePopups = document.getElementById('score-popups');
  private btnDiff = document.getElementById('btn-difficulty');
  private domCache = new Map<string, string>();

  private elRecorderBar = document.getElementById('recorder-bar');
  private elRecorderText = document.getElementById('recorder-text');
  private elRecorderTape = document.getElementById('recorder-tape');

  private elPillCoffee = document.getElementById('pill-coffee')!;
  private elPillCombo = document.getElementById('pill-combo');
  private elPillDiner = document.getElementById('pill-diner')!;
  private elPillLoop = document.getElementById('pill-loop')!;
  private elPillSlot = document.getElementById('pill-slot');
  private elPillClues = document.getElementById('pill-clues');
  private elPillOwl = document.getElementById('pill-owl')!;
  private elPillExtraBall = document.getElementById('pill-extraball');
  private elPillMeals = document.getElementById('pill-meals');
  private elPillLodge = document.getElementById('pill-lodge')!;

  private elPlungerFill = document.getElementById('plunger-fill')!;
  private elPlungerHint = document.getElementById('plunger-hint')!;
  private elFxFlash = document.getElementById('fx-flash')!;

  private elHudLayer = document.getElementById('hud-layer');
  private elTitleOverlay = document.getElementById('title-overlay')!;
  private elHowToOverlay = document.getElementById('howto-overlay');
  private elCreditsOverlay = document.getElementById('credits-overlay');
  private elGameOverOverlay = document.getElementById('gameover-overlay')!;
  private elFinalScore = document.getElementById('final-score')!;
  private elFinalBest = document.getElementById('final-best')!;
  private wasGameOver = false;

  // Game Over Leaderboard elements
  public elLeaderboardEntryRow = document.getElementById('leaderboard-entry-row');
  public inputInitials = document.getElementById('leaderboard-initials') as HTMLInputElement | null;
  public btnSaveScore = document.getElementById('btn-save-score') as HTMLButtonElement | null;
  private elLeaderboardSavedMsg = document.getElementById('leaderboard-saved-msg');
  private elLeaderboardList = document.getElementById('leaderboard-list');

  // Info / Table & Narrative Guide tabs
  public infoTabBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.info-tab-btn'));
  private infoTabPanels = Array.from(document.querySelectorAll<HTMLElement>('.info-tab-panel'));

  // Opening Screen Interactive Table Tour elements
  private elTourKicker = document.getElementById('tour-kicker');
  private elTourTitle = document.getElementById('tour-title');
  private elTourDesc = document.getElementById('tour-desc');
  private elTourHint = document.getElementById('tour-hint');
  public tourDots = Array.from(document.querySelectorAll<HTMLButtonElement>('.tour-dot'));
  public btnTourPrev = document.getElementById('btn-tour-prev') as HTMLButtonElement | null;
  public btnTourNext = document.getElementById('btn-tour-next') as HTMLButtonElement | null;
  public btnTitleModes = document.getElementById('btn-title-modes') as HTMLButtonElement | null;
  public btnTitleCredits = document.getElementById('btn-title-credits') as HTMLButtonElement | null;
  public btnTitleReduceFlash = document.getElementById('btn-title-reduce-flash') as HTMLButtonElement | null;
  public elPhotoNotice = document.getElementById('photo-notice');
  public btnPhotoReduce = document.getElementById('btn-photo-reduce') as HTMLButtonElement | null;
  public btnPhotoDismiss = document.getElementById('btn-photo-dismiss') as HTMLButtonElement | null;

  // In-Game Camera Zoom & Preset Bar
  private elCameraBar = document.getElementById('camera-bar');
  private elCamZoomVal = document.getElementById('cam-zoom-val');
  public btnZoomIn = document.getElementById('btn-zoom-in') as HTMLButtonElement | null;
  public btnZoomOut = document.getElementById('btn-zoom-out') as HTMLButtonElement | null;
  public camPresetBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cam-preset]'));

  public btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  public btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;
  public btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
  public btnReduceFlash = document.getElementById('btn-reduce-flash') as HTMLButtonElement | null;
  public btnHelp = document.getElementById('btn-help') as HTMLButtonElement | null;
  public btnHowToClose = document.getElementById('btn-howto-close') as HTMLButtonElement | null;
  public btnCredits = document.getElementById('btn-credits') as HTMLButtonElement | null;
  public btnCreditsClose = document.getElementById('btn-credits-close') as HTMLButtonElement | null;
  public btnLaunch = document.getElementById('btn-launch') as HTMLButtonElement | null;

  private lastStaticFrame = 0;
  private tvStaticDrawnOnce = false;
  private tvImageData: ImageData | null = null;
  private activePopups: Array<{ el: HTMLElement; x: number; y: number }> = [];

  public setMuted(muted: boolean): void {
    this.setText(this.btnMute, 'muteBtn', muted ? 'SFX OFF' : 'SFX ON');
  }

  public setInfoTab(tabId: string): void {
    for (const btn of this.infoTabBtns) {
      const active = btn.dataset.infoTab === tabId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    for (const panel of this.infoTabPanels) {
      panel.classList.toggle('active', panel.dataset.infoPanel === tabId);
    }
  }

  public renderLeaderboard(
    entries: LeaderboardEntry[],
    opts: { savedThisRun: boolean; savedRank: number; savedInitials: string; defaultInitials: string; canSave: boolean }
  ): void {
    if (this.elLeaderboardEntryRow) {
      const showEntry = !opts.savedThisRun && opts.canSave;
      this.elLeaderboardEntryRow.style.display = showEntry ? 'flex' : 'none';
    }
    if (this.elLeaderboardSavedMsg) {
      if (opts.savedThisRun) {
        this.elLeaderboardSavedMsg.textContent =
          opts.savedRank > 0
            ? `SAVED RANK #${opts.savedRank} — ${opts.savedInitials}`
            : `RUN RECORDED — ${opts.savedInitials}`;
        this.elLeaderboardSavedMsg.classList.add('visible');
      } else {
        this.elLeaderboardSavedMsg.classList.remove('visible');
      }
    }
    if (!this.elLeaderboardList) return;
    this.elLeaderboardList.innerHTML = '';
    if (entries.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'leaderboard-empty';
      empty.textContent = 'NO SCORES YET — ENTER YOUR INITIALS ABOVE!';
      this.elLeaderboardList.appendChild(empty);
      return;
    }
    entries.forEach((entry, i) => {
      const rank = i + 1;
      const li = document.createElement('li');
      const rankClass = rank <= 3 ? ` rank-${rank}` : '';
      const hlClass = opts.savedThisRun && opts.savedRank === rank ? ' highlight' : '';
      li.className = `leaderboard-row${rankClass}${hlClass}`;

      const spanRank = document.createElement('span');
      spanRank.className = 'leaderboard-rank';
      spanRank.textContent = `#${rank}`;

      const spanName = document.createElement('span');
      spanName.className = 'leaderboard-name';
      spanName.textContent = entry.initials;

      const spanPts = document.createElement('span');
      spanPts.className = 'leaderboard-pts';
      spanPts.textContent = Math.floor(entry.score).toLocaleString('en-US');

      li.appendChild(spanRank);
      li.appendChild(spanName);
      li.appendChild(spanPts);
      this.elLeaderboardList!.appendChild(li);
    });
  }

  private setClass(el: Element | null, key: string, className: string, on: boolean): void {
    if (!el) return;
    const val = on ? '1' : '0';
    if (this.domCache.get(key) === val) return;
    this.domCache.set(key, val);
    el.classList.toggle(className, on);
  }

  private setStyle(el: HTMLElement | null, key: string, prop: 'display' | 'opacity' | 'width' | 'background' | 'pointerEvents', value: string): void {
    if (!el) return;
    if (this.domCache.get(key) === value) return;
    this.domCache.set(key, value);
    el.style[prop] = value;
  }

  public updateTourCard(tourIndex: number): void {
    const idx = Math.max(0, Math.min(TOUR_STOPS.length - 1, tourIndex));
    if (this.domCache.get('tourIdx') === String(idx)) return;
    this.domCache.set('tourIdx', String(idx));
    const stop = TOUR_STOPS[idx] ?? TOUR_STOPS[0];
    this.setText(this.elTourKicker, 'tourKicker', stop.kicker);
    this.setText(this.elTourTitle, 'tourTitle', stop.title);
    this.setText(this.elTourDesc, 'tourDesc', stop.desc);
    this.setText(this.elTourHint, 'tourHint', stop.targetHint);
    for (let i = 0; i < this.tourDots.length; i++) {
      this.tourDots[i].classList.toggle('active', i === idx);
    }
  }

  public updateCameraBar(visible: boolean, zoom: number, activePreset: CameraPresetId): void {
    this.setClass(this.elCameraBar, 'camBarHidden', 'hidden', !visible);
    this.setText(this.elCamZoomVal, 'camZoom', `${zoom.toFixed(1)}×`);
    if (this.domCache.get('camPreset') !== activePreset) {
      this.domCache.set('camPreset', activePreset);
      for (const btn of this.camPresetBtns) {
        btn.classList.toggle('active', btn.dataset.camPreset === activePreset);
      }
    }
  }

  public spawnScorePopup(
    screenX: number,
    screenY: number,
    text: string,
    variant: 'gold' | 'cyan' | 'lavender' | 'emerald' | 'crimson' = 'gold'
  ): void {
    if (!this.elScorePopups) return;
    // Cap concurrent popups and prevent vertical overlap using cached coordinates (zero DOM reflow!)
    if (this.activePopups.length >= 10) {
      const oldest = this.activePopups.shift();
      oldest?.el.remove();
    }
    const clampedX = Math.max(64, Math.min(window.innerWidth - 64, screenX));
    const clampedY = Math.max(96, Math.min(window.innerHeight - 64, screenY));
    for (let i = this.activePopups.length - 1; i >= 0; i--) {
      const prev = this.activePopups[i];
      if (Math.abs(prev.x - clampedX) < 160 && Math.abs(prev.y - clampedY) < 28) {
        prev.el.remove();
        this.activePopups.splice(i, 1);
      }
    }
    const el = document.createElement('div');
    el.className = `score-popup${variant !== 'gold' ? ` ${variant}` : ''}`;
    el.textContent = text;
    el.style.left = `${clampedX}px`;
    el.style.top = `${clampedY}px`;
    this.elScorePopups.appendChild(el);
    const entry = { el, x: clampedX, y: clampedY };
    this.activePopups.push(entry);
    window.setTimeout(() => {
      el.remove();
      const idx = this.activePopups.indexOf(entry);
      if (idx >= 0) this.activePopups.splice(idx, 1);
    }, 1180);
  }

  private setText(el: HTMLElement | null, key: string, value: string): void {
    if (!el) return;
    if (this.domCache.get(key) === value) return;
    this.domCache.set(key, value);
    el.textContent = value;
  }

  public update(state: PinballState, ballInShooter: boolean): void {
    this.setText(this.elScore, 'score', fmtScore(state.score));
    this.setText(this.elBest, 'best', `BEST ${fmtScore(state.highScore)}`);
    const maxBalls = 3 + state.extraBallsAwarded;
    this.setText(
      this.elBall,
      'ball',
      state.activeBalls > 1
        ? `BALL ${state.ballNumber}/${maxBalls} (${state.activeBalls}X)`
        : `BALL ${state.ballNumber}/${maxBalls}`
    );

    if (this.elClock) {
      const h = Math.floor(state.clockMinutes / 60) % 12 || 12;
      const m = Math.floor(state.clockMinutes % 60);
      const isPortal = state.clockMinutes === 157 || state.clockMinutes === 197;
      this.setText(this.elClock, 'clock', `${h}:${m.toString().padStart(2, '0')}`);
      this.elClock.classList.toggle('lit', isPortal);
    }

    let totalMult = 1;
    totalMult += Math.max(0, state.coffeeMultiplier - 1);
    totalMult += Math.max(0, state.shotComboMultiplier - 1);
    if (state.pieDoubleTimer > 0) totalMult += 1;
    if (state.mealsOnWheelsTimer > 0) totalMult += 1;
    if (state.rampCascadeTimer > 0) totalMult += 1;
    if (state.nightShiftActive) totalMult += 1;
    if (state.mode === 'lodge_escape' || state.mode === 'echoes_multiball') totalMult += 2;
    else if (state.mode === 'finale_multiball') totalMult += 3;
    else if (
      state.mode === 'mystery_jackpot' ||
      state.mode === 'mirror_multiball' ||
      state.mode === 'golden_pearl'
    ) {
      totalMult += 1;
    }
    totalMult = Math.min(6, totalMult);
    this.setText(this.elMult, 'mult', state.nightShiftActive ? `NIGHT ${totalMult}X` : `${totalMult}X`);
    this.elMult.classList.toggle('lit', totalMult > 1 || state.nightShiftActive);

    if (this.btnDiff) {
      this.setText(
        this.btnDiff,
        'diff',
        state.difficulty === 'casual' ? 'CASUAL' : state.difficulty === 'tournament' ? 'TOURN' : 'STD'
      );
    }

    if (this.btnReduceFlash) {
      this.setText(this.btnReduceFlash, 'rfHud', state.reduceFlashing ? 'REDUCE FLASH: ON' : 'REDUCE FLASH: OFF');
      this.setClass(this.btnReduceFlash, 'rfHudAct', 'active', state.reduceFlashing);
    }
    if (this.btnTitleReduceFlash) {
      this.setText(
        this.btnTitleReduceFlash,
        'rfTitle',
        state.reduceFlashing ? 'REDUCE FLASHING: ON' : 'REDUCE FLASHING: OFF'
      );
      this.setClass(this.btnTitleReduceFlash, 'rfTitleAct', 'active', state.reduceFlashing);
    }
    if (this.elPhotoNotice) {
      const showNotice = state.screen === 'title' && state.photoNoticeVisible;
      this.setClass(this.elPhotoNotice, 'photoNoticeHid', 'hidden', !showNotice);
    }

    // Ball Save badge (rising difficulty: 10s/6s/4s Standard, +4s Casual, none Tournament)
    if (this.elBallSaveBadge) {
      if (state.ballSaveTimer > 0) {
        if (this.elBallSaveBadge.style.display !== 'block') this.elBallSaveBadge.style.display = 'block';
        this.setText(this.elBallSaveBadge, 'bsave', `BALL SAVE ${Math.ceil(state.ballSaveTimer)}s`);
      } else if (this.elBallSaveBadge.style.display !== 'none') {
        this.elBallSaveBadge.style.display = 'none';
      }
    }

    // Determine active freeze countdown (PIE TIME 4.6s or Noir Strobe freeze window noirStrobeTimer > 1.8)
    const pieFrozenSec = state.pieTimeTimer > 0 ? state.pieTimeTimer : 0;
    const noirFrozenSec = state.noirStrobeTimer > 1.8 ? state.noirStrobeTimer - 1.8 : 0;
    const isFrozen = state.screen === 'playing' && !state.howToPlayOpen && !state.creditsOpen && (pieFrozenSec > 0 || noirFrozenSec > 0);

    // Mode timer badge
    let modeText = '';
    if (pieFrozenSec > 0) {
      modeText = `PIE FROZEN ${Math.ceil(pieFrozenSec)}s`;
    } else if (noirFrozenSec > 0) {
      modeText = `FROZEN ${Math.ceil(noirFrozenSec)}s`;
    } else if (state.noirStrobeTimer > 0) {
      modeText = `NOIR STROBE ${Math.ceil(state.noirStrobeTimer)}s`;
    } else if (state.nightShiftActive && state.nightShiftTimer > 0) {
      modeText = `NIGHT SHIFT 2X (${Math.ceil(state.nightShiftTimer)}s)`;
    } else if (state.goldenPearlSpaceTimer > 0) {
      modeText = `LAVENDER SEA ${Math.ceil(state.goldenPearlSpaceTimer)}s`;
    } else if (state.dreamyModeTimer > 0) {
      modeText = `DREAMY ${Math.ceil(state.dreamyModeTimer)}s`;
    } else if (state.mode !== 'normal' && state.modeTimer > 0) {
      const label =
        state.mode === 'finale_multiball'
          ? 'FINALE MB'
          : state.mode === 'echoes_multiball'
            ? 'ECHOES MB'
            : state.mode === 'lodge_escape'
              ? 'LODGE ESCAPE'
              : state.mode === 'owl_swarm'
                ? 'OWL SWARM'
                : state.mode === 'mirror_multiball'
                  ? 'MIRROR MB'
                  : state.mode === 'golden_pearl'
                    ? 'GOLDEN PEARL'
                    : 'MYSTERY OWL';
      modeText = `${label} ${Math.ceil(state.modeTimer)}s`;
    } else if (state.rampCascadeTimer > 0) {
      modeText = `RAMP CASCADE ${Math.ceil(state.rampCascadeTimer)}s`;
    } else if (state.mealsOnWheelsTimer > 0) {
      modeText = `MEALS 2X ${Math.ceil(state.mealsOnWheelsTimer)}s`;
    } else if (state.pieDoubleTimer > 0) {
      modeText = `PIE 2X ${Math.ceil(state.pieDoubleTimer)}s`;
    } else if (state.rampComboTimer > 0 && state.rampComboCount > 0) {
      modeText = `FIRE RAMP x${state.rampComboCount} (${Math.ceil(state.rampComboTimer)}s)`;
    } else if (state.shotComboTimer > 0 && state.shotComboMultiplier > 1) {
      modeText = `COMBO ${state.shotComboMultiplier}X (${Math.ceil(state.shotComboTimer)}s)`;
    } else if (state.upperSkillShotTimer > 0) {
      modeText = `COMBO SKILL ${Math.ceil(state.upperSkillShotTimer)}s`;
    } else if (state.skillShotTimer > 0) {
      modeText = `SKILL SHOT ${Math.ceil(state.skillShotTimer)}s`;
    } else if (state.bookshelfOpenTimer > 0) {
      modeText = `STUDY ${Math.ceil(state.bookshelfOpenTimer)}s`;
    }

    if (modeText) {
      this.setText(this.elModeTimer, 'modeTimer', modeText);
      if (this.elModeTimer.style.display !== 'block') this.elModeTimer.style.display = 'block';
    } else if (this.elModeTimer.style.display !== 'none') {
      this.elModeTimer.style.display = 'none';
    }

    // Dark Mist indicator
    if (this.elItBadge) {
      if (state.itSpiritActive) {
        if (this.elItBadge.style.display !== 'block') this.elItBadge.style.display = 'block';
        this.setText(this.elItBadge, 'itBadge', `DARK MIST • ${state.itSpiritHitsRemaining} HITS`);
      } else if (this.elItBadge.style.display !== 'none') {
        this.elItBadge.style.display = 'none';
      }
    }

    // DMD styling & Retro TV static secret override
    const dmdMode =
      state.tvStaticTimer > 0
        ? 'mode-tv'
        : state.goldenPearlSpaceTimer > 0 || state.mode === 'golden_pearl'
          ? 'mode-pearl'
          : state.mode === 'lodge_escape' || state.mode === 'finale_multiball'
            ? 'mode-lodge'
            : state.mode === 'owl_swarm' ||
                state.mode === 'mystery_jackpot' ||
                state.mode === 'echoes_multiball' ||
                state.dreamyModeTimer > 0
              ? 'mode-owl'
              : state.mode === 'mirror_multiball' || state.mysteryPortalOpen || state.sapphireReady
                ? 'mode-mirror'
                : '';
    if (this.domCache.get('dmdMode') !== dmdMode) {
      this.domCache.set('dmdMode', dmdMode);
      this.elDmdHousing.className = dmdMode ? `dmd-housing ${dmdMode}` : 'dmd-housing';
    }
    if (state.tvStaticTimer > 0) {
      this.elTvCanvas.classList.add('active');
      this.setText(this.elDmdTitle, 'dmdTitle', `TV BONUS: +${state.tvSecretValue.toLocaleString()}`);
      this.setText(this.elDmdSubtitle, 'dmdSub', `${state.tvSecretLabel} (${Math.ceil(state.tvStaticTimer)}s)`);
      this.drawTvStatic(state.reduceFlashing);
    } else {
      this.tvStaticDrawnOnce = false;
      this.elTvCanvas.classList.remove('active');
      this.setText(this.elDmdTitle, 'dmdTitle', state.dmdTitle);
      this.setText(this.elDmdSubtitle, 'dmdSub', state.dmdSubtitle);
    }

    // M-Y-S-T-E-R-Y & Sapphire Rose Clues Progress Bar
    if (this.elMysteryBar && this.elMysteryStatus) {
      this.elMysteryBar.classList.toggle(
        'portal-open',
        state.mysteryPortalOpen || state.sapphireReady || state.mode === 'mirror_multiball' || state.mode === 'finale_multiball'
      );
      const rosePetalsLit = Math.floor(
        (state.sapphireClues / Math.max(1, state.sapphireCluesRequired)) * this.elMysteryLetters.length
      );
      for (let i = 0; i < this.elMysteryLetters.length; i++) {
        this.elMysteryLetters[i].classList.toggle(
          'lit',
          i < Math.max(state.mysteryLetters, rosePetalsLit) || state.mysteryPortalOpen || state.sapphireReady || state.mode === 'finale_multiball'
        );
      }
      const mStatus =
        state.mode === 'finale_multiball'
          ? 'FINALE MB!'
          : state.sapphireReady
            ? 'SOLVE PORTAL!'
            : state.mode === 'mirror_multiball'
              ? 'MIRROR MB!'
              : state.mysteryPortalOpen
                ? 'PORTAL OPEN'
                : `SAPPHIRE ROSE ${state.sapphireClues}/${state.sapphireCluesRequired}`;
      this.setText(this.elMysteryStatus, 'mStatus', mStatus);
    }

    // Persistent Jackpot Progression & Lit-Shot Tracker Bar
    if (this.elJackpotBar && this.elJackpotBadge && this.elJackpotText) {
      let jpMode: 'idle' | 'lit' | 'lit-lavender' = 'idle';
      let jpBadge = 'JACKPOT';
      let jpText = '';

      if (state.mode === 'finale_multiball') {
        jpMode = 'lit';
        jpBadge = 'SUPER JACKPOT LIT!';
        jpText = 'SHOOT LIT FIRE RAMPS OR CENTER PORTAL (+120K EACH)';
      } else if (state.mode === 'echoes_multiball') {
        jpMode = 'lit-lavender';
        jpBadge = 'ECHOES MULTIBALL!';
        jpText = '10X RAMP MASTER • ALL RAMPS + GOLDEN PEARL LIT!';
      } else if (state.goldenPearlAvailable) {
        jpMode = 'lit-lavender';
        jpBadge = 'JACKPOT LIT!';
        jpText = 'SHOOT GLOWING GOLDEN PEARL IN CENTER LODGE (+250K)';
      } else if (state.sapphireReady || state.solveMysteryReady) {
        jpMode = 'lit';
        jpBadge = 'FINALE READY!';
        jpText = 'SHOOT CENTER LODGE PORTAL FOR SUPER JACKPOT MULTIBALL';
      } else if (state.mode === 'mirror_multiball') {
        jpMode = 'lit';
        jpBadge = 'JACKPOT LIT!';
        jpText = 'SHOOT CENTER PORTAL FOR PORTAL JACKPOTS';
      } else if (state.mode === 'owl_swarm') {
        jpMode = 'lit-lavender';
        jpBadge = 'OWL MULTIBALL!';
        jpText = 'SHOOT LIT FOREST OWLS & CENTER LODGE PEARL (+250K)';
      } else if (state.mode === 'mystery_jackpot') {
        jpMode = 'lit-lavender';
        jpBadge = 'OWL JACKPOT!';
        jpText = 'SPECTRAL OWL ACTIVE • ALL SHOTS BOOSTED';
      } else if (state.owlLockLit) {
        jpMode = 'lit';
        jpBadge = 'LOCK LIT!';
        jpText = `SHOOT OWL CAVE (${state.treeLocks}/3) -> MULTIBALL JACKPOT`;
      } else if (state.mysteryPortalOpen) {
        jpMode = 'lit';
        jpBadge = 'PORTAL OPEN!';
        jpText = 'SHOOT CENTER PORTAL FOR MIRROR MULTIBALL JACKPOT';
      } else if (state.slotHitsProgress >= 4) {
        jpMode = 'lit';
        jpBadge = '777 READY!';
        jpText = '1 MORE HIT ON LEFT 777 SLOT -> 777 JACKPOT + BALL SAVE';
      } else {
        jpMode = 'idle';
        jpBadge = 'JACKPOT PATH';
        jpText = `MULTIBALL (OWLS ${state.treeLocks}/3) • 777 SLOT (${state.slotHitsProgress}/5) • ROSE (${state.sapphireClues}/${state.sapphireCluesRequired})`;
      }

      const nextJpClass = jpMode === 'idle' ? 'jackpot-bar' : `jackpot-bar ${jpMode}`;
      if (this.domCache.get('jpClass') !== nextJpClass) {
        this.domCache.set('jpClass', nextJpClass);
        this.elJackpotBar.className = nextJpClass;
      }
      this.setText(this.elJackpotBadge, 'jpBadge', jpBadge);
      this.setText(this.elJackpotText, 'jpText', jpText);
    }

    // Unmistakable Scene & Ball Frozen Countdown Banner
    if (this.elFreezeBanner) {
      this.elFreezeBanner.classList.toggle('visible', isFrozen);
      this.elFreezeBanner.classList.toggle('pie-freeze', pieFrozenSec > 0);
      if (isFrozen) {
        const rem = pieFrozenSec > 0 ? pieFrozenSec : noirFrozenSec;
        const maxDur = pieFrozenSec > 0 ? 4.6 : 2.8;
        const pct = Math.max(0, Math.min(100, (rem / maxDur) * 100));
        this.setText(
          this.elFreezeBadge,
          'freezeBadge',
          pieFrozenSec > 0 ? 'PIE TIME • SCENE & BALL FROZEN' : 'NOIR STROBE • SCENE & BALL FROZEN'
        );
        this.setText(this.elFreezeTimer, 'freezeTimer', `${rem.toFixed(1)}s`);
        this.setText(this.elFreezeSub, 'freezeSub', 'FLIPPERS ACTIVE • BALL RESUMES AT 0.0s');
        if (this.elFreezeBarFill) {
          this.elFreezeBarFill.style.width = `${pct.toFixed(1)}%`;
        }
      }
    }

    // Center Screen Callout Banner (suppressed while Freeze Banner is visible so they never overlap)
    if (this.elCalloutBanner && this.elCalloutTitle && this.elCalloutSub) {
      const showCallout =
        !isFrozen &&
        state.screen === 'playing' &&
        !state.howToPlayOpen &&
        !state.creditsOpen &&
        state.calloutTimer > 0 &&
        state.calloutTitle.length > 0;
      const nextCalloutClass = showCallout ? `visible accent-${state.calloutAccent}` : `accent-${state.calloutAccent}`;
      if (this.domCache.get('calloutClass') !== nextCalloutClass) {
        this.domCache.set('calloutClass', nextCalloutClass);
        this.elCalloutBanner.className = nextCalloutClass;
      }
      if (showCallout) {
        this.setText(this.elCalloutTitle, 'calloutTitle', state.calloutTitle);
        this.setText(this.elCalloutSub, 'calloutSub', state.calloutSubtitle);
      }
    }

    // Story / Voice Recorder strip
    if (this.elRecorderBar && this.elRecorderText && this.elRecorderTape) {
      const showRec = state.screen === 'playing' && state.recorderTimer > 0 && state.recorderText.length > 0;
      this.setClass(this.elRecorderBar, 'recVis', 'visible', showRec);
      if (showRec) {
        const cat = state.recorderCategory || 'CASE LOG';
        const spk = state.recorderSpeaker ? ` • ${state.recorderSpeaker}` : '';
        const isPhoneCall = cat.startsWith('SHERIFF LINE');
        this.setText(
          this.elRecorderTape,
          'recTape',
          isPhoneCall ? `${cat}${spk}` : `${cat} ${state.storiesHeardCount}/${state.storiesTotal}${spk}`
        );
        this.setText(this.elRecorderText, 'recText', `"${state.recorderText}"`);
      }
    }

    // Bottom zone pills (cached so unchanged pills perform 0 DOM mutations per frame)
    this.setText(this.elPillCoffee, 'pillCoffee', `COFFEE ${state.coffeeMultiplier}X`);
    this.setClass(this.elPillCoffee, 'pillCoffeeA', 'amber', state.coffeeMultiplier > 1 || state.skillShotTimer > 0);

    if (this.elPillCombo) {
      this.setText(
        this.elPillCombo,
        'pillCombo',
        state.shotComboMultiplier > 1 && state.shotComboTimer > 0
          ? `COMBO ${state.shotComboMultiplier}X (${Math.ceil(state.shotComboTimer)}s)`
          : `COMBO ${state.shotComboMultiplier}X`
      );
      this.setClass(this.elPillCombo, 'pillComboL', 'lavender', state.shotComboMultiplier >= 4);
      this.setClass(this.elPillCombo, 'pillComboA', 'amber', state.shotComboMultiplier >= 2 && state.shotComboMultiplier < 4);
    }

    this.setText(
      this.elPillDiner,
      'pillDiner',
      state.pieTimeTimer > 0
        ? `PIE TIME ${Math.ceil(state.pieTimeTimer)}s`
        : state.dreamyModeTimer > 0
          ? `DREAMY ${Math.ceil(state.dreamyModeTimer)}s`
          : state.pieDoubleTimer > 0
            ? 'PIE 2X'
            : `PIE ${state.pieLanesLit}/3 • DINER ${state.dinerTargetsLit}/3`
    );
    this.setClass(
      this.elPillDiner,
      'pillDinerA',
      'active',
      state.pieTimeTimer > 0 || state.pieDoubleTimer > 0 || state.dreamyModeTimer > 0
    );

    const totalRamps = state.totalRampHits;
    const nextRampMilestone = totalRamps < 5 ? 5 : totalRamps < 7 ? 7 : totalRamps < 13 ? 13 : 0;
    this.setText(
      this.elPillLoop,
      'pillLoop',
      state.mode === 'echoes_multiball'
        ? 'ECHOES MB!'
        : state.sameRampStreakCount >= 2 && state.sameRampStreakCount <= 10
          ? `STREAK ${state.sameRampStreakCount}/10`
          : state.rampComboCount >= 2 && state.rampComboTimer > 0
            ? `${state.rampComboName} x${state.rampComboCount}`
            : nextRampMilestone > 0
              ? `RAMPS ${totalRamps}/${nextRampMilestone}`
              : `RAMPS ${totalRamps}★`
    );
    this.setClass(
      this.elPillLoop,
      'pillLoopA',
      'amber',
      totalRamps > 0 || state.rampComboCount >= 2 || state.rampCascadeTimer > 0 || state.sameRampStreakCount >= 2
    );
    this.setClass(
      this.elPillLoop,
      'pillLoopL',
      'lavender',
      totalRamps >= 13 || state.rampCascadeTimer > 0 || state.mode === 'echoes_multiball' || state.sameRampStreakCount >= 7
    );

    // Main-playfield 777 Slot Machine pill
    if (this.elPillSlot) {
      const sevensDisplay =
        state.slotSevens >= 3
          ? 'SLOT 777!'
          : state.slotSevens === 2
            ? `SLOT 77- ${state.slotHitsProgress}/5`
            : state.slotSevens === 1
              ? `SLOT 7-- ${state.slotHitsProgress}/5`
              : `SLOT ${state.slotHitsProgress}/5`;
      this.setText(this.elPillSlot, 'pillSlot', sevensDisplay);
      this.setClass(this.elPillSlot, 'pillSlotAct', 'active', state.slotSevens >= 2 || state.ballSaveTimer > 0);
      this.setClass(this.elPillSlot, 'pillSlotAmb', 'amber', state.slotSevens < 2 && state.ballSaveTimer <= 0);
    }

    // Cedar Log / Field Notebook / Donut Clue Chain pill
    if (this.elPillClues) {
      this.setText(this.elPillClues, 'pillClues', `CLUES ${state.clueChainSteps.length}/3`);
      this.setClass(this.elPillClues, 'pillCluesA', 'amber', state.clueChainSteps.length > 0 && state.clueChainSteps.length < 3);
      this.setClass(this.elPillClues, 'pillCluesL', 'lavender', state.clueChainCompletions > 0);
    }

    // Forest Owl Swarm multi-lock pill
    if (state.mode === 'owl_swarm') {
      this.setText(this.elPillOwl, 'pillOwl', 'OWL SWARM!');
      this.setClass(this.elPillOwl, 'pillOwlAct', 'active', true);
      this.setClass(this.elPillOwl, 'pillOwlAmb', 'amber', false);
    } else if (state.owlLockLit) {
      this.setText(this.elPillOwl, 'pillOwl', `OWL LOCK (${state.treeLocks}/3)`);
      this.setClass(this.elPillOwl, 'pillOwlAct', 'active', true);
      this.setClass(this.elPillOwl, 'pillOwlAmb', 'amber', false);
    } else {
      this.setText(this.elPillOwl, 'pillOwl', `OWL LOCK ${state.treeLocks}/3`);
      this.setClass(this.elPillOwl, 'pillOwlAct', 'active', state.treeLocks >= 2);
      this.setClass(this.elPillOwl, 'pillOwlAmb', 'amber', state.treeLocks < 2);
    }

    // Hard Extra Ball progress pill (Clock Portals + Upper-Flank Extra Ball Targets!)
    if (this.elPillExtraBall) {
      const clkDone = state.clockPortalsOpened >= state.extraBallClockRequired;
      const hitsDone = state.extraBallHits >= state.extraBallHitsRequired;
      this.setText(
        this.elPillExtraBall,
        'pillEB',
        clkDone && hitsDone
          ? 'EXTRA BALL!'
          : `EB ${state.extraBallHits}/${state.extraBallHitsRequired} • CLK ${Math.min(state.clockPortalsOpened, state.extraBallClockRequired)}/${state.extraBallClockRequired}`
      );
      this.setClass(this.elPillExtraBall, 'pillEBAct', 'active', clkDone);
      this.setClass(this.elPillExtraBall, 'pillEBAmb', 'amber', !clkDone);
    }

    // Meals on Wheels edge shot pill (once per ball)
    if (this.elPillMeals) {
      this.setText(
        this.elPillMeals,
        'pillMeals',
        state.mealsOnWheelsTimer > 0
          ? `MEALS ${Math.ceil(state.mealsOnWheelsTimer)}s`
          : state.mealsOnWheelsUsedThisBall
            ? 'MEALS DONE'
            : 'MEALS EDGE'
      );
      this.setClass(this.elPillMeals, 'pillMealsAct', 'active', state.mealsOnWheelsTimer > 0);
    }

    // Lodge / Golden Pearl / Pop-Up Furniture pill
    if (state.goldenPearlSpaceTimer > 0) {
      this.setText(this.elPillLodge, 'pillLodge', 'GOLDEN PEARL!');
      this.setClass(this.elPillLodge, 'pillLodgeAct', 'active', false);
      this.setClass(this.elPillLodge, 'pillLodgeLav', 'lavender', true);
    } else if (state.goldenPearlAvailable) {
      this.setText(this.elPillLodge, 'pillLodge', 'PEARL LIT!');
      this.setClass(this.elPillLodge, 'pillLodgeAct', 'active', false);
      this.setClass(this.elPillLodge, 'pillLodgeLav', 'lavender', true);
    } else if (state.mode === 'lodge_escape') {
      this.setText(this.elPillLodge, 'pillLodge', `LODGE • PROPS ${state.lodgeFurnitureHits}/3`);
      this.setClass(this.elPillLodge, 'pillLodgeAct', 'active', true);
      this.setClass(this.elPillLodge, 'pillLodgeLav', 'lavender', false);
    } else {
      this.setText(this.elPillLodge, 'pillLodge', `LODGE ${state.lodgeComboHits}/4`);
      this.setClass(this.elPillLodge, 'pillLodgeAct', 'active', state.lodgeComboHits > 0);
      this.setClass(this.elPillLodge, 'pillLodgeLav', 'lavender', false);
    }

    // Plunger meter with live power % feedback & auto-shoot countdown hint
    const pct = Math.round(state.plungerCharge * 100);
    this.setStyle(this.elPlungerFill, 'plungerW', 'width', `${pct}%`);
    const autoSec = ballInShooter && state.shooterAutoLaunchIn > 0 ? Math.ceil(state.shooterAutoLaunchIn) : 0;
    this.setText(
      this.elPlungerHint,
      'plungerHint',
      pct > 2
        ? `POWER ${pct}%`
        : ballInShooter
          ? autoSec > 0
            ? `HOLD SPACE • AUTO ${autoSec}s`
            : 'HOLD SPACE • TAP = SKILL'
          : 'READY'
    );
    this.setStyle(this.elPlungerHint, 'plungerOp', 'opacity', ballInShooter || pct > 2 ? '1' : '0.55');
    if (this.btnLaunch) {
      const showLaunch = state.screen === 'playing' && !state.howToPlayOpen && ballInShooter;
      this.setStyle(this.btnLaunch, 'launchDisp', 'display', showLaunch ? 'inline-block' : 'none');
      if (ballInShooter) {
        this.setText(this.btnLaunch, 'launchTxt', autoSec > 0 ? `LAUNCH (${autoSec}s)` : 'LAUNCH');
      }
    }

    // Screen atmospheric washes (strictly <= 3 Hz; slow fades only when Reduce Flashing is enabled)
    if (state.strobeFlashTimer > 0 && !state.reduceFlashing) {
      const a = Math.min(0.24, state.strobeFlashTimer * 1.8);
      this.setStyle(this.elFxFlash, 'fxBg', 'background', `rgba(255, 248, 232, ${a.toFixed(2)})`);
      this.setStyle(this.elFxFlash, 'fxOp', 'opacity', '1');
    } else if (state.mode === 'finale_multiball') {
      const freq = state.reduceFlashing ? 0.0022 : 0.011; // ~0.35 Hz slow fade or ~1.75 Hz safe pulse (< 3 Hz)
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * freq);
      const fireA = (state.reduceFlashing ? 0.08 + pulse * 0.06 : 0.12 + pulse * 0.10).toFixed(2);
      this.setStyle(this.elFxFlash, 'fxBg', 'background', `radial-gradient(circle, rgba(255, 160, 48, 0.04), rgba(255, 92, 24, ${fireA}))`);
      this.setStyle(this.elFxFlash, 'fxOp', 'opacity', '1');
    } else if (state.goldenPearlSpaceTimer > 0) {
      this.setStyle(
        this.elFxFlash,
        'fxBg',
        'background',
        'radial-gradient(circle, rgba(206, 152, 255, 0.05), rgba(92, 34, 158, 0.22))'
      );
      this.setStyle(this.elFxFlash, 'fxOp', 'opacity', '1');
    } else if (state.lavenderWashTimer > 0) {
      const a = Math.min(0.16, state.lavenderWashTimer * 0.08);
      this.setStyle(
        this.elFxFlash,
        'fxBg',
        'background',
        `radial-gradient(circle, rgba(196, 152, 235, ${(a * 0.6).toFixed(2)}), rgba(104, 62, 165, ${a.toFixed(2)}))`
      );
      this.setStyle(this.elFxFlash, 'fxOp', 'opacity', '1');
    } else if (state.itSpiritActive) {
      this.setStyle(
        this.elFxFlash,
        'fxBg',
        'background',
        'radial-gradient(circle, rgba(20, 34, 36, 0.04), rgba(10, 18, 22, 0.28))'
      );
      this.setStyle(this.elFxFlash, 'fxOp', 'opacity', '1');
    } else if (state.mode === 'lodge_escape') {
      this.setStyle(this.elFxFlash, 'fxBg', 'background', 'radial-gradient(circle, rgba(185, 28, 48, 0.03), rgba(110, 12, 26, 0.14))');
      this.setStyle(this.elFxFlash, 'fxOp', 'opacity', '1');
    } else {
      this.setStyle(this.elFxFlash, 'fxOp', 'opacity', '0');
    }

    // Overlays
    const showTitle = state.screen === 'title';
    if (this.elHudLayer) {
      this.setStyle(this.elHudLayer, 'hudDisp', 'display', showTitle ? 'none' : 'flex');
    }
    this.setClass(this.elTitleOverlay, 'titleHid', 'hidden', !showTitle);
    this.setStyle(this.elTitleOverlay, 'titleDisp', 'display', showTitle ? 'flex' : 'none');
    this.setStyle(this.elTitleOverlay, 'titlePtr', 'pointerEvents', showTitle ? 'auto' : 'none');
    if (showTitle) {
      this.updateTourCard(state.tourIndex);
    }

    this.updateCameraBar(
      state.screen === 'playing' && !state.howToPlayOpen && !state.creditsOpen,
      state.cameraZoom,
      state.cameraPreset
    );

    if (this.elHowToOverlay) {
      const showHowTo = (state.screen === 'playing' || state.screen === 'title') && state.howToPlayOpen;
      this.setClass(this.elHowToOverlay, 'howToHid', 'hidden', !showHowTo);
      this.setStyle(this.elHowToOverlay, 'howToDisp', 'display', showHowTo ? 'flex' : 'none');
      this.setStyle(this.elHowToOverlay, 'howToPtr', 'pointerEvents', showHowTo ? 'auto' : 'none');
    }

    if (this.elCreditsOverlay) {
      const showCredits = (state.screen === 'playing' || state.screen === 'title' || state.screen === 'gameover') && state.creditsOpen;
      this.setClass(this.elCreditsOverlay, 'credHid', 'hidden', !showCredits);
      this.setStyle(this.elCreditsOverlay, 'credDisp', 'display', showCredits ? 'flex' : 'none');
      this.setStyle(this.elCreditsOverlay, 'credPtr', 'pointerEvents', showCredits ? 'auto' : 'none');
    }

    const showGameOver = state.screen === 'gameover';
    this.setClass(this.elGameOverOverlay, 'goHid', 'hidden', !showGameOver);
    this.setStyle(this.elGameOverOverlay, 'goDisp', 'display', showGameOver ? 'flex' : 'none');
    this.setStyle(this.elGameOverOverlay, 'goPtr', 'pointerEvents', showGameOver ? 'auto' : 'none');

    if (showGameOver && !this.wasGameOver) {
      this.elGameOverOverlay.classList.remove('curtains-closed');
      void this.elGameOverOverlay.offsetWidth;
      this.elGameOverOverlay.classList.add('curtains-closed');
    } else if (!showGameOver && this.wasGameOver) {
      this.elGameOverOverlay.classList.remove('curtains-closed');
    }
    this.wasGameOver = showGameOver;

    if (showGameOver) {
      this.setText(this.elFinalScore, 'finalScore', fmtScore(state.score));
      this.setText(this.elFinalBest, 'finalBest', `HIGH SCORE: ${fmtScore(state.highScore)}`);
    }
  }

  private drawTvStatic(reduceFlashing: boolean): void {
    if (!this.tvCtx) return;
    if (reduceFlashing && this.tvStaticDrawnOnce) return;
    const now = performance.now();
    // Strictly <= 3 Hz (~2.7 Hz max = 370ms interval) so TV static never flashes rapidly
    if (!reduceFlashing && now - this.lastStaticFrame < 370) return;
    this.lastStaticFrame = now;
    this.tvStaticDrawnOnce = true;
    const w = this.elTvCanvas.width;
    const h = this.elTvCanvas.height;
    if (!this.tvImageData || this.tvImageData.width !== w || this.tvImageData.height !== h) {
      this.tvImageData = this.tvCtx.createImageData(w, h);
    }
    const data = this.tvImageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = reduceFlashing
        ? 110 + ((i >> 2) % 3) * 14
        : Math.random() > 0.5 ? 176 : 74;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = Math.min(255, v + 10);
      data[i + 3] = 255;
    }
    this.tvCtx.putImageData(this.tvImageData, 0, 0);
  }
}
