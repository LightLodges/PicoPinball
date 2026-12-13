import { GameStateSnapshot, ParkRideId } from './types';

export type VoCueId =
  // Core pinball state & lock clues
  | 'lets_ride'
  | 'lock_lit'
  | 'locked'
  | 'multiball_ready'
  | 'extra_ball'
  | 'jackpot'
  | 'super_jackpot'
  | 'ball_saved'
  // Park events & modes
  | 'welcome'
  | 'skill_shot'
  | 'evo_lit'
  | 'open_late'
  | 'thunderstorm'
  | 'coaster_tycoon'
  | 'fright_night'
  | 'graduate_day'
  | 'vip_rush'
  | 'park_champion'
  | 'train_tunnel'
  // Ride-hit callouts (all 18 rides)
  | 'hit_wing'
  | 'hit_water'
  | 'hit_suspended'
  | 'hit_hyper'
  | 'hit_carousel'
  | 'hit_whirlwind'
  | 'hit_manor'
  | 'hit_funhouse'
  | 'hit_car'
  | 'hit_droptower'
  | 'hit_ferris'
  | 'hit_logflume'
  | 'hit_bumpercars'
  | 'hit_monorail'
  | 'hit_swingship'
  | 'hit_scrambler'
  | 'hit_safari'
  | 'hit_aurora'
  // Guidance hints (all 18 rides + few left)
  | 'wing'
  | 'water'
  | 'suspended'
  | 'hyper'
  | 'carousel'
  | 'whirlwind'
  | 'manor'
  | 'funhouse'
  | 'carRide'
  | 'dropTower'
  | 'ferrisWheel'
  | 'logFlume'
  | 'bumperCars'
  | 'monorail'
  | 'swingShip'
  | 'cometScrambler'
  | 'safariCruise'
  | 'auroraTower'
  | 'few_left';

type VoPriority = 0 | 1 | 2 | 3;

interface AnnouncerClip {
  key: VoCueId;
  rideId?: ParkRideId;
  url: string;
  caption: string;
  priority: VoPriority;
  gain?: number;
}

