import { PinballGame } from './PinballGame';
import { GameHandle } from './types';

function boot(): void {
  const canvas = document.getElementById('pinball-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Missing #pinball-canvas element');
  }

  const game = new PinballGame(canvas);

  // Trigger canvas marquee/HUD refresh once custom fonts finish loading (non-blocking)
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready
      .then(() => {
        game.table3d.refreshTypography();
      })
      .catch(() => {});
  }

  const handle: GameHandle = {
    get state() {
      const primaryBall = game.physicsEngine.balls[0];
      const commTargets = game.physicsEngine.targets.filter((t) => t.category === 'comm');
      const cloakLanes = game.physicsEngine.rollovers;
      const city = game.getCurrentCity();
      return {
        screen: game.screenState,
        score: game.score,
        lives: Math.max(0, game.maxBalls - game.ballNumber + 1),
        ballNumber: game.ballNumber,
        ballsInPlay: game.physicsEngine.balls.length,
        cityIndex: game.cityIndex,
        cityName: city.name,
        challengeType: city.challengeType,
        challengeName: city.challengeName,
        challengeProgress: game.challengeProgress,
        challengeGoal: city.challengeGoal,
        challengeTimer: Number(game.challengeTimer.toFixed(1)),
        completedCitiesCount: game.completedCities.size,
        multiplier: game.multiplier,
        flowCombo: game.flowCombo,
        inFlowState: game.isInFlowState(),
        suppliesCarried: game.suppliesCarried,
        wardensBounty: game.wardensBounty,
        vaultLocks: game.vaultLocks,
        crewRecruited: [...game.crewRecruited],
        activeStems: game.audio.getActiveStems(),
        kickbackLit: game.physicsEngine.kickbackLit,
        ballSaveTimer: Number(game.ballSaveTimer.toFixed(1)),
        tagShotLit: game.tagShotLit,
        wizardModeActive: game.wizardModeActive,
        crimsonSwarmActive: game.crimsonSwarmActive,
        swarmJackpotMultiplier: game.swarmJackpotMultiplier,
        activeHold: game.getActiveHoldState(),
        cityTransitionPause: Number(game.cityTransitionPauseTimer.toFixed(2)),
        muralsVisible: game.muralsVisible,
        muralsUnlocked: game.muralsUnlocked,
        collabMuralStage: game.collabMuralStage,
        collabMuralGoal: game.collabMuralGoal,
        collabMuralsCompleted: game.collabMuralsCompleted,
        cityGateCharge: game.cityGateCharge,
        cityGateGoal: game.cityGateGoal,
        cityGateOpen: game.cityGateOpen,
        cityGatesOpenedCount: game.cityGatesOpenedCount,
        shieldCharge: game.shieldCharge,
        shieldActiveTimer: Number(game.physicsEngine.shieldActiveTimer.toFixed(2)),
        commLitCount: commTargets.filter((t) => t.lit).length,
        commTotal: commTargets.length,
        cloakLitCount: cloakLanes.filter((r) => r.lit).length,
        cloakTotal: cloakLanes.length,
        portalCharge: game.portalCharge,
        portalOpen: game.isPortalOpen(),
        linkedCityName: game.getNextCity().name,
        multiballActive: game.multiballActive,
        jackpotsScored: game.jackpotsScored,
        tiltWarnings: game.tiltWarnings,
        tilted: game.physicsEngine.tilted,
        skillshotArmed: game.physicsEngine.skillshotArmedTimer > 0,
        skillshotCount: game.skillshotCount,
        plungerPower: Number(game.physicsEngine.plungerCharge.toFixed(2)),
        skillshotSweetSpot: game.physicsEngine.isPlungerInSweetSpot(),
        openSourceBlueprintsShared: game.completedCities.size,
        handoffToastActive: game.isHandoffToastActive(),
        handoffToastText: game.getHandoffToastText(),
        cameraMode: game.table3d.cameraMode,
        redAlertActive: game.isRedAlertActive(),
        redAlertTimer: Number((game.activeRedAlert?.remaining ?? 0).toFixed(1)),
        redAlertTarget: game.activeRedAlert?.targetLabel ?? null,
        redAlertTitle: game.activeRedAlert?.title ?? null,
        redAlertClears: game.redAlertClears,
        ambulanceLightsOn: game.isRedAlertActive(),
        cityVariationKind: city.variation.kind,
        cityVariationLabel: game.getCityVariationStatusText(),
        cityTemp: Math.round(game.cityTemp),
        bumperPowerLevel: game.bumperPowerLevel,
        wallTrapdoorOpen: Boolean(city.variation.trapdoor),
        wallTrapdoorLabel: city.variation.trapdoor?.label ?? null,
        storyLightingMode: game.getStoryLightingMode(),
        voEnabled: game.voiceover.isEnabled(),
        voLastSpeaker: game.voiceover.getActiveSpeakerLabel(),
        voPlayedThisBall: game.voiceover.getPlayedThisBall(),
        ralliedOrganizers: [...game.ralliedOrganizers],
        crowdsourceMeter: game.crowdsourceMeter,
        crowdsourceGoal: game.getCrowdsourceGoal(),
        signalRallyActive: game.isSignalRallyActive(),
        signalRallyTimer: Number((game.activeSignalRally?.remaining ?? 0).toFixed(1)),
        signalRallyProgress: game.activeSignalRally?.progress ?? 0,
        signalRallyGoal: game.activeSignalRally?.goal ?? 4,
        signalRallyMission: game.activeSignalRally?.missionName ?? null,
        signalRallyVictories: game.signalRallyVictories,
        subwayGetaways: game.subwayGetaways,
        ballInSubway: game.physicsEngine.balls.some((b) => b.inSubway !== null),
        goldSpraycanActive: game.goldSpraycanTimer > 0,
        goldSpraycanTimer: Number(game.goldSpraycanTimer.toFixed(1)),
        goldFlipperSparkCount: game.goldFlipperSparkCount,
        player: {
          x: primaryBall ? Math.round(primaryBall.x) : 0,
          y: primaryBall ? Math.round(primaryBall.y) : 0,
        },
      };
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < steps; i++) {
        game.stepSimulation(1 / 60);
      }
      game.table3d.syncAndRender(1 / 60, game.physicsEngine, game.getRenderContext());
    },
    pause() {
      game.paused = true;
    },
    resume() {
      game.paused = false;
    },
    triggerSubwayGetaway(side?: 'left' | 'right') {
      return game.triggerSubwayGetaway(side);
    },
    triggerGoldSpraycan(duration = 16) {
      game.activateGoldSpraycanMode(duration);
    },
    triggerGoldFlipperSpark(side: 'left' | 'right' = 'left') {
      game.triggerGoldFlipperSpark(side);
    },
    triggerMultiball() {
      game.triggerMultiball();
    },
    triggerCrimsonSwarm() {
      game.triggerCrimsonSwarm();
    },
    triggerWizardMode() {
      game.triggerWizardMode();
    },
    triggerRedAlert(duration = 18, targetId) {
      game.triggerRedAlert(duration, 'warden_sweep', targetId);
    },
    hitRedAlertTarget() {
      return game.hitActiveRedAlertTarget();
    },
    hitRallyTarget(id?: string) {
      return game.hitRallyTargetById(id);
    },
    triggerSignalRally(duration = 30) {
      game.launchSignalRallyMode(duration);
    },
    hitCrewAssistShot(shotId) {
      return game.hitCrewAssistShot(shotId);
    },
    switchCity(idx?: number) {
      game.switchCity(idx);
    },
    setCameraView(mode) {
      game.setCameraView(mode);
    },
    resetCameraView() {
      game.resetCameraView();
    },
    toggleVoiceover() {
      game.toggleVoiceover();
    },
    activateShield() {
      game.activateSafeZoneShield();
    },
    completeCloakLanes() {
      game.completeCloakLanesForMission();
    },
    enterPortal() {
      game.enterCityPortal();
    },
    advanceCollabMural() {
      game.advanceCollaborativeMural('MURAL TARGET');
    },
    openCityGate() {
      game.openCityGateNow('CITY GATE');
    },
    passCityGate() {
      game.handleCityGateBreakthrough();
    },
    plungeSkillshot() {
      game.physicsEngine.releasePlunger(0.65);
    },
    recruitNextCrew() {
      game.recruitNextCrew();
    },
    completeCurrentChallenge() {
      game.completeCurrentChallenge();
    },
    toggleMurals() {
      game.toggleMurals();
    },
    forceGameOver() {
      game.forceGameOver();
    },
  };

  window.game = handle;
}

boot();
