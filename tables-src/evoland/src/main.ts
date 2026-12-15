import * as THREE from 'three';
import { PinballAudio } from './audio';
import { ParkAnnouncer, VoCueId } from './announcer';
import { PinballHaptics } from './haptics';
import { PinballPhysics } from './physics';
import { PinballScene } from './scene';
import { PinballUI } from './ui';
import { TABLE } from './tableConfig';
import { XRKit, type XRHapticPattern } from '../../xrkit/xrkit';
import { CameraViewMode, EasterEggId } from './types';
import {
  insertHighScore,
  isQualifyingHighScore,
  loadSaveData,
  persistSaveData,
  setTouchGamepadControls,
} from './platform';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const save = await loadSaveData();

  const audio = new PinballAudio({
    musicMuted: save.musicMuted,
    sfxMuted: save.sfxMuted,
    voMuted: save.voMuted,
  });
  const announcer = new ParkAnnouncer(save.voMuted, (ducked) => audio.setDucking(ducked));
  const haptics = new PinballHaptics();
  const unlockAllAudio = (): void => {
    audio.unlock();
    const voiceOut = audio.getVoiceOut();
    if (voiceOut) {
      announcer.attachAudioContext(voiceOut.ctx, voiceOut.gain);
    } else {
      announcer.unlock();
    }
    haptics.unlock();
  };
  let ui!: PinballUI;
  let pinballScene!: PinballScene;
  let guideOpen = false;
  let tycoonOpen = false;
  let highScoresOpen = false;
  let awaitingInitials = false;
  let lastSubmittedRank = -1;
  let hasPlayedIntroThisSession = false;

  const isAnyModalOpen = (): boolean => guideOpen || tycoonOpen || highScoresOpen;

  const getPredictedRank = (score: number): number => {
    let rank = 1;
    for (const entry of save.highScores) {
      if (score <= entry.score) rank++;
    }
    return Math.min(10, rank);
  };

  let saveDirty = false;
  let lastSavePersistMs = 0;
  let cachedHighScoresCopy = save.highScores.map((e) => ({ ...e }));

  const refreshHighScoresCache = (): void => {
    cachedHighScoresCopy = save.highScores.map((e) => ({ ...e }));
  };

  const flushSaveData = (force = false): void => {
    if (!force && !saveDirty) return;
    const now = performance.now();
    if (!force && now - lastSavePersistMs < 3000) return;
    saveDirty = false;
    lastSavePersistMs = now;
    void persistSaveData(save);
  };

  const physics = new PinballPhysics({
    onSfx: (name, vol) => audio.play(name, vol),
    onVo: (cueId) => announcer.trigger(cueId),
    onRideVo: (rideId) => announcer.triggerRideHit(rideId),
    onCallout: (text, sub, color) => ui?.showCallout(text, sub, color),
    onBurst: (x, y, z, color, count, style) => pinballScene?.spawnBurst(x, y, z, color, count, style),
    onFirework: () => pinballScene?.spawnFirework(),
    onShake: (amt) => pinballScene?.addShake(amt),
    onHaptic: (pattern, intensity) => {
      haptics.trigger(pattern, intensity);
      // in VR, the same events rumble the headset's controllers (they aren't in navigator.getGamepads)
      pinballScene?.xr?.haptic(pattern, intensity);
    },
    onFlipperHit: (_flipperId, x, z, intensity, activeSwing) =>
      pinballScene?.spawnFlipperImpact(x, z, intensity, activeSwing),
    onScoreChanged: () => {
      if (physics.score > save.highScore) {
        save.highScore = physics.score;
        saveDirty = true;
      }
    },
    onEasterEgg: (_id, title, subtext, foundCount, totalCount) => {
      ui?.showEasterEggToast(title, subtext, foundCount, totalCount);
    },
    onGameOver: () => {
      flushSaveData(true);
      setTouchGamepadControls(false);
      lastSubmittedRank = -1;
      if (isQualifyingHighScore(physics.score, save.highScores)) {
        awaitingInitials = true;
        ui?.promptInitials(getPredictedRank(physics.score));
      } else {
        awaitingInitials = false;
        ui?.hideInitialsPrompt();
      }
      updateGameHandleState();
    },
  });
  physics.highScore = Math.max(save.highScore, save.highScores[0]?.score ?? 0);

  pinballScene = new PinballScene(canvas, physics, () => {
    audio.play('shop_chime', 0.85, 0.02);
    audio.play('crowd_cheer', 0.45, 0.03);
  });

  const setGuideOpen = (open: boolean): void => {
    guideOpen = open;
    if (open) {
      tycoonOpen = false;
      highScoresOpen = false;
      ui.setTycoonOpen(false);
      ui.setHighScoresOpen(false);
    }
    ui.setGuideOpen(guideOpen);
    updateGameHandleState();
  };

  const setTycoonOpen = (open: boolean): void => {
    if (open && physics.screen !== 'playing') return;
    tycoonOpen = open;
    if (open) {
      guideOpen = false;
      highScoresOpen = false;
      ui.setGuideOpen(false);
      ui.setHighScoresOpen(false);
    }
    ui.setTycoonOpen(tycoonOpen);
    ui.update(physics.getSnapshot(), pinballScene.isIntroActive());
    updateGameHandleState();
  };

  const setHighScoresOpen = (open: boolean): void => {
    highScoresOpen = open;
    if (open) {
      guideOpen = false;
      tycoonOpen = false;
      ui.setGuideOpen(false);
      ui.setTycoonOpen(false);
      ui.renderHighScores(save.highScores, lastSubmittedRank);
    }
    ui.setHighScoresOpen(highScoresOpen);
    updateGameHandleState();
  };

  const submitHighScore = (initials: string): number => {
    const score = physics.score;
    const { board, rank } = insertHighScore(save.highScores, {
      initials,
      score,
      rides: physics.ridesCompleted.size,
    });
    save.highScores = board;
    refreshHighScoresCache();
    if (score > save.highScore) {
      save.highScore = score;
    }
    physics.highScore = Math.max(physics.highScore, save.highScore, board[0]?.score ?? 0);
    lastSubmittedRank = rank;
    awaitingInitials = false;
    saveDirty = false;
    lastSavePersistMs = performance.now();
    void persistSaveData(save);
    audio.play('tycoon_buy', 0.85);
    audio.play('crowd_cheer', 0.7);
    ui.renderHighScores(save.highScores, rank);
    ui.showInitialsSaved(board[Math.max(0, rank - 1)]?.initials ?? initials.toUpperCase(), rank);
    ui.update(physics.getSnapshot(), pinballScene.isIntroActive());
    updateGameHandleState();
    return rank;
  };

  const buyTycoonUpgrade = (id: import('./types').TycoonUpgradeId): boolean => {
    const ok = physics.buyTycoonUpgrade(id);
    if (ok && (id === 'vipMultiball' || id === 'fireworksFrenzy')) {
      tycoonOpen = false;
      ui.setTycoonOpen(false);
    }
    ui.update(physics.getSnapshot(), pinballScene.isIntroActive());
    updateGameHandleState();
    return ok;
  };

  const setCameraView = (mode: CameraViewMode): CameraViewMode => {
    const applied = pinballScene.setCameraMode(mode);
    ui.setCameraModeLabel(applied);
    updateGameHandleState();
    return applied;
  };

  const cycleCameraView = (): CameraViewMode => {
    const applied = pinballScene.cycleCameraMode();
    ui.setCameraModeLabel(applied);
    updateGameHandleState();
    return applied;
  };

  const skipIntro = (): void => {
    if (!pinballScene.isIntroActive()) return;
    pinballScene.skipIntro();
    ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
    ui.showCallout('READY TO LAUNCH!', 'HOLD SPACE TO PULL PLUNGER', '#5eead4');
    updateGameHandleState();
  };

  const startIntro = (): void => {
    setGuideOpen(false);
    setTycoonOpen(false);
    setHighScoresOpen(false);
    pinballScene.startIntro();
    ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
    updateGameHandleState();
  };

  const startGame = (skipIntroFlag = false): void => {
    unlockAllAudio();
    setGuideOpen(false);
    setTycoonOpen(false);
    setHighScoresOpen(false);
    awaitingInitials = false;
    lastSubmittedRank = -1;
    ui.hideInitialsPrompt();
    announcer.resetForNewGame();
    physics.startNewGame();
    setTouchGamepadControls(true);

    // Play the cinematic intro flyover on the first game start (unless skipped)
    if (!skipIntroFlag && !hasPlayedIntroThisSession) {
      hasPlayedIntroThisSession = true;
      pinballScene.startIntro();
    } else {
      pinballScene.skipIntro();
    }

    ui.update(physics.getSnapshot(), pinballScene.isIntroActive());
    ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
    updateGameHandleState();
  };

  const persistAudioPrefs = (): void => {
    save.musicMuted = audio.isMusicMuted();
    save.sfxMuted = audio.isSfxMuted();
    save.voMuted = audio.isVoMuted();
    save.muted = audio.isMuted();
    void persistSaveData(save);
    updateGameHandleState();
  };

  ui = new PinballUI(
    {
      onStart: () => startGame(false),
      onRestart: () => startGame(true),
      onToggleMusicMute: () => {
        unlockAllAudio();
        const muted = audio.toggleMusicMute();
        persistAudioPrefs();
        return muted;
      },
      onToggleSfxMute: () => {
        unlockAllAudio();
        const muted = audio.toggleSfxMute();
        persistAudioPrefs();
        return muted;
      },
      onToggleVoMute: () => {
        unlockAllAudio();
        const muted = audio.toggleVoMute();
        announcer.setMuted(muted);
        persistAudioPrefs();
        return muted;
      },
      onSelectCamera: (mode) => setCameraView(mode),
      onToggleGuide: () => setGuideOpen(!guideOpen),
      onCloseGuide: () => setGuideOpen(false),
      onToggleTycoon: () => setTycoonOpen(!tycoonOpen),
      onCloseTycoon: () => setTycoonOpen(false),
      onToggleHighScores: () => setHighScoresOpen(!highScoresOpen),
      onCloseHighScores: () => setHighScoresOpen(false),
      onSubmitInitials: (initials) => submitHighScore(initials),
      onSkipInitials: () => {
        awaitingInitials = false;
        updateGameHandleState();
      },
      onBuyTycoonUpgrade: (id) => buyTycoonUpgrade(id),
      onSkipIntro: () => skipIntro(),
      onReplayIntro: () => {
        if (physics.screen === 'title') {
          startGame(false);
        } else {
          startIntro();
        }
      },
      onPlungerDown: () => {
        unlockAllAudio();
        if (pinballScene.isIntroActive()) {
          skipIntro();
          return;
        }
        if (physics.screen === 'playing' && !isAnyModalOpen()) physics.beginPlungerHold();
      },
      onPlungerUp: () => {
        if (physics.plungerHeld) {
          physics.plungerHeld = false;
          physics.launchPlunger();
        }
      },
    },
    audio.getMuteState()
  );
  ui.setCameraModeLabel(pinballScene.getCameraMode());
  ui.renderHighScores(save.highScores);

  // Keyboard controls
  const leftKeys = new Set(['ShiftLeft', 'KeyZ', 'KeyA', 'ArrowLeft']);
  const rightKeys = new Set(['ShiftRight', 'Slash', 'KeyD', 'ArrowRight']);
  const isPlungerKey = (e: KeyboardEvent): boolean =>
    e.code === 'Space' || e.key === ' ' || e.code === 'ArrowDown' || e.code === 'Enter';

  let plungerEngagedInPlay = false;

  const onKeyDown = (e: KeyboardEvent): void => {
    unlockAllAudio();

    // When entering 3 initials on Game Over, route keyboard input straight to the arcade initials picker
    if (physics.screen === 'gameover' && awaitingInitials && !isAnyModalOpen()) {
      if (e.code === 'Escape') {
        e.preventDefault();
        awaitingInitials = false;
        ui.hideInitialsPrompt();
        updateGameHandleState();
        return;
      }
      if (ui.handleInitialsKey(e)) return;
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        return;
      }
    }

    // Global modals: Table Guide (H or Tab), Coaster Tycoon Shop (T), Hall of Fame (L), Escape close
    if (e.code === 'KeyH' || e.code === 'Tab') {
      e.preventDefault();
      setGuideOpen(!guideOpen);
      return;
    }
    if (e.code === 'KeyL') {
      e.preventDefault();
      setHighScoresOpen(!highScoresOpen);
      return;
    }
    if (e.code === 'KeyT' && physics.screen === 'playing') {
      e.preventDefault();
      setTycoonOpen(!tycoonOpen);
      return;
    }
    if (e.code === 'Escape') {
      if (highScoresOpen) {
        e.preventDefault();
        setHighScoresOpen(false);
        return;
      }
      if (tycoonOpen) {
        e.preventDefault();
        setTycoonOpen(false);
        return;
      }
      if (guideOpen) {
        e.preventDefault();
        setGuideOpen(false);
        return;
      }
      if (pinballScene.isIntroActive()) {
        e.preventDefault();
        skipIntro();
        return;
      }
    }

    if (isAnyModalOpen()) return;

    if (physics.screen === 'title' && (e.code === 'Space' || e.key === ' ' || e.code === 'Enter')) {
      e.preventDefault();
      plungerEngagedInPlay = false;
      startGame(false);
      return;
    }
    if (physics.screen === 'gameover' && (e.code === 'Space' || e.key === ' ' || e.code === 'Enter')) {
      e.preventDefault();
      plungerEngagedInPlay = false;
      startGame(true);
      return;
    }
    if (physics.screen !== 'playing') return;

    // Camera view switcher hotkey (C to cycle, 1-4 direct view pick)
    if (e.code === 'KeyC') {
      cycleCameraView();
      return;
    }
    if (e.code === 'Digit1') {
      setCameraView('full');
      return;
    }
    if (e.code === 'Digit2') {
      setCameraView('action');
      return;
    }
    if (e.code === 'Digit3') {
      setCameraView('arcade');
      return;
    }
    if (e.code === 'Digit4') {
      setCameraView('topdown');
      return;
    }

    // Pressing Space / Enter during intro flyover skips straight into play
    if (pinballScene.isIntroActive() && (e.code === 'Space' || e.key === ' ' || e.code === 'Enter')) {
      e.preventDefault();
      plungerEngagedInPlay = false;
      skipIntro();
      return;
    }

    if (leftKeys.has(e.code)) {
      e.preventDefault();
      if (!e.repeat) physics.setFlipperInput('left', true);
    }
    if (rightKeys.has(e.code)) {
      e.preventDefault();
      if (!e.repeat) physics.setFlipperInput('right', true);
    }
    if (isPlungerKey(e)) {
      e.preventDefault();
      if (!plungerEngagedInPlay) {
        plungerEngagedInPlay = true;
        physics.beginPlungerHold();
      } else {
        physics.plungerHeld = true;
      }
    }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      physics.nudge((Math.random() - 0.5) * 0.8, -1);
    }
  };

  const onKeyUp = (e: KeyboardEvent): void => {
    if (leftKeys.has(e.code)) physics.setFlipperInput('left', false);
    if (rightKeys.has(e.code)) physics.setFlipperInput('right', false);
    if (isPlungerKey(e)) {
      e.preventDefault();
      if (plungerEngagedInPlay) {
        plungerEngagedInPlay = false;
        physics.plungerHeld = false;
        if (physics.screen === 'playing' && !isAnyModalOpen() && !pinballScene.isIntroActive()) {
          physics.launchPlunger();
        }
      }
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Direct canvas pointer/touch flipper support (and tap-to-skip during intro flyover)
  canvas.addEventListener('pointerdown', (e) => {
    unlockAllAudio();
    if (isAnyModalOpen()) return;
    if (pinballScene.isIntroActive()) {
      skipIntro();
      return;
    }
    if (physics.screen !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (rx < 0.5) physics.setFlipperInput('left', true);
    else physics.setFlipperInput('right', true);
  });
  window.addEventListener('pointerup', () => {
    physics.setFlipperInput('left', false);
    physics.setFlipperInput('right', false);
  });

  // Hardware gamepad polling
  const pollGamepad = (): void => {
    if (physics.screen !== 'playing' || isAnyModalOpen() || pinballScene.isIntroActive() || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (!pad) continue;
      const lb = pad.buttons[4]?.pressed || pad.buttons[6]?.pressed || pad.axes[0] < -0.5;
      const rb = pad.buttons[5]?.pressed || pad.buttons[7]?.pressed || pad.axes[0] > 0.5;
      const launch = pad.buttons[0]?.pressed || pad.buttons[1]?.pressed;
      if (lb) physics.leftFlipperInput = true;
      if (rb) physics.rightFlipperInput = true;
      if (launch) physics.plungerHeld = true;
      break;
    }
  };

  // Resize & WebGL context loss handling
  const onResize = (): void => {
    pinballScene.resize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    paused = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    paused = false;
  });

  let paused = false;
  const timer = new THREE.Timer();
  const FIXED_DT = 1 / 60;
  const MAX_PHYSICS_STEPS_PER_FRAME = 2;
  let accumulator = 0;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      flushSaveData(true);
    } else {
      accumulator = 0;
    }
  });
  window.addEventListener('pagehide', () => flushSaveData(true));

  function updateGameHandleState(existingSnap?: ReturnType<PinballPhysics['getSnapshot']>): void {
    if (window.game) {
      const voDebug = announcer.getDebugState();
      const snap = existingSnap ?? physics.getSnapshot();
      window.game.state = {
        ...snap,
        cameraMode: pinballScene.getCameraMode(),
        introActive: pinballScene.isIntroActive(),
        guideOpen,
        tycoonOpen,
        highScoresOpen,
        awaitingInitials,
        highScores: cachedHighScoresCopy,
        lastVoKey: voDebug.lastVoKey,
        voPlayedCount: voDebug.voPlayedCount,
        musicMuted: audio.isMusicMuted(),
        sfxMuted: audio.isSfxMuted(),
        voMuted: audio.isVoMuted(),
      };
    }
  }

  // Expose deterministic window.game handle for playtesting & debugging
  window.game = {
    state: {
      ...physics.getSnapshot(),
      cameraMode: pinballScene.getCameraMode(),
      introActive: pinballScene.isIntroActive(),
      guideOpen,
      tycoonOpen,
      highScoresOpen,
      awaitingInitials,
      highScores: cachedHighScoresCopy,
      lastVoKey: null,
      voPlayedCount: 0,
      musicMuted: audio.isMusicMuted(),
      sfxMuted: audio.isSfxMuted(),
      voMuted: audio.isVoMuted(),
    },
    sim(seconds: number): void {
      const steps = Math.max(1, Math.round(seconds / FIXED_DT));
      for (let i = 0; i < steps; i++) {
        if (!isAnyModalOpen()) {
          physics.step(FIXED_DT);
        }
        pinballScene.sync(FIXED_DT);
        ui.tick(FIXED_DT);
        announcer.tick(FIXED_DT, physics.getSnapshot(), pinballScene.isIntroActive());
      }
      const snap = physics.getSnapshot();
      ui.update(snap, pinballScene.isIntroActive());
      ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
      updateGameHandleState(snap);
    },
    pause(): void {
      paused = true;
    },
    resume(): void {
      paused = false;
    },
    startGame,
    setCameraView,
    cycleCameraView,
    setGuideOpen,
    setTycoonOpen,
    setHighScoresOpen,
    submitHighScore,
    buyTycoonUpgrade,
    addTycoonCapital(amount: number): void {
      physics.addTycoonCapital(amount);
      const snap = physics.getSnapshot();
      ui.update(snap, pinballScene.isIntroActive());
      updateGameHandleState(snap);
    },
    startIntro,
    skipIntro,
    triggerMultiball(mode: 'fright_night' | 'graduate_day' | 'tycoon_rush'): void {
      if (physics.screen !== 'playing') startGame(true);
      pinballScene.skipIntro();
      physics.triggerMultiball(mode);
      const snap = physics.getSnapshot();
      ui.update(snap, false);
      ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
      updateGameHandleState(snap);
    },
    setParkStatus(status): void {
      if (physics.screen !== 'playing') startGame(true);
      pinballScene.skipIntro();
      physics.setParkStatus(status, true);
      const snap = physics.getSnapshot();
      ui.update(snap, false);
      ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
      updateGameHandleState(snap);
    },
    triggerParkRide(rideId): void {
      if (physics.screen !== 'playing') startGame(true);
      pinballScene.skipIntro();
      physics.triggerParkRide(rideId);
      const snap = physics.getSnapshot();
      ui.update(snap, false);
      ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
      updateGameHandleState(snap);
    },
    triggerTrainTunnel(tunnelId = 'summitExpress'): void {
      if (physics.screen !== 'playing') startGame(true);
      pinballScene.skipIntro();
      physics.triggerTrainTunnel(tunnelId);
      const snap = physics.getSnapshot();
      ui.update(snap, false);
      ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
      updateGameHandleState(snap);
    },
    launchBall(power = 0.85): void {
      if (physics.screen !== 'playing') startGame(true);
      pinballScene.skipIntro();
      physics.launchPlunger(power);
      const snap = physics.getSnapshot();
      ui.update(snap, false);
      ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
      updateGameHandleState(snap);
    },
    triggerCarRide(): void {
      if (physics.screen !== 'playing') startGame(true);
      pinballScene.skipIntro();
      physics.triggerCarRide();
      const snap = physics.getSnapshot();
      ui.update(snap, false);
      ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
      updateGameHandleState(snap);
    },
    triggerDropTower(): void {
      if (physics.screen !== 'playing') startGame(true);
      pinballScene.skipIntro();
      physics.triggerDropTower();
      const snap = physics.getSnapshot();
      ui.update(snap, false);
      ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
      updateGameHandleState(snap);
    },
    hitEvoLetter(letter: 'E' | 'V' | 'O'): void {
      if (physics.screen !== 'playing') startGame(true);
      pinballScene.skipIntro();
      physics.hitEvoLetter(letter);
      const snap = physics.getSnapshot();
      ui.update(snap, false);
      ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
      updateGameHandleState(snap);
    },
    triggerEasterEgg(id: EasterEggId): boolean {
      if (physics.screen !== 'playing') startGame(true);
      pinballScene.skipIntro();
      const ok = physics.triggerEasterEgg(id);
      const snap = physics.getSnapshot();
      ui.update(snap, false);
      ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
      updateGameHandleState(snap);
      return ok;
    },
    triggerVo(cueId: string): void {
      unlockAllAudio();
      announcer.trigger(cueId as VoCueId);
      updateGameHandleState();
    },
  };

  ui.update(physics.getSnapshot(), false);
  let wasIntroActive = false;

  const animate = (now: number): void => {
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);

    if (!paused) {
      pollGamepad();
      if (!isAnyModalOpen()) {
        accumulator = Math.min(accumulator + dt, FIXED_DT * MAX_PHYSICS_STEPS_PER_FRAME);
        let steps = 0;
        while (accumulator >= FIXED_DT && steps < MAX_PHYSICS_STEPS_PER_FRAME) {
          physics.step(FIXED_DT);
          accumulator -= FIXED_DT;
          steps++;
        }
      }
      pinballScene.sync(dt);
      const onCoasterRamp = physics.balls.some((b) => b.active && b.onRampId !== null);
      const isBoarding = physics.getBoardingRideName() !== null;
      audio.setMusicState(
        physics.mode,
        onCoasterRamp,
        physics.comboCount,
        physics.parkStatus,
        isBoarding
      );
      ui.tick(dt);
      const introActive = pinballScene.isIntroActive();
      const snap = physics.getSnapshot();
      announcer.tick(dt, snap, introActive);
      ui.update(snap, introActive);
      if (introActive || wasIntroActive) {
        ui.updateIntro(pinballScene.getIntroOverlayState(), isAnyModalOpen());
        wasIntroActive = introActive;
      }
      updateGameHandleState(snap);
      if (saveDirty) {
        flushSaveData(false);
      }
    }

    pinballScene.render();
  };

  // VR: the shared XR kit with Evoland's playfield, park, controls and score panel
  {
    const slope = TABLE.slopeAngle;
    const frontZ = TABLE.halfL;
    const frontCenter = new THREE.Vector3(0, -frontZ * Math.sin(slope), frontZ * Math.cos(slope));
    const xr = new XRKit({
      renderer: pinballScene.renderer,
      scene: pinballScene.scene,
      playfield: { frontCenter, width: TABLE.width, length: TABLE.length },
      room: { floorDepth: frontCenter.y - -4.2, table: pinballScene.tableGroup },
      stances: [
        { name: 'Cabinet', playfieldWidthM: 0.56, frontHeightM: 0.9, standM: 0.24 },
        // sized and placed so the whole table sits inside the Meta VR Glasses' recommended 58° x 54° view
        { name: 'Tabletop', playfieldWidthM: 1.2, frontHeightM: 0.8, standM: 0.9 },
        { name: 'Overlook', playfieldWidthM: 2.4, frontHeightM: 0.5, standM: 0.2 },
      ],
      flipper: (side, down) => {
        unlockAllAudio();
        physics.setFlipperInput(side, down);
      },
      plunger: (down) => {
        if (pinballScene.isIntroActive()) {
          if (down) skipIntro();
          return;
        }
        if (physics.screen !== 'playing') return;
        if (down) {
          if (!physics.plungerHeld) physics.beginPlungerHold();
        } else if (physics.plungerHeld) {
          physics.plungerHeld = false;
          physics.launchPlunger();
        }
      },
      // hand plunger: the knob's pull sets the launch power
      plungerPull: (pull) => {
        if (physics.screen !== 'playing' || physics.plungerHeld) return;
        physics.plungerCharge = pull ?? 0;
      },
      plungerFire: (power) => {
        if (pinballScene.isIntroActive()) {
          skipIntro();
          return;
        }
        if (physics.screen !== 'playing') return;
        physics.plungerHeld = false;
        physics.launchPlunger(power);
      },
      nudge: () => physics.nudge((Math.random() - 0.5) * 0.8, -1),
      start: () => {
        if (physics.screen !== 'playing') startGame(true);
      },
      hud: () => {
        const s = physics.getSnapshot();
        const playing = s.screen === 'playing';
        const evo = (['E', 'V', 'O'] as const).map((k) => (s.evoLetters[k] ? k : '·')).join(' ');
        return {
          title: 'EVOLAND',
          score: s.score.toLocaleString('en-US'),
          accent: '#fde68a',
          playing,
          lines: playing
            ? [
                { text: `BALLS ${s.lives}   ${s.multiplier}X   COMBO ${s.comboCount}`, color: '#fde68a' },
                { text: `E V O  ${evo}   RIDES ${s.ridesCompleted.length}/${s.totalRides}`, color: '#5eead4' },
                { text: `LOCKS ${s.lockedBalls}/${s.locksRequired}   CAPITAL ${s.tycoonCapital.toLocaleString('en-US')}`, color: '#fb923c' },
                { text: s.boardingRideName ? `BOARDING ${s.boardingRideName.toUpperCase()}` : s.lockObjectiveText.toUpperCase(), color: '#f9a8d4' },
              ]
            : [
                { text: s.screen === 'gameover' ? 'GAME OVER' : 'ART & DESIGN BY EVO', color: '#fde68a' },
                { text: 'START: PANEL, A BUTTON OR PULL THE KNOB', color: '#e0f2fe' },
                { text: 'B / Y: SWITCH VIEW', color: '#e0f2fe' },
              ],
          message: s.lastCallout,
        };
      },
      onActiveChange: (active) => document.body.classList.toggle('in-xr', active),
      fonts: { display: 'Audiowide, system-ui, sans-serif', body: 'ChakraPetch, system-ui, sans-serif' },
    });
    pinballScene.xr = xr;
    // controller rumble for the events Evoland's own haptics don't cover
    xr.tap(audio, {
      play: (name: string) =>
        (
          ({
            plunger: ['launch', 1, 'right'],
            ball_lock: 'lock',
            spinner: 'spinner',
            coaster_roar: ['ramp', 1.1],
            coaster_lift: ['rollover', 1],
            drop_tower: ['ramp', 1],
            thunder: ['tilt_warning', 0.6],
            firework: ['rollover', 0.8],
          }) as Record<string, XRHapticPattern | [XRHapticPattern, number, ('left' | 'right' | 'both')?]>
        )[name] ?? null,
    });
  }

  // setAnimationLoop runs on the page's frames and, in a headset, on the headset's frames
  pinballScene.renderer.setAnimationLoop(animate);
}

void bootstrap();