const CORE_VO_CLIPS: AnnouncerClip[] = [
  // Priority 3: Critical Pinball Clues & Multiball Modes
  { key: 'lock_lit', url: 'assets/audio/vo_lock_lit.mp3', caption: 'Lock is lit! Shoot the funhouse!', priority: 3, gain: 1.15 },
  { key: 'locked', url: 'assets/audio/vo_locked.mp3', caption: 'Locked! Ball locked!', priority: 3, gain: 1.18 },
  { key: 'multiball_ready', url: 'assets/audio/vo_multiball_ready.mp3', caption: 'Multiball ready! Here we go!', priority: 3, gain: 1.15 },
  { key: 'extra_ball', url: 'assets/audio/vo_extra_ball.mp3', caption: 'Extra ball!', priority: 3, gain: 1.18 },
  { key: 'jackpot', url: 'assets/audio/vo_jackpot.mp3', caption: 'Jackpot!', priority: 3, gain: 1.15 },
  { key: 'super_jackpot', url: 'assets/audio/vo_super_jackpot.mp3', caption: 'Super jackpot!', priority: 3, gain: 1.18 },
  { key: 'fright_night', url: 'assets/audio/vo_fright_night.mp3', caption: 'Fright Night multiball!', priority: 3, gain: 1.15 },
  { key: 'graduate_day', url: 'assets/audio/vo_graduate_day.mp3', caption: 'Graduate Day multiball!', priority: 3, gain: 1.15 },
  { key: 'vip_rush', url: 'assets/audio/vo_vip_rush.mp3', caption: 'VIP Coaster Rush! Four-ball multiball!', priority: 3, gain: 1.15 },
  { key: 'park_champion', url: 'assets/audio/vo_park_champion.mp3', caption: 'Grand Park Champion! You rode every ride in Evoland!', priority: 3, gain: 1.15 },

  // Priority 2: Launch, Park Events & Special Actions
  { key: 'lets_ride', url: 'assets/audio/vo_lets_ride.mp3', caption: "Let's ride!", priority: 2, gain: 1.12 },
  { key: 'welcome', url: 'assets/audio/vo_welcome.mp3', caption: "Welcome to Evoland! Step right up and let's ride!", priority: 2, gain: 1.08 },
  { key: 'skill_shot', url: 'assets/audio/vo_skill_shot.mp3', caption: 'Skill shot! Nice plunge!', priority: 2, gain: 1.14 },
  { key: 'evo_lit', url: 'assets/audio/vo_evo_lit.mp3', caption: 'E-V-O lit! Multiplier up!', priority: 2, gain: 1.14 },
  { key: 'open_late', url: 'assets/audio/vo_open_late.mp3', caption: 'Open late! All rides double points!', priority: 2, gain: 1.12 },
  { key: 'thunderstorm', url: 'assets/audio/vo_thunderstorm.mp3', caption: 'Thunderstorm rolling in! Head for indoor rides!', priority: 2, gain: 1.12 },
  { key: 'coaster_tycoon', url: 'assets/audio/vo_coaster_tycoon.mp3', caption: 'Coaster Tycoon! Park upgraded!', priority: 2, gain: 1.12 },
  { key: 'ball_saved', url: 'assets/audio/vo_ball_saved.mp3', caption: 'Ball saved! Keep riding!', priority: 2, gain: 1.08 },
  { key: 'train_tunnel', url: 'assets/audio/vo_train_tunnel.mp3', caption: 'All aboard the Express Tunnel!', priority: 2, gain: 1.08 },

  // Priority 1: Short Punchy Ride-Hit Callouts (all 18 rides)
  { key: 'hit_wing', rideId: 'wing', url: 'assets/audio/vo_hit_wing.mp3', caption: 'Sky-Wing Coaster!', priority: 1, gain: 1.05 },
  { key: 'hit_water', rideId: 'water', url: 'assets/audio/vo_hit_water.mp3', caption: 'Leviathan Rapids! Splashdown!', priority: 1, gain: 1.05 },
  { key: 'hit_suspended', rideId: 'suspended', url: 'assets/audio/vo_hit_suspended.mp3', caption: 'Cloudburst Flyer!', priority: 1, gain: 1.05 },
  { key: 'hit_hyper', rideId: 'hyper', url: 'assets/audio/vo_hit_hyper.mp3', caption: 'Hyper-Horizon Loop!', priority: 1, gain: 1.05 },
  { key: 'hit_carousel', rideId: 'carousel', url: 'assets/audio/vo_hit_carousel.mp3', caption: 'Grand Carousel!', priority: 1, gain: 1.05 },
  { key: 'hit_whirlwind', rideId: 'whirlwind', url: 'assets/audio/vo_hit_whirlwind.mp3', caption: 'Whirlwind Star!', priority: 1, gain: 1.05 },
  { key: 'hit_manor', rideId: 'manor', url: 'assets/audio/vo_hit_manor.mp3', caption: 'Phantom Crest Manor!', priority: 1, gain: 1.08 },
  { key: 'hit_funhouse', rideId: 'funhouse', url: 'assets/audio/vo_hit_funhouse.mp3', caption: 'Mirage Funhouse!', priority: 1, gain: 1.05 },
  { key: 'hit_car', rideId: 'carRide', url: 'assets/audio/vo_hit_car.mp3', caption: 'Grand Boulevard Car Ride!', priority: 1, gain: 1.05 },
  { key: 'hit_droptower', rideId: 'dropTower', url: 'assets/audio/vo_hit_droptower.mp3', caption: 'Sky-Plunge Drop Tower!', priority: 1, gain: 1.08 },
  { key: 'hit_ferris', rideId: 'ferrisWheel', url: 'assets/audio/vo_hit_ferris.mp3', caption: 'Starlight Ferris Wheel!', priority: 1, gain: 1.05 },
  { key: 'hit_logflume', rideId: 'logFlume', url: 'assets/audio/vo_hit_logflume.mp3', caption: "Neptune's Log Flume!", priority: 1, gain: 1.05 },
  { key: 'hit_bumpercars', rideId: 'bumperCars', url: 'assets/audio/vo_hit_bumpercars.mp3', caption: 'Bumper Cars!', priority: 1, gain: 1.05 },
  { key: 'hit_monorail', rideId: 'monorail', url: 'assets/audio/vo_hit_monorail.mp3', caption: 'Treetop Monorail!', priority: 1, gain: 1.05 },
  { key: 'hit_swingship', rideId: 'swingShip', url: 'assets/audio/vo_hit_swingship.mp3', caption: 'Lagoon Swing Ship!', priority: 1, gain: 1.05 },
  { key: 'hit_scrambler', rideId: 'cometScrambler', url: 'assets/audio/vo_hit_scrambler.mp3', caption: 'Comet Scrambler!', priority: 1, gain: 1.05 },
  { key: 'hit_safari', rideId: 'safariCruise', url: 'assets/audio/vo_hit_safari.mp3', caption: 'Safari Boat Cruise!', priority: 1, gain: 1.05 },
  { key: 'hit_aurora', rideId: 'auroraTower', url: 'assets/audio/vo_hit_aurora.mp3', caption: 'Aurora Fireworks Tower!', priority: 1, gain: 1.08 },
];

const RIDE_HINT_CLIPS: AnnouncerClip[] = [
  { key: 'wing', rideId: 'wing', url: 'assets/audio/vo_wing.mp3', caption: 'Shoot the left ramp for Sky-Wing Coaster!', priority: 0, gain: 0.96 },
  { key: 'water', rideId: 'water', url: 'assets/audio/vo_water.mp3', caption: 'Make a splash up the right ramp on Leviathan Rapids!', priority: 0, gain: 0.96 },
  { key: 'suspended', rideId: 'suspended', url: 'assets/audio/vo_suspended.mp3', caption: 'Take flight on Cloudburst Flyer, center-left ramp!', priority: 0, gain: 0.96 },
  { key: 'hyper', rideId: 'hyper', url: 'assets/audio/vo_hyper.mp3', caption: 'Blast up the center-right Hyper-Horizon Loop!', priority: 0, gain: 0.96 },
  { key: 'carousel', rideId: 'carousel', url: 'assets/audio/vo_carousel.mp3', caption: 'Give the Grand Carousel a spin, upper left!', priority: 0, gain: 0.96 },
  { key: 'whirlwind', rideId: 'whirlwind', url: 'assets/audio/vo_whirlwind.mp3', caption: 'Rip the Whirlwind Star spinner on the upper right!', priority: 0, gain: 0.96 },
  { key: 'manor', rideId: 'manor', url: 'assets/audio/vo_manor.mp3', caption: 'Phantom Crest Manor, upper left! Dodge the bat!', priority: 0, gain: 0.96 },
  { key: 'funhouse', rideId: 'funhouse', url: 'assets/audio/vo_funhouse.mp3', caption: 'Mirage Funhouse dead center! Lock balls for Multiball!', priority: 0, gain: 0.96 },
  { key: 'carRide', rideId: 'carRide', url: 'assets/audio/vo_car.mp3', caption: 'Cruise the Grand Boulevard Car Ride, upper right!', priority: 0, gain: 0.96 },
  { key: 'dropTower', rideId: 'dropTower', url: 'assets/audio/vo_droptower.mp3', caption: 'Brave the Sky-Plunge Drop Tower, upper left!', priority: 0, gain: 0.96 },
  { key: 'ferrisWheel', rideId: 'ferrisWheel', url: 'assets/audio/vo_ferris.mp3', caption: 'Catch the Starlight Ferris Wheel, far upper left!', priority: 0, gain: 0.96 },
  { key: 'logFlume', rideId: 'logFlume', url: 'assets/audio/vo_logflume.mp3', caption: "Drop into Neptune's Log Flume, far upper right!", priority: 0, gain: 0.96 },
  { key: 'bumperCars', rideId: 'bumperCars', url: 'assets/audio/vo_bumpercars.mp3', caption: 'Bump and spin at Astro-Spinner Bumper Cars, lower center!', priority: 0, gain: 0.96 },
  { key: 'monorail', rideId: 'monorail', url: 'assets/audio/vo_monorail.mp3', caption: 'No line at the Monorail on the right, go for a ride!', priority: 0, gain: 0.96 },
  { key: 'swingShip', rideId: 'swingShip', url: 'assets/audio/vo_swingship.mp3', caption: 'Lagoon Swing Ship on the left looks lit at night!', priority: 0, gain: 0.96 },
  { key: 'cometScrambler', rideId: 'cometScrambler', url: 'assets/audio/vo_scrambler.mp3', caption: 'Spin wild on the Comet Scrambler, mid-right!', priority: 0, gain: 0.96 },
  { key: 'safariCruise', rideId: 'safariCruise', url: 'assets/audio/vo_safari.mp3', caption: 'Set sail on the Safari Boat Cruise, upper right!', priority: 0, gain: 0.96 },
  { key: 'auroraTower', rideId: 'auroraTower', url: 'assets/audio/vo_aurora.mp3', caption: 'Aurora Tower up top plus fireworks equals joy!', priority: 0, gain: 0.96 },
];

const FEW_LEFT_CLIP: AnnouncerClip = {
  key: 'few_left',
  url: 'assets/audio/vo_few_left.mp3',
  caption: 'Almost Grand Park Champion! Just a few rides left!',
  priority: 1,
  gain: 1.0,
};

const ALL_CLIPS = new Map<VoCueId, AnnouncerClip>();
for (const clip of [...CORE_VO_CLIPS, ...RIDE_HINT_CLIPS, FEW_LEFT_CLIP]) {
  ALL_CLIPS.set(clip.key, clip);
}

const RIDE_TO_HIT_CUE: Record<ParkRideId, VoCueId> = {
  wing: 'hit_wing',
  water: 'hit_water',
  suspended: 'hit_suspended',
  hyper: 'hit_hyper',
  carousel: 'hit_carousel',
  whirlwind: 'hit_whirlwind',
  manor: 'hit_manor',
  funhouse: 'hit_funhouse',
  carRide: 'hit_car',
  dropTower: 'hit_droptower',
  ferrisWheel: 'hit_ferris',
  logFlume: 'hit_logflume',
  bumperCars: 'hit_bumpercars',
  monorail: 'hit_monorail',
  swingShip: 'hit_swingship',
  cometScrambler: 'hit_scrambler',
  safariCruise: 'hit_safari',
  auroraTower: 'hit_aurora',
};

// High-priority clues decoded immediately on first user gesture so they play with zero latency
const EAGER_PRELOAD_KEYS: VoCueId[] = [
  'welcome',
  'lets_ride',
  'lock_lit',
  'locked',
  'multiball_ready',
  'extra_ball',
  'jackpot',
  'super_jackpot',
  'skill_shot',
  'evo_lit',
  'open_late',
  'thunderstorm',
  'coaster_tycoon',
  'fright_night',
  'graduate_day',
  'vip_rush',
  'ball_saved',
  'train_tunnel',
  'park_champion',
];

/**
 * 1950s Theme Park Pinball PA Announcer powered by WebAudio AudioBuffer playback.
 * Uses the unlocked AudioContext from PinballAudio so VOs play reliably on Chrome/macOS
 * and iOS Safari with zero autoplay rejections, zero SpeechSynthesis stalls, crisp BGM ducking,
 * priority interruption, and single-slot critical queueing.
 */
export class ParkAnnouncer {
  private ctx: AudioContext | null = null;
  private voGain: GainNode | null = null;
  private buffers = new Map<VoCueId, AudioBuffer>();
  private loadingPromises = new Map<VoCueId, Promise<AudioBuffer | null>>();
  private preloadedAll = false;

  private unlocked = false;
  private muted = false;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeFallbackAudio: HTMLAudioElement | null = null;
  private activeClip: AnnouncerClip | null = null;
  private activeSafetyTimer: number | null = null;
  private isPlaying = false;
  private playToken = 0;

  // Single-slot queue for critical Priority 3 clues (e.g. "LOCKED!" -> "Graduate Day Multiball!")
  private pendingCritical: AnnouncerClip | null = null;

  // Cooldowns & hint pacing
  private hintCooldown = 0;
  private lastRideHitTime = -10;
  private lastCueTimes = new Map<VoCueId, number>();
  private pendingLaunchHintTimer = -1;
  private drySpellTimer = 0;
  private lastRideCount = 0;
  private fewLeftAnnounced = false;
  private recentHintKeys: string[] = [];
  private wasInPlunger = true;

  // Debug / telemetry state
  private lastVoKey: VoCueId | null = null;
  private voPlayedCount = 0;
  private voHistory: VoCueId[] = [];

  constructor(
    initialMuted: boolean,
    private onDuckBgm?: (ducked: boolean) => void
  ) {
    this.muted = initialMuted;
  }

  public attachAudioContext(ctx: AudioContext, voGain: GainNode): void {
    const changed = this.ctx !== ctx;
    this.ctx = ctx;
    this.voGain = voGain;
    this.unlocked = true;
    if (changed && !this.preloadedAll) {
      this.preloadedAll = true;
      this.preloadClips();
    }
  }

  public unlock(): void {
    this.unlocked = true;
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public getDebugState(): { lastVoKey: VoCueId | null; voPlayedCount: number; voHistory: VoCueId[] } {
    return {
      lastVoKey: this.lastVoKey,
      voPlayedCount: this.voPlayedCount,
      voHistory: this.voHistory.slice(-12),
    };
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.pendingCritical = null;
      this.stopCurrent();
    }
  }

  public resetForNewGame(): void {
    this.pendingCritical = null;
    this.stopCurrent();
    this.hintCooldown = 0;
    this.lastRideHitTime = -10;
    this.lastCueTimes.clear();
    this.pendingLaunchHintTimer = -1;
    this.drySpellTimer = 0;
    this.lastRideCount = 0;
    this.fewLeftAnnounced = false;
    this.recentHintKeys = [];
    this.wasInPlunger = true;
  }

  public triggerRideHit(rideId: ParkRideId): void {
    const cueId = RIDE_TO_HIT_CUE[rideId];
    if (cueId) {
      this.trigger(cueId);
    }
  }

  public trigger(cueId: VoCueId): void {
    const clip = ALL_CLIPS.get(cueId);
    if (!clip) return;

    // Record telemetry even if muted so automated checks can verify triggers fired
    this.lastVoKey = cueId;
    this.voPlayedCount++;
    this.voHistory.push(cueId);
    if (this.voHistory.length > 32) this.voHistory.shift();

    if (this.muted || !this.unlocked) return;

    const now = performance.now() * 0.001;
    const prevCueTime = this.lastCueTimes.get(cueId) ?? -999;

    // Debounce identical cues slightly so multi-hit frames don't stutter
    const minSameCueGap = clip.priority === 3 ? 0.65 : clip.priority === 2 ? 1.4 : 2.8;
    if (now - prevCueTime < minSameCueGap) return;

    // Ride-hit callouts (Priority 1) use a gentle spacing so multiball stays crisp & readable
    if (clip.priority === 1) {
      if (this.isPlaying && this.activeClip && this.activeClip.priority >= 1) return;
      if (now - this.lastRideHitTime < 2.1) return;
      this.lastRideHitTime = now;
    }

    // Priority 2 events interrupt Priority 0/1, but yield to active Priority 3 critical clues
    if (clip.priority === 2 && this.isPlaying && this.activeClip) {
      if (this.activeClip.priority >= 3) return;
      // Don't let a generic launch/event cut off another Priority 2 clip mid-word unless it's high-urgency
      if (this.activeClip.priority === 2 && cueId !== 'skill_shot' && cueId !== 'evo_lit') {
        return;
      }
    }

    // Priority 3 critical clues: if another Priority 3 is currently speaking, queue it right after!
    if (clip.priority === 3 && this.isPlaying && this.activeClip && this.activeClip.priority === 3) {
      if (this.activeClip.key !== clip.key) {
        this.pendingCritical = clip;
        void this.loadBuffer(clip);
      }
      return;
    }

    // Interrupt lower-priority speech if needed
    if (this.isPlaying && this.activeClip && clip.priority > this.activeClip.priority) {
      this.stopCurrent();
    } else if (this.isPlaying) {
      return;
    }

    this.lastCueTimes.set(cueId, now);
    this.drySpellTimer = 0;
    this.playClip(clip);
  }

  public tick(dt: number, snap: GameStateSnapshot, introActive: boolean): void {
    if (snap.screen !== 'playing' || introActive) {
      this.wasInPlunger = snap.player.inPlunger;
      return;
    }

    if (this.hintCooldown > 0) {
      this.hintCooldown = Math.max(0, this.hintCooldown - dt);
    }

    // Track newly completed rides to reset the dry-spell timer & detect near-champion status
    const completedCount = snap.ridesCompleted.length;
    if (completedCount > this.lastRideCount) {
      this.lastRideCount = completedCount;
      this.drySpellTimer = 0;

      const remaining = snap.totalRides - completedCount;
      if (remaining > 0 && remaining <= 3 && !this.fewLeftAnnounced && !snap.multiballCountdownActive) {
        this.fewLeftAnnounced = true;
        if (!this.isPlaying) {
          this.trigger('few_left');
          this.hintCooldown = 16.0;
        }
      }
    }

    // Detect ball launch transition out of plunger lane -> schedule a helpful unvisited-ride hint ~7s later
    const nowInPlunger = snap.player.inPlunger;
    if (this.wasInPlunger && !nowInPlunger && !snap.multiballCountdownActive) {
      this.pendingLaunchHintTimer = 7.0;
      this.drySpellTimer = 0;
    }
    this.wasInPlunger = nowInPlunger;

    // Pause automatic guidance hints during multiball countdown or while ball is waiting in plunger
    if (snap.multiballCountdownActive || nowInPlunger) {
      return;
    }

    if (this.pendingLaunchHintTimer >= 0) {
      this.pendingLaunchHintTimer -= dt;
      if (this.pendingLaunchHintTimer <= 0) {
        this.pendingLaunchHintTimer = -1;
        this.tryEncourageUnvisited(snap);
      }
      return;
    }

    // Gentle dry-spell timer: guide player toward an unvisited ride after ~16s of calm play
    this.drySpellTimer += dt;
    if (this.drySpellTimer >= 16.0 && this.hintCooldown <= 0 && !this.isPlaying) {
      this.drySpellTimer = 0;
      this.tryEncourageUnvisited(snap);
    }
  }

  private tryEncourageUnvisited(snap: GameStateSnapshot): void {
    if (this.muted || !this.unlocked || this.isPlaying || this.hintCooldown > 0) return;

    const completedSet = new Set<ParkRideId>(snap.ridesCompleted);
    const closedSet = new Set<ParkRideId>(snap.closedRides);

    const candidates = RIDE_HINT_CLIPS.filter(
      (c) => c.rideId && !completedSet.has(c.rideId) && !closedSet.has(c.rideId)
    );

    if (candidates.length === 0) {
      const remaining = snap.totalRides - snap.ridesCompleted.length;
      if (remaining > 0 && !this.fewLeftAnnounced) {
        this.fewLeftAnnounced = true;
        this.hintCooldown = 18.0;
        this.trigger('few_left');
      }
      return;
    }

    const fresh = candidates.filter((c) => !this.recentHintKeys.includes(c.key));
    const pool = fresh.length > 0 ? fresh : candidates;

    const isNight =
      snap.parkStatus === 'open_late' || snap.mode === 'fright_night' || snap.mode === 'graduate_day';
    let chosen: AnnouncerClip;
    if (isNight && Math.random() < 0.45) {
      const nightFavs = pool.filter((c) => c.key === 'swingShip' || c.key === 'auroraTower');
      chosen =
        nightFavs.length > 0
          ? nightFavs[Math.floor(Math.random() * nightFavs.length)]
          : pool[Math.floor(Math.random() * pool.length)];
    } else {
      chosen = pool[Math.floor(Math.random() * pool.length)];
    }

    this.recentHintKeys.push(chosen.key);
    if (this.recentHintKeys.length > 5) this.recentHintKeys.shift();

    this.hintCooldown = 16.0;
    this.trigger(chosen.key);
  }

  private preloadClips(): void {
    // 1. Eagerly preload core pinball & park event VOs
    for (const key of EAGER_PRELOAD_KEYS) {
      const clip = ALL_CLIPS.get(key);
      if (clip) void this.loadBuffer(clip);
    }

    // 2. Background preload ride-hit & guidance VOs after a brief delay so startup stays snappy
    const rest = Array.from(ALL_CLIPS.values()).filter((c) => !EAGER_PRELOAD_KEYS.includes(c.key));
    let idx = 0;
    const loadNextBatch = (): void => {
      if (!this.ctx || idx >= rest.length) return;
      const batch = rest.slice(idx, idx + 4);
      idx += 4;
      void Promise.all(batch.map((c) => this.loadBuffer(c))).then(() => {
        if (idx < rest.length) {
          window.setTimeout(loadNextBatch, 220);
        }
      });
    };
    window.setTimeout(loadNextBatch, 600);
  }

  private loadBuffer(clip: AnnouncerClip): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(clip.key);
    if (cached) return Promise.resolve(cached);

    const inflight = this.loadingPromises.get(clip.key);
    if (inflight) return inflight;

    const ctx = this.ctx;
    if (!ctx) return Promise.resolve(null);

    const promise = fetch(clip.url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => (buf && this.ctx ? this.ctx.decodeAudioData(buf) : null))
      .then((decoded) => {
        if (decoded) {
          this.buffers.set(clip.key, decoded);
        }
        this.loadingPromises.delete(clip.key);
        return decoded;
      })
      .catch(() => {
        this.loadingPromises.delete(clip.key);
        return null;
      });

    this.loadingPromises.set(clip.key, promise);
    return promise;
  }

  private stopCurrent(): void {
    this.playToken++;
    if (this.activeSafetyTimer !== null) {
      window.clearTimeout(this.activeSafetyTimer);
      this.activeSafetyTimer = null;
    }
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already-stopped source errors
      }
      this.activeSource = null;
    }
    if (this.activeFallbackAudio) {
      try {
        this.activeFallbackAudio.pause();
        this.activeFallbackAudio.currentTime = 0;
      } catch {
        // Ignore media pause errors
      }
      this.activeFallbackAudio = null;
    }
    this.activeClip = null;
    if (this.isPlaying) {
      this.isPlaying = false;
      this.onDuckBgm?.(false);
    }
  }

  private finishPlayback(token: number): void {
    if (token !== this.playToken) return;
    if (this.activeSafetyTimer !== null) {
      window.clearTimeout(this.activeSafetyTimer);
      this.activeSafetyTimer = null;
    }
    this.activeSource = null;
    this.activeFallbackAudio = null;
    this.activeClip = null;
    this.isPlaying = false;
    this.onDuckBgm?.(false);

    // Flush queued Priority 3 critical clue right away if one arrived while speaking
    if (this.pendingCritical && !this.muted && this.unlocked) {
      const next = this.pendingCritical;
      this.pendingCritical = null;
      this.playClip(next);
    }
  }

  private playClip(clip: AnnouncerClip): void {
    if (this.muted || !this.unlocked) return;

    const token = ++this.playToken;
    this.isPlaying = true;
    this.activeClip = clip;
    this.onDuckBgm?.(true);

    // Preferred path: unlocked WebAudio AudioContext (zero Chrome/macOS autoplay blocks!)
    if (this.ctx && this.voGain) {
      const ctx = this.ctx;
      const voGain = this.voGain;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const startBuffer = (buffer: AudioBuffer | null): void => {
        if (token !== this.playToken || this.muted) return;
        if (!buffer) {
          this.finishPlayback(token);
          return;
        }
        try {
          if (ctx.state === 'suspended') {
            void ctx.resume();
          }
          const src = ctx.createBufferSource();
          src.buffer = buffer;

          const clipGain = ctx.createGain();
          clipGain.gain.value = clip.gain ?? 1.05;
          src.connect(clipGain);
          clipGain.connect(voGain);

          this.activeSource = src;
          src.onended = () => {
            try {
              src.disconnect();
              clipGain.disconnect();
            } catch {
              // Ignore
            }
            this.finishPlayback(token);
          };

          src.start(0);

          // Safety guard so BGM ducking & isPlaying can never get stuck
          const maxMs = Math.max(1200, Math.round((buffer.duration + 0.45) * 1000));
          this.activeSafetyTimer = window.setTimeout(() => this.finishPlayback(token), maxMs);
        } catch {
          this.finishPlayback(token);
        }
      };

      const cached = this.buffers.get(clip.key);
      if (cached) {
        startBuffer(cached);
      } else {
        // Safety timeout while fetching/decoding
        this.activeSafetyTimer = window.setTimeout(() => this.finishPlayback(token), 4500);
        void this.loadBuffer(clip).then((decoded) => {
          if (this.activeSafetyTimer !== null && token === this.playToken) {
            window.clearTimeout(this.activeSafetyTimer);
            this.activeSafetyTimer = null;
          }
          startBuffer(decoded);
        });
      }
      return;
    }

    // Fallback path if WebAudio context is unavailable
    try {
      const audio = new Audio(clip.url);
      audio.volume = Math.min(1.0, (clip.gain ?? 0.95) * 0.92);
      audio.muted = this.muted;
      this.activeFallbackAudio = audio;

      const onDone = (): void => this.finishPlayback(token);
      audio.addEventListener('ended', onDone, { once: true });
      audio.addEventListener('error', onDone, { once: true });
      this.activeSafetyTimer = window.setTimeout(onDone, 6500);

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(onDone);
      }
    } catch {
      this.finishPlayback(token);
    }
  }
}
