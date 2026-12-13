import { BetweenGamesLoungeTrack, StaticElectricalTrack } from './proceduralMusic';

export type SfxKey =
  | 'flipper_up'
  | 'flipper_down'
  | 'bumper_hit'
  | 'slingshot'
  | 'plunger_release'
  | 'drop_target'
  | 'electric_zap'
  | 'vinyl_crackle'
  | 'diner_chime'
  | 'owl_hoot'
  | 'tv_static'
  | 'nudge'
  | 'ball_drain'
  | 'jackpot_fanfare'
  | 'recorder_click'
  | 'slot_spin'
  | 'ball_save'
  | 'vo_obs_1'
  | 'vo_obs_2'
  | 'vo_obs_3'
  | 'vo_obs_4'
  | 'vo_obs_5'
  | 'vo_coffee_hot'
  | 'vo_it_spirit'
  | 'vo_golden_pearl'
  | 'vo_meals_wheels'
  | 'vo_big_jackpots'
  | 'vo_its_locked'
  | 'vo_gotta_light'
  | 'vo_mirror_twin'
  | 'vo_dinner_to_go'
  | 'sad_cry';

const SFX_FILES: Record<SfxKey, string> = {
  flipper_up: 'assets/audio/flipper_up.wav',
  flipper_down: 'assets/audio/flipper_down.wav',
  bumper_hit: 'assets/audio/bumper_hit.wav',
  slingshot: 'assets/audio/slingshot.wav',
  plunger_release: 'assets/audio/plunger_release.wav',
  drop_target: 'assets/audio/drop_target.wav',
  electric_zap: 'assets/audio/electric_zap.wav',
  vinyl_crackle: 'assets/audio/vinyl_crackle.wav',
  diner_chime: 'assets/audio/diner_chime.wav',
  owl_hoot: 'assets/audio/owl_hoot.wav',
  tv_static: 'assets/audio/tv_static.wav',
  nudge: 'assets/audio/nudge.wav',
  ball_drain: 'assets/audio/ball_drain.wav',
  jackpot_fanfare: 'assets/audio/jackpot_fanfare.wav',
  recorder_click: 'assets/audio/recorder_click.wav',
  slot_spin: 'assets/audio/slot_spin.wav',
  ball_save: 'assets/audio/ball_save.wav',
  vo_obs_1: 'assets/audio/vo_obs_1.wav',
  vo_obs_2: 'assets/audio/vo_obs_2.wav',
  vo_obs_3: 'assets/audio/vo_obs_3.wav',
  vo_obs_4: 'assets/audio/vo_obs_4.wav',
  vo_obs_5: 'assets/audio/vo_obs_5.wav',
  vo_coffee_hot: 'assets/audio/vo_coffee_hot.wav',
  vo_it_spirit: 'assets/audio/vo_it_spirit.wav',
  vo_golden_pearl: 'assets/audio/vo_golden_pearl.wav',
  vo_meals_wheels: 'assets/audio/vo_meals_wheels.wav',
  vo_big_jackpots: 'assets/audio/vo_big_jackpots.wav',
  vo_its_locked: 'assets/audio/vo_its_locked.wav',
  vo_gotta_light: 'assets/audio/vo_gotta_light.wav',
  vo_mirror_twin: 'assets/audio/vo_mirror_twin.wav',
  vo_dinner_to_go: 'assets/audio/vo_dinner_to_go.wav',
  sad_cry: 'assets/audio/sad_cry.wav',
};

export interface DialogueLine {
  audioPath: string;
  speaker: string;
  category: string;
  text: string;
  telephoneFilter?: boolean;
  pauseAfterSec?: number;
}

const VOICE_KEYS: SfxKey[] = ['vo_obs_1', 'vo_obs_2', 'vo_obs_3', 'vo_obs_4', 'vo_obs_5'];

export class SoundManager {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private storyBuffers = new Map<string, AudioBuffer>();
  private bgmAudio: HTMLAudioElement | null = null;
  private ambientAudio: HTMLAudioElement | null = null;
  private dreamyAudio: HTMLAudioElement | null = null;
  private stageAudio: HTMLAudioElement | null = null;
  private dreamyActive = false;
  private pieTimeSolo = false;
  private stageMusicActive = false;
  private tenseActive = false;
  private forestSwellActive = false;
  private ambientCueTimer = 7.5;
  private forestOwlTimer = 3.2;
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private dialogueActive = false;
  private dialogueSeqId = 0;
  private dialogueTimeoutId: number | null = null;
  private muted = false;
  private unlocked = false;
  private loadingStarted = false;
  private lastPlayed = new Map<SfxKey, number>();

  // Procedural eerie Pacific Northwest wind, subtle vinyl dust & moody sub-drone bed
  private atmosphereMaster: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  // Weird, eerie ambient droney music synth for feature areas (Jukebox, Roadhouse Stage, Owl Cave, Lodge)
  private featureDroneMaster: GainNode | null = null;
  private featureDroneFilter: BiquadFilterNode | null = null;
  private featureShimmerGain: GainNode | null = null;
  private featureDroneBoostTimer = 0;
  private atmosphereStarted = false;

  private bgmWatchdogTimer = 0;
  private bgmFallbackSource: AudioBufferSourceNode | null = null;
  private bgmFallbackGain: GainNode | null = null;
  private bgmFallbackLoading = false;

  // WebAudio decoded buffer & loop node for bgm_dreamy_jukebox.mp3 (reliable during PIE TIME & Dreamy modes without HTMLAudioElement gesture blocks)
  private dreamyBuffer: AudioBuffer | null = null;
  private dreamyBufferLoading = false;
  private dreamyWebSource: AudioBufferSourceNode | null = null;
  private dreamyWebGain: GainNode | null = null;
  private dreamyTargetRate = 1.0;

  // Procedural Pacific Northwest mystery tracks (High-Voltage Static & Midnight Pine Lounge)
  private staticElectricalTrack = new StaticElectricalTrack();
  private betweenGamesTrack = new BetweenGamesLoungeTrack();
  private staticModeActive = false;
  private staticPulseTimer = 0;
  private betweenGamesActive = true;

  public isMuted(): boolean {
    return this.muted;
  }

  public getAudioStatus(): {
    muted: boolean;
    unlocked: boolean;
    activeTrack: string;
    staticActive: boolean;
    betweenGamesActive: boolean;
    staticRunning: boolean;
    betweenGamesRunning: boolean;
  } {
    const staticEffective = this.staticModeActive || this.staticPulseTimer > 0;
    let activeTrack = 'none';
    if (!this.muted && this.unlocked) {
      if (this.betweenGamesActive) {
        activeTrack = 'between_games_lounge';
      } else if (this.pieTimeSolo) {
        activeTrack = 'pie_time_dreamy';
      } else if (this.stageMusicActive) {
        activeTrack = 'stage_lounge';
      } else if (staticEffective) {
        activeTrack = 'static_electrical';
      } else if (this.dreamyActive) {
        activeTrack = 'dreamy_jukebox';
      } else {
        activeTrack = 'noir_lodge_bgm';
      }
    }
    return {
      muted: this.muted,
      unlocked: this.unlocked,
      activeTrack,
      staticActive: staticEffective,
      betweenGamesActive: this.betweenGamesActive,
      staticRunning: this.staticElectricalTrack.isRunning(),
      betweenGamesRunning: this.betweenGamesTrack.isRunning(),
    };
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.dreamyBuffer && !this.dreamyBufferLoading) {
        this.loadDreamyBuffer();
      }
      this.ensureBgmPlaying();
      return;
    }
    this.unlocked = true;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.loadAllBuffers();
      this.loadDreamyBuffer();
      this.startEerieAtmosphereBed();
    }

    const bindAutoStart = (el: HTMLAudioElement) => {
      el.preload = 'auto';
      el.loop = true;
      el.addEventListener('canplay', () => {
        if (this.unlocked && !this.muted) {
          this.ensureBgmPlaying();
        }
      });
    };

    this.bgmAudio = new Audio('assets/audio/bgm_noir_lodge.mp3');
    bindAutoStart(this.bgmAudio);
    this.bgmAudio.volume = this.muted ? 0 : 0.38;

    // Deepened Pacific Northwest forest wind, owl, fire/vinyl crackle ambient loop
    this.ambientAudio = new Audio('assets/audio/ambient_pnw_forest.mp3');
    bindAutoStart(this.ambientAudio);
    this.ambientAudio.volume = this.muted ? 0 : 0.22;

    // Dreamy jukebox track (HTMLAudioElement secondary fallback; primary playback uses decoded WebAudio buffer)
    this.dreamyAudio = new Audio('assets/audio/bgm_dreamy_jukebox.mp3');
    bindAutoStart(this.dreamyAudio);
    this.dreamyAudio.volume = 0;

    // Elevated Roadhouse stage live singing & dreamy neon lounge performance
    this.stageAudio = new Audio('assets/audio/bgm_roadhouse_stage.mp3');
    bindAutoStart(this.stageAudio);
    this.stageAudio.volume = 0;

    this.ensureBgmPlaying();
  }

  private startEerieAtmosphereBed(): void {
    if (this.atmosphereStarted || !this.ctx) return;
    this.atmosphereStarted = true;
    try {
      const ctx = this.ctx;
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.14;
      master.connect(ctx.destination);
      this.atmosphereMaster = master;

      // 1. Deep pine-forest wind: brown-tinted noise through a slowly sweeping bandpass filter
      const sampleRate = ctx.sampleRate;
      const windLen = sampleRate * 4;
      const windBuf = ctx.createBuffer(1, windLen, sampleRate);
      const data = windBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < windLen; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.025 * white) / 1.025;
        data[i] = lastOut * 2.8;
      }
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = windBuf;
      windSrc.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 220;
      windFilter.Q.value = 1.4;
      this.windFilter = windFilter;

      const windLfo = ctx.createOscillator();
      windLfo.type = 'sine';
      windLfo.frequency.value = 0.085;
      const windLfoGain = ctx.createGain();
      windLfoGain.gain.value = 95;
      windLfo.connect(windLfoGain);
      windLfoGain.connect(windFilter.frequency);
      windLfo.start();

      const windGain = ctx.createGain();
      windGain.gain.value = 0.42;
      this.windGain = windGain;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();

      // 2. Subtle warm vinyl crackle & tape dust layer
      const crackleBuf = ctx.createBuffer(1, sampleRate * 3, sampleRate);
      const cData = crackleBuf.getChannelData(0);
      for (let i = 0; i < cData.length; i++) {
        const r = Math.random();
        cData[i] = r < 0.00055 ? (Math.random() * 2 - 1) * 0.65 : (Math.random() * 2 - 1) * 0.006;
      }
      const crackleSrc = ctx.createBufferSource();
      crackleSrc.buffer = crackleBuf;
      crackleSrc.loop = true;
      const crackleFilter = ctx.createBiquadFilter();
      crackleFilter.type = 'highpass';
      crackleFilter.frequency.value = 1400;
      const crackleGain = ctx.createGain();
      crackleGain.gain.value = 0.22;
      crackleSrc.connect(crackleFilter);
      crackleFilter.connect(crackleGain);
      crackleGain.connect(master);
      crackleSrc.start();

      // 3. Eerie low twin-oscillator lodge drone
      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.1;
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 190;
      droneFilter.connect(droneGain);
      droneGain.connect(master);
      this.droneGain = droneGain;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = 65.41; // C2
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 97.99; // G2 subtle fifth
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.value = 0.35;
      osc1.connect(droneFilter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(droneFilter);
      osc1.start();
      osc2.start();

      // 4. Weird, eerie ambient droney music synthesizer for Feature Areas (Jukebox, Roadhouse Stage, Owl Cave)
      const featureMaster = ctx.createGain();
      featureMaster.gain.value = 0;
      featureMaster.connect(ctx.destination);
      this.featureDroneMaster = featureMaster;

      const fFilter = ctx.createBiquadFilter();
      fFilter.type = 'lowpass';
      fFilter.frequency.value = 420;
      fFilter.Q.value = 3.2;
      fFilter.connect(featureMaster);
      this.featureDroneFilter = fFilter;

      // Slow filter sweep LFO for hypnotic breathing drone
      const sweepLfo = ctx.createOscillator();
      sweepLfo.type = 'sine';
      sweepLfo.frequency.value = 0.11;
      const sweepLfoGain = ctx.createGain();
      sweepLfoGain.gain.value = 210;
      sweepLfo.connect(sweepLfoGain);
      sweepLfoGain.connect(fFilter.frequency);
      sweepLfo.start();

      // Detuned dark sub-drones (A1 = 55 Hz + beating 55.65 Hz)
      const subA = ctx.createOscillator();
      subA.type = 'sawtooth';
      subA.frequency.value = 55.0;
      const subB = ctx.createOscillator();
      subB.type = 'triangle';
      subB.frequency.value = 55.65;
      const subGain = ctx.createGain();
      subGain.gain.value = 0.42;
      subA.connect(subGain);
      subB.connect(subGain);
      subGain.connect(fFilter);
      subA.start();
      subB.start();

      // Eerie minor-9th / tritone shimmering pad with slow warped-tape vibrato
      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = 0.32;
      shimmerGain.connect(fFilter);
      this.featureShimmerGain = shimmerGain;

      const vibLfo = ctx.createOscillator();
      vibLfo.type = 'sine';
      vibLfo.frequency.value = 3.8;
      const vibGain = ctx.createGain();
      vibGain.gain.value = 1.6;
      vibLfo.connect(vibGain);
      vibLfo.start();

      const padFreqs = [110.0, 155.56, 246.94, 329.63]; // A2, Eb3 (eerie tritone), B3, E4
      for (const freq of padFreqs) {
        const pOsc = ctx.createOscillator();
        pOsc.type = freq > 200 ? 'sine' : 'triangle';
        pOsc.frequency.value = freq;
        vibGain.connect(pOsc.frequency);
        const pGain = ctx.createGain();
        pGain.gain.value = freq > 200 ? 0.16 : 0.24;
        pOsc.connect(pGain);
        pGain.connect(shimmerGain);
        pOsc.start();
      }
    } catch {
      // Gracefully ignore if WebAudio synthesis is unavailable
    }
  }

  private updateFeatureDroneMix(): void {
    if (!this.ctx || !this.featureDroneMaster || !this.featureDroneFilter || !this.featureShimmerGain) return;
    const now = this.ctx.currentTime;
    const staticEffective = this.staticModeActive || this.staticPulseTimer > 0;
    const anyFeature = this.dreamyActive || this.stageMusicActive || this.featureDroneBoostTimer > 0;
    const targetGain =
      this.muted || this.pieTimeSolo || this.betweenGamesActive
        ? 0
        : this.stageMusicActive
          ? 0.24
          : staticEffective
            ? 0.05
            : this.dreamyActive
              ? 0.21
              : this.featureDroneBoostTimer > 0
                ? 0.18
                : this.tenseActive
                  ? 0.1
                  : 0.03;
    const targetCutoff = this.stageMusicActive ? 540 : this.dreamyActive ? 680 : anyFeature ? 480 : 280;
    const targetShimmer = this.dreamyActive ? 0.42 : this.stageMusicActive ? 0.36 : 0.24;
    try {
      this.featureDroneMaster.gain.setTargetAtTime(targetGain, now, 0.35);
      this.featureDroneFilter.frequency.setTargetAtTime(targetCutoff, now, 0.45);
      this.featureShimmerGain.gain.setTargetAtTime(targetShimmer, now, 0.4);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public pulseFeatureDrone(durationSec = 6.0): void {
    this.featureDroneBoostTimer = Math.max(this.featureDroneBoostTimer, durationSec);
    this.updateFeatureDroneMix();
  }

  public setAtmosphereTension(tense: boolean): void {
    if (this.tenseActive === tense) return;
    this.tenseActive = tense;
    this.updateFeatureDroneMix();
    if (!this.ctx || !this.droneGain || !this.windFilter) return;
    const now = this.ctx.currentTime;
    try {
      this.droneGain.gain.setTargetAtTime(tense ? 0.28 : 0.1, now, 0.45);
      const targetFreq = this.forestSwellActive ? 340 : tense ? 310 : 220;
      this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.6);
    } catch {
      // Ignore audio param scheduling issues
    }
  }

  public setForestAtmosphere(active: boolean): void {
    if (this.forestSwellActive === active) return;
    this.forestSwellActive = active;
    if (active) {
      this.forestOwlTimer = 3.0 + Math.random() * 1.8;
    }
    if (this.ambientAudio && !this.muted && !this.stageMusicActive && !this.betweenGamesActive && !this.pieTimeSolo) {
      this.ambientAudio.volume = active ? 0.42 : 0.28;
    }
    if (!this.ctx || !this.windFilter || !this.windGain) return;
    const now = this.ctx.currentTime;
    try {
      this.windGain.gain.setTargetAtTime(active ? 0.84 : 0.42, now, 0.55);
      const targetFreq = active ? 340 : this.tenseActive ? 310 : 220;
      this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.65);
    } catch {
      // Ignore audio param scheduling issues
    }
  }

  public playForestWindGustAndOwls(intense = false): void {
    if (this.muted || !this.ctx || !this.unlocked || this.stageMusicActive) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    try {
      // One-shot atmospheric pine wind gust sweeping through the canopy
      const dur = intense ? 3.2 : 2.5;
      const len = Math.floor(ctx.sampleRate * dur);
      const gustBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = gustBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.985 * b0 + 0.04 * w;
        b1 = 0.94 * b1 + 0.08 * b0;
        ch[i] = b1 * 4.2;
      }
      const src = ctx.createBufferSource();
      src.buffer = gustBuf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.8;
      bp.frequency.setValueAtTime(190, now);
      bp.frequency.exponentialRampToValueAtTime(intense ? 520 : 410, now + dur * 0.34);
      bp.frequency.exponentialRampToValueAtTime(210, now + dur);

      const env = ctx.createGain();
      const peak = intense ? 0.22 : 0.16;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.42);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      src.connect(bp);
      bp.connect(env);
      env.connect(ctx.destination);
      src.start(now);
      src.stop(now + dur + 0.05);
    } catch {
      // Ignore transient WebAudio errors
    }

    // Layered atmospheric owl hoots (primary + soft distant valley echo)
    this.playDistantCue('owl_hoot', intense ? 0.56 : 0.42, 0.06, 0.08);
    this.playDistantCue('owl_hoot', intense ? 0.34 : 0.24, 0.12, intense ? 1.15 : 1.35);
  }

  public setBetweenGamesMusic(active: boolean): void {
    if (this.betweenGamesActive === active) return;
    this.betweenGamesActive = active;
    if (active) {
      this.staticModeActive = false;
      this.staticPulseTimer = 0;
    }
    this.syncMusicMix();
  }

  public setStaticElectricalMusic(active: boolean): void {
    if (this.staticModeActive === active) return;
    this.staticModeActive = active;
    this.syncMusicMix();
  }

  public pulseStaticElectricalMusic(durationSec = 4.0): void {
    if (this.betweenGamesActive) return;
    const wasActive = this.staticModeActive || this.staticPulseTimer > 0;
    this.staticPulseTimer = Math.max(this.staticPulseTimer, durationSec);
    if (!wasActive) {
      this.syncMusicMix();
    }
  }

  public setStageMusic(active: boolean): void {
    if (this.stageMusicActive === active) return;
    this.stageMusicActive = active;
    this.syncMusicMix();
  }

  private loadDreamyBuffer(): void {
    if (!this.ctx || this.dreamyBuffer || this.dreamyBufferLoading) return;
    this.dreamyBufferLoading = true;
    const ctx = this.ctx;
    fetch('assets/audio/bgm_dreamy_jukebox.mp3')
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP ' + res.status))))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        this.dreamyBuffer = buf;
        this.dreamyBufferLoading = false;
        if (
          this.unlocked &&
          !this.muted &&
          !this.betweenGamesActive &&
          (this.pieTimeSolo || (this.dreamyActive && !this.stageMusicActive))
        ) {
          const targetVol = this.pieTimeSolo ? 0.68 : 0.52;
          const rate = this.pieTimeSolo ? 1.0 : this.dreamyTargetRate;
          this.startDreamyPlayback(targetVol, rate);
        }
      })
      .catch(() => {
        this.dreamyBufferLoading = false;
      });
  }

  private startDreamyPlayback(targetVol: number, rate = 1.0): void {
    if (this.muted || !this.unlocked) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && this.dreamyBuffer) {
      // Primary path: decoded WebAudio loop (immune to HTMLAudioElement autoplay-gesture rejections)
      if (this.dreamyAudio && !this.dreamyAudio.paused) {
        this.dreamyAudio.volume = 0;
        this.dreamyAudio.pause();
      }
      const ctx = this.ctx;
      const now = ctx.currentTime;
      try {
        if (!this.dreamyWebSource || !this.dreamyWebGain) {
          const src = ctx.createBufferSource();
          src.buffer = this.dreamyBuffer;
          src.loop = true;
          src.playbackRate.value = rate;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(targetVol, now + 0.16);
          src.connect(gain);
          gain.connect(ctx.destination);
          src.start(now);
          this.dreamyWebSource = src;
          this.dreamyWebGain = gain;
        } else {
          this.dreamyWebSource.playbackRate.setTargetAtTime(rate, now, 0.08);
          this.dreamyWebGain.gain.setTargetAtTime(targetVol, now, 0.12);
        }
        return;
      } catch {
        // Fall through to HTMLAudioElement fallback if WebAudio fails
      }
    } else if (this.ctx && !this.dreamyBufferLoading) {
      this.loadDreamyBuffer();
    }

    // Secondary interim fallback while buffer decodes
    if (this.dreamyAudio) {
      this.dreamyAudio.playbackRate = rate;
      this.dreamyAudio.volume = Math.min(1, targetVol);
      if (this.dreamyAudio.paused) {
        this.dreamyAudio.play().catch(() => {});
      }
    }
  }

  private stopDreamyPlayback(): void {
    if (this.dreamyWebSource) {
      try {
        if (this.dreamyWebGain && this.ctx) {
          this.dreamyWebGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
        }
        this.dreamyWebSource.stop();
        this.dreamyWebSource.disconnect();
      } catch {
        // Ignore stop errors
      }
      this.dreamyWebSource = null;
      this.dreamyWebGain = null;
    }
    if (this.dreamyAudio) {
      this.dreamyAudio.volume = 0;
      if (!this.dreamyAudio.paused) {
        this.dreamyAudio.pause();
      }
    }
  }

  public setDreamyMusic(active: boolean): void {
    const changed = this.dreamyActive !== active;
    this.dreamyActive = active;
    if (!changed && (!active || this.dreamyWebSource || (this.dreamyAudio && !this.dreamyAudio.paused))) return;
    this.syncMusicMix();
  }

  public setPieTimeSolo(active: boolean): void {
    const changed = this.pieTimeSolo !== active;
    this.pieTimeSolo = active;
    if (active && this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
      } catch {
        // Ignore stop errors
      }
      this.activeVoiceSource = null;
    }
    if (!changed && (!active || this.muted || this.dreamyWebSource || (this.dreamyAudio && !this.dreamyAudio.paused))) {
      return;
    }
    this.syncMusicMix();
  }

  public setNightShiftTempo(active: boolean): void {
    const rate = active ? 1.18 : 1.0;
    this.dreamyTargetRate = rate;
    this.staticElectricalTrack.setTempoScale(active ? 1.14 : 1.0);
    if (this.bgmAudio && Math.abs(this.bgmAudio.playbackRate - rate) > 0.01) {
      this.bgmAudio.playbackRate = rate;
    }
    if (this.dreamyAudio && Math.abs(this.dreamyAudio.playbackRate - rate) > 0.01) {
      this.dreamyAudio.playbackRate = rate;
    }
    if (this.dreamyWebSource && this.ctx && !this.pieTimeSolo) {
      this.dreamyWebSource.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, 0.08);
    }
    if (this.stageAudio && Math.abs(this.stageAudio.playbackRate - rate) > 0.01) {
      this.stageAudio.playbackRate = rate;
    }
  }

  private syncMusicMix(fastFade = false): void {
    this.updateFeatureDroneMix();
    if (!this.unlocked) return;

    const now = this.ctx?.currentTime ?? 0;
    const ramp = fastFade ? 0.05 : 0.25;
    const staticEffective = this.staticModeActive || this.staticPulseTimer > 0;

    if (this.muted) {
      this.staticElectricalTrack.stop(0.05);
      this.betweenGamesTrack.stop(0.05);
      this.stopDreamyPlayback();
      if (this.atmosphereMaster && this.ctx) {
        this.atmosphereMaster.gain.setTargetAtTime(0, now, 0.05);
      }
      if (this.bgmFallbackGain && this.ctx) {
        this.bgmFallbackGain.gain.setTargetAtTime(0, now, 0.05);
      }
      for (const el of [this.bgmAudio, this.ambientAudio, this.stageAudio]) {
        if (!el) continue;
        el.volume = 0;
        if (!el.paused) el.pause();
      }
      return;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    // 1. Game Over & Title/Attract Screen Between-Games Lounge-Noir Track
    if (this.betweenGamesActive) {
      if (this.dialogueActive) this.stopDialogueSequence();
      this.staticElectricalTrack.stop(0.3);
      this.stopDreamyPlayback();
      if (this.stageAudio) {
        this.stageAudio.volume = 0;
        if (!this.stageAudio.paused) this.stageAudio.pause();
      }
      if (this.bgmAudio) {
        this.bgmAudio.volume = 0;
        if (!this.bgmAudio.paused) this.bgmAudio.pause();
      }
      if (this.bgmFallbackGain && this.ctx) {
        this.bgmFallbackGain.gain.setTargetAtTime(0, now, ramp);
      }
      if (this.ambientAudio) {
        this.ambientAudio.volume = 0.09;
        if (this.ambientAudio.paused) this.ambientAudio.play().catch(() => {});
      }
      if (this.atmosphereMaster && this.ctx) {
        this.atmosphereMaster.gain.setTargetAtTime(0.06, now, 0.35);
      }
      if (this.ctx) {
        this.betweenGamesTrack.start(this.ctx, 0.36, 0.45);
      }
      return;
    }

    // Leaving between-games mode: smoothly fade out lounge-noir track
    this.betweenGamesTrack.stop(0.35);

    // 2. PIE TIME Solo Interlude
    if (this.pieTimeSolo) {
      if (this.dialogueActive) this.stopDialogueSequence();
      this.staticElectricalTrack.stop(0.18);
      if (this.bgmAudio) this.bgmAudio.volume = 0;
      if (this.bgmFallbackGain && this.ctx) this.bgmFallbackGain.gain.setTargetAtTime(0, now, 0.12);
      if (this.ambientAudio) this.ambientAudio.volume = 0;
      if (this.stageAudio) {
        this.stageAudio.volume = 0;
        if (!this.stageAudio.paused) this.stageAudio.pause();
      }
      if (this.atmosphereMaster && this.ctx) {
        this.atmosphereMaster.gain.setTargetAtTime(0, now, 0.12);
      }
      this.startDreamyPlayback(0.68, 1.0);
      return;
    }

    // 3. Elevated Velvet Stage Live Performance
    if (this.stageMusicActive) {
      this.staticElectricalTrack.stop(0.28);
      this.stopDreamyPlayback();
      if (this.bgmAudio) this.bgmAudio.volume = 0;
      if (this.bgmFallbackGain && this.ctx) this.bgmFallbackGain.gain.setTargetAtTime(0, now, 0.2);
      if (this.ambientAudio) {
        this.ambientAudio.volume = 0.08;
        if (this.ambientAudio.paused) this.ambientAudio.play().catch(() => {});
      }
      if (this.atmosphereMaster && this.ctx) {
        this.atmosphereMaster.gain.setTargetAtTime(0.06, now, 0.25);
      }
      if (this.stageAudio) {
        this.stageAudio.volume = this.dialogueActive ? 0.22 : 0.44;
        if (this.stageAudio.paused) this.stageAudio.play().catch(() => {});
      }
      return;
    }

    // Otherwise stage audio is off
    if (this.stageAudio) {
      this.stageAudio.volume = 0;
      if (!this.stageAudio.paused) this.stageAudio.pause();
    }

    const duck = this.dialogueActive ? 0.48 : 1.0;

    // 4. Static / Electrical Mode Track (high-voltage hazards, Noir strobe, TV static, portal/Lodge static)
    if (staticEffective) {
      if (this.ctx) {
        this.staticElectricalTrack.start(this.ctx, 0.30 * duck, 0.28);
      }
      const bgmVol = (this.dreamyActive ? 0.04 : 0.11) * duck;
      if (this.bgmAudio) {
        this.bgmAudio.volume = bgmVol;
        if (this.bgmAudio.paused && !this.bgmFallbackSource) {
          this.bgmAudio.play().catch(() => this.startWebAudioBgmFallback());
        }
      }
      if (this.bgmFallbackGain && this.ctx) {
        this.bgmFallbackGain.gain.setTargetAtTime(bgmVol, now, ramp);
      }
      if (this.ambientAudio) {
        this.ambientAudio.volume = (this.forestSwellActive ? 0.24 : 0.14) * duck;
        if (this.ambientAudio.paused) this.ambientAudio.play().catch(() => {});
      }
      if (this.atmosphereMaster && this.ctx) {
        this.atmosphereMaster.gain.setTargetAtTime(0.11 * duck, now, 0.3);
      }
      if (this.dreamyActive) {
        this.startDreamyPlayback(0.28 * duck, this.dreamyTargetRate);
      } else {
        this.stopDreamyPlayback();
      }
      return;
    }

    // Static mode inactive: smoothly fade out & tear down static oscillators
    this.staticElectricalTrack.stop(0.38);

    // 5. Normal Gameplay / Dreamy Jukebox
    const bgmVol = (this.dreamyActive ? 0.06 : 0.38) * duck;
    const bgmFallbackVol = (this.dreamyActive ? 0.06 : 0.34) * duck;
    if (this.bgmAudio) {
      this.bgmAudio.volume = bgmVol;
      if (this.bgmAudio.paused && !this.bgmFallbackSource) {
        this.bgmAudio.play().catch(() => this.startWebAudioBgmFallback());
      }
    }
    if (this.bgmFallbackGain && this.ctx) {
      this.bgmFallbackGain.gain.setTargetAtTime(bgmFallbackVol, now, ramp);
    }
    if (this.ambientAudio) {
      this.ambientAudio.volume = (this.forestSwellActive ? 0.36 : 0.22) * duck;
      if (this.ambientAudio.paused) this.ambientAudio.play().catch(() => {});
    }
    if (this.atmosphereMaster && this.ctx) {
      this.atmosphereMaster.gain.setTargetAtTime(0.14 * duck, now, 0.35);
    }
    if (this.dreamyActive) {
      this.startDreamyPlayback(0.52 * duck, this.dreamyTargetRate);
    } else {
      this.stopDreamyPlayback();
    }
  }

  public stepAmbientCues(dt: number): void {
    if (this.featureDroneBoostTimer > 0) {
      this.featureDroneBoostTimer = Math.max(0, this.featureDroneBoostTimer - dt);
      if (this.featureDroneBoostTimer === 0) {
        this.updateFeatureDroneMix();
      }
    }
    if (this.staticPulseTimer > 0) {
      this.staticPulseTimer = Math.max(0, this.staticPulseTimer - dt);
      if (this.staticPulseTimer === 0 && !this.staticModeActive) {
        this.syncMusicMix();
      }
    }
    if (this.unlocked && !this.muted) {
      this.bgmWatchdogTimer -= dt;
      if (this.bgmWatchdogTimer <= 0) {
        this.bgmWatchdogTimer = 1.6;
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        this.ensureBgmPlaying();
      }
    }
    if (this.muted || !this.unlocked || this.betweenGamesActive || this.stageMusicActive || this.pieTimeSolo) return;
    if (this.forestSwellActive) {
      this.forestOwlTimer -= dt;
      if (this.forestOwlTimer <= 0) {
        this.forestOwlTimer = 3.2 + Math.random() * 2.6;
        this.playDistantCue('owl_hoot', 0.34, 0.12);
      }
    }
    this.ambientCueTimer -= dt;
    if (this.ambientCueTimer <= 0) {
      this.ambientCueTimer = this.tenseActive ? 7.5 + Math.random() * 6 : 10 + Math.random() * 9;
      const roll = Math.random();
      if (roll < 0.45) {
        this.playDistantCue('owl_hoot', 0.22, 0.1);
      } else if (roll < 0.80) {
        this.playDistantCue('vinyl_crackle', 0.20, 0.05);
      } else {
        this.playDistantCue('tv_static', 0.11, 0.08);
      }
    }
  }

  private playDistantCue(key: SfxKey, volume: number, pitchJitter: number, delaySec = 0): void {
    if (this.muted || !this.ctx || !this.unlocked || this.betweenGamesActive || this.stageMusicActive || this.pieTimeSolo) return;
    const buf = this.buffers.get(key);
    if (!buf) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 0.94 + (Math.random() * 2 - 1) * pitchJitter;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = key === 'owl_hoot' ? 1150 : 1850;
      const gain = this.ctx.createGain();
      const scale = this.sfxGainScale[key] ?? 0.45;
      gain.gain.value = Math.max(0.02, Math.min(0.6, volume * scale));
      src.connect(lp);
      lp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(this.ctx.currentTime + Math.max(0, delaySec));
    } catch {
      // Ignore transient WebAudio errors
    }
  }

  private startWebAudioBgmFallback(): void {
    if (!this.ctx || this.bgmFallbackSource || this.bgmFallbackLoading) return;
    this.bgmFallbackLoading = true;
    const ctx = this.ctx;
    fetch('assets/audio/bgm_noir_lodge.mp3')
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP ' + res.status))))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        if (this.bgmFallbackSource) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const gain = ctx.createGain();
        const staticEffective = this.staticModeActive || this.staticPulseTimer > 0;
        gain.gain.value =
          this.muted || this.betweenGamesActive || this.stageMusicActive || this.pieTimeSolo
            ? 0
            : staticEffective
              ? 0.11
              : this.dreamyActive
                ? 0.06
                : 0.34;
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start();
        this.bgmFallbackSource = src;
        this.bgmFallbackGain = gain;
      })
      .catch(() => {
        this.bgmFallbackLoading = false;
      });
  }

  private ensureBgmPlaying(): void {
    if (this.muted) return;
    this.syncMusicMix();
  }

  private loadAllBuffers(): void {
    if (this.loadingStarted || !this.ctx) return;
    this.loadingStarted = true;
    const ctx = this.ctx;
    (Object.keys(SFX_FILES) as SfxKey[]).forEach((key) => {
      fetch(SFX_FILES[key])
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP ' + res.status))))
        .then((arr) => ctx.decodeAudioData(arr))
        .then((buf) => {
          this.buffers.set(key, buf);
        })
        .catch(() => {
          // Graceful silence if audio decode fails in headless software mode
        });
    });
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopDialogueSequence();
    }
    this.syncMusicMix(true);
    return this.muted;
  }

  // Subtle, balanced SFX gain scaling so chimes and item hits feel warm and pleasant, never harsh
  private readonly sfxGainScale: Partial<Record<SfxKey, number>> = {
    diner_chime: 0.22,
    bumper_hit: 0.26,
    drop_target: 0.26,
    slingshot: 0.28,
    electric_zap: 0.24,
    slot_spin: 0.34,
    jackpot_fanfare: 0.42,
    owl_hoot: 0.42,
    ball_save: 0.44,
    flipper_up: 0.50,
    flipper_down: 0.38,
    plunger_release: 0.50,
    nudge: 0.50,
    ball_drain: 0.52,
    recorder_click: 0.44,
    tv_static: 0.34,
    vinyl_crackle: 0.48,
    sad_cry: 0.92,
  };

  public play(key: SfxKey, volume = 0.75, pitchJitter = 0.04): void {
    if (this.muted || !this.ctx || !this.unlocked || this.pieTimeSolo) return;
    const now = performance.now();
    const minGap = key === 'bumper_hit' || key === 'drop_target' || key === 'diner_chime' ? 55 : 24;
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < minGap) return;
    this.lastPlayed.set(key, now);

    const buf = this.buffers.get(key);
    if (!buf) return;

    try {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchJitter;
      const gain = this.ctx.createGain();
      const scale = this.sfxGainScale[key] ?? 0.65;
      gain.gain.value = Math.max(0.02, Math.min(1.0, volume * scale));
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
    } catch {
      // Ignore WebAudio transient errors
    }
  }

  private playBufferAsVoice(buf: AudioBuffer, volume: number, delaySec: number, telephoneFilter = false, onEnded?: () => void): void {
    if (this.muted || !this.ctx || !this.unlocked) {
      onEnded?.();
      return;
    }
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
      } catch {
        // Ignore if already stopped
      }
      this.activeVoiceSource = null;
    }

    try {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = volume;

      if (telephoneFilter) {
        // Authentic vintage telephone handset tone (bandlimited 340Hz–3100Hz, clear & warm)
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 340;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3100;
        const mid = ctx.createBiquadFilter();
        mid.type = 'peaking';
        mid.frequency.value = 1350;
        mid.Q.value = 1.0;
        mid.gain.value = 2.8;
        src.connect(hp);
        hp.connect(lp);
        lp.connect(mid);
        mid.connect(gain);
      } else {
        src.connect(gain);
      }

      gain.connect(ctx.destination);
      src.onended = () => {
        if (this.activeVoiceSource === src) {
          this.activeVoiceSource = null;
        }
        onEnded?.();
      };
      this.activeVoiceSource = src;
      src.start(ctx.currentTime + Math.max(0, delaySec));
    } catch {
      // Ignore WebAudio transient errors
      onEnded?.();
    }
  }

  public playVoiceLine(key: SfxKey, volume = 0.88, delaySec = 0.04): void {
    if (this.muted || !this.ctx || !this.unlocked || this.dialogueActive) return;
    const buf = this.buffers.get(key);
    if (!buf) return;
    this.playBufferAsVoice(buf, volume, delaySec);
  }

  /**
   * Plays a voice callout ("Big Jackpots!", "It's Locked", "Gotta Light?") with a moody,
   * slightly reverberant cinematic slapback/hall tail so it blends into the noir pinball mix.
   */
  public playCinematicCallout(key: SfxKey, volume = 0.96, delaySec = 0.04): void {
    if (this.muted || !this.ctx || !this.unlocked || this.dialogueActive) return;
    const buf = this.buffers.get(key);
    if (!buf) return;

    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
      } catch {
        // Ignore if already stopped
      }
      this.activeVoiceSource = null;
    }

    try {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = buf;

      // Subtle warm cinematic EQ
      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowshelf';
      warmth.frequency.value = 260;
      warmth.gain.value = 2.5;

      // Dry path
      const dryGain = ctx.createGain();
      dryGain.gain.value = volume;

      // Moody twin-tap reverberant echo path
      const delayA = ctx.createDelay(0.5);
      delayA.delayTime.value = 0.135;
      const delayB = ctx.createDelay(0.5);
      delayB.delayTime.value = 0.255;

      const feedback = ctx.createGain();
      feedback.gain.value = 0.28;

      const wetFilter = ctx.createBiquadFilter();
      wetFilter.type = 'bandpass';
      wetFilter.frequency.value = 1150;
      wetFilter.Q.value = 0.7;

      const wetGain = ctx.createGain();
      wetGain.gain.value = volume * 0.34;

      src.connect(warmth);
      warmth.connect(dryGain);
      dryGain.connect(ctx.destination);

      warmth.connect(delayA);
      delayA.connect(wetFilter);
      delayA.connect(delayB);
      delayB.connect(wetFilter);
      delayB.connect(feedback);
      feedback.connect(delayA);
      wetFilter.connect(wetGain);
      wetGain.connect(ctx.destination);

      src.onended = () => {
        if (this.activeVoiceSource === src) {
          this.activeVoiceSource = null;
        }
      };
      this.activeVoiceSource = src;
      src.start(ctx.currentTime + Math.max(0, delaySec));
    } catch {
      this.playBufferAsVoice(buf, volume, delaySec);
    }
  }

  public isDialoguePlaying(): boolean {
    return this.dialogueActive;
  }

  public stopDialogueSequence(): void {
    this.dialogueSeqId += 1;
    const wasActive = this.dialogueActive;
    this.dialogueActive = false;
    if (this.dialogueTimeoutId !== null) {
      window.clearTimeout(this.dialogueTimeoutId);
      this.dialogueTimeoutId = null;
    }
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.onended = null;
        this.activeVoiceSource.stop();
      } catch {
        // Ignore stop errors
      }
      this.activeVoiceSource = null;
    }
    if (wasActive) {
      this.syncMusicMix();
    }
  }

  /**
   * Plays a multi-line voiceover dialogue sequentially so every line finishes cleanly
   * without being cut off by other SFX/stories or drowned out by background music.
   */
  public playDialogueSequence(
    lines: DialogueLine[],
    initialDelaySec = 0.48,
    onLineStart?: (line: DialogueLine, index: number, total: number, durationSec: number) => void,
    onComplete?: () => void
  ): void {
    if (lines.length === 0) return;
    this.stopDialogueSequence();
    const seqId = this.dialogueSeqId;
    this.dialogueActive = true;
    this.syncMusicMix();

    const loadLineBuffer = (audioPath: string): Promise<AudioBuffer | null> => {
      if (!this.ctx || this.muted || !this.unlocked) return Promise.resolve(null);
      const cached = this.storyBuffers.get(audioPath);
      if (cached) return Promise.resolve(cached);
      const ctx = this.ctx;
      return fetch(audioPath)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP ' + res.status))))
        .then((arr) => ctx.decodeAudioData(arr))
        .then((buf) => {
          this.storyBuffers.set(audioPath, buf);
          return buf;
        })
        .catch(() => null);
    };

    // Preload all lines immediately so transitions between speakers have zero fetch stutter
    const bufferPromises = lines.map((line) => loadLineBuffer(line.audioPath));

    const playIndex = (idx: number) => {
      if (seqId !== this.dialogueSeqId) return;
      if (idx >= lines.length) {
        this.dialogueActive = false;
        this.syncMusicMix();
        onComplete?.();
        return;
      }
      const line = lines[idx];
      const pauseMs = Math.round((line.pauseAfterSec ?? 0.24) * 1000);

      bufferPromises[idx].then((buf) => {
        if (seqId !== this.dialogueSeqId) return;
        const estDur = buf ? buf.duration : Math.max(3.6, Math.min(8.5, line.text.length * 0.058));
        onLineStart?.(line, idx, lines.length, estDur);

        if (buf && this.ctx && !this.muted && this.unlocked && !this.pieTimeSolo) {
          this.playBufferAsVoice(buf, 0.96, 0.02, Boolean(line.telephoneFilter), () => {
            if (seqId !== this.dialogueSeqId) return;
            this.dialogueTimeoutId = window.setTimeout(() => {
              this.dialogueTimeoutId = null;
              playIndex(idx + 1);
            }, pauseMs);
          });
        } else {
          // Headless / muted fallback: advance subtitle lines smoothly on reading cadence
          this.dialogueTimeoutId = window.setTimeout(() => {
            this.dialogueTimeoutId = null;
            playIndex(idx + 1);
          }, Math.round(estDur * 1000) + pauseMs);
        }
      });
    };

    const startDelayMs = Math.max(0, Math.round(initialDelaySec * 1000));
    if (startDelayMs > 0) {
      this.dialogueTimeoutId = window.setTimeout(() => {
        this.dialogueTimeoutId = null;
        playIndex(0);
      }, startDelayMs);
    } else {
      playIndex(0);
    }
  }

  public playStoryAudio(audioPath: string, volume = 0.9, delaySec = 0.12): void {
    if (this.muted || !this.ctx || !this.unlocked || this.dialogueActive) return;
    this.play('recorder_click', 0.55, 0.02);

    const cached = this.storyBuffers.get(audioPath);
    if (cached) {
      this.playBufferAsVoice(cached, volume, delaySec);
      return;
    }

    const ctx = this.ctx;
    fetch(audioPath)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP ' + res.status))))
      .then((arr) => ctx.decodeAudioData(arr))
      .then((buf) => {
        this.storyBuffers.set(audioPath, buf);
        if (!this.dialogueActive) {
          this.playBufferAsVoice(buf, volume, 0.02);
        }
      })
      .catch(() => {
        // Graceful silence if headless software audio decode fails
      });
  }

  public playVoiceObservation(index: number): void {
    if (this.muted || !this.ctx || !this.unlocked || this.dialogueActive) return;
    this.play('recorder_click', 0.65, 0.02);
    const voiceKey = VOICE_KEYS[Math.abs(index) % VOICE_KEYS.length];
    this.playVoiceLine(voiceKey, 0.78, 0.14);
  }

  /**
   * Plays a whimsical, bouncy yet eerie vintage celesta/music-box melody inspired by
   * classic 1940s novelty tunes ("Mares Eat Oats" bouncy cadence) after the home door cry.
   */
  public playWhimsicalHomeSong(delaySec = 1.35): void {
    if (this.muted || !this.ctx || !this.unlocked) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + Math.max(0.05, delaySec);

    try {
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, start);
      master.gain.linearRampToValueAtTime(0.28, start + 0.15);
      master.gain.setValueAtTime(0.28, start + 4.9);
      master.gain.exponentialRampToValueAtTime(0.0008, start + 5.7);

      // Vintage warm radio/parlor bandpass + subtle slapback echo for eerie nostalgia
      const toneFilter = ctx.createBiquadFilter();
      toneFilter.type = 'lowpass';
      toneFilter.frequency.value = 2600;
      toneFilter.Q.value = 1.1;

      const echo = ctx.createDelay(0.5);
      echo.delayTime.value = 0.22;
      const echoGain = ctx.createGain();
      echoGain.gain.value = 0.26;

      master.connect(toneFilter);
      toneFilter.connect(ctx.destination);
      toneFilter.connect(echo);
      echo.connect(echoGain);
      echoGain.connect(ctx.destination);

      // Gentle warped-record pitch LFO
      const warble = ctx.createOscillator();
      warble.type = 'sine';
      warble.frequency.value = 4.6;
      const warbleGain = ctx.createGain();
      warbleGain.gain.value = 2.4;
      warble.connect(warbleGain);
      warble.start(start);
      warble.stop(start + 5.8);

      // Bouncy jaunty vintage novelty phrasing (time offset sec, freq Hz, dur sec)
      const notes: Array<[number, number, number]> = [
        // Phrase 1: bouncy rising triplet-feel motif
        [0.00, 392.00, 0.20], // G4
        [0.24, 440.00, 0.20], // A4
        [0.48, 493.88, 0.20], // B4
        [0.72, 523.25, 0.34], // C5
        [1.10, 440.00, 0.20], // A4
        [1.34, 493.88, 0.20], // B4
        [1.58, 523.25, 0.34], // C5
        // Phrase 2: playful skip upward
        [1.98, 587.33, 0.18], // D5
        [2.20, 659.25, 0.18], // E5
        [2.42, 587.33, 0.18], // D5
        [2.64, 523.25, 0.20], // C5
        [2.88, 493.88, 0.22], // B4
        [3.14, 440.00, 0.32], // A4
        // Phrase 3: quirky vintage cadence ending with a questioning lift
        [3.54, 493.88, 0.18], // B4
        [3.76, 523.25, 0.18], // C5
        [3.98, 587.33, 0.20], // D5
        [4.22, 523.25, 0.24], // C5
        [4.52, 440.00, 0.24], // A4
        [4.82, 523.25, 0.62], // C5 (lingering eerie music-box ring)
      ];

      for (const [offset, freq, dur] of notes) {
        const t0 = start + offset;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        warbleGain.connect(osc.frequency);

        // Delicate celesta octave overtone
        const bell = ctx.createOscillator();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(freq * 2.0, t0);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.0001, t0);
        nGain.gain.linearRampToValueAtTime(0.65, t0 + 0.015);
        nGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur + 0.16);

        const bGain = ctx.createGain();
        bGain.gain.setValueAtTime(0.0001, t0);
        bGain.gain.linearRampToValueAtTime(0.22, t0 + 0.01);
        bGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur * 0.75);

        osc.connect(nGain);
        bell.connect(bGain);
        nGain.connect(master);
        bGain.connect(master);

        osc.start(t0);
        bell.start(t0);
        osc.stop(t0 + dur + 0.22);
        bell.stop(t0 + dur + 0.12);
      }
    } catch {
      // Ignore transient WebAudio errors
    }
  }

  public playPhoneRing(allRooms = false): void {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    try {
      const now = ctx.currentTime;
      const ringCount = allRooms ? 2 : 1;
      const bursts = allRooms ? [0.02, 0.56] : [0.02];

      // Shared warm lowpass filter so the vintage bell sits softly in the mix without piercing 2kHz harshness
      const bellFilter = ctx.createBiquadFilter();
      bellFilter.type = 'lowpass';
      bellFilter.frequency.setValueAtTime(allRooms ? 1550 : 1680, now);
      bellFilter.Q.setValueAtTime(0.65, now);
      bellFilter.connect(ctx.destination);

      for (let r = 0; r < ringCount; r++) {
        const offset = r * 0.07;
        const detune = (r - 0.5) * 28;
        for (const burstStart of bursts) {
          const start = now + offset + burstStart;
          const dur = allRooms ? 0.36 : 0.42;
          const peakGain = allRooms ? 0.020 : 0.030;
          const lfoDepth = allRooms ? 0.007 : 0.010;

          const master = ctx.createGain();
          master.gain.setValueAtTime(0.0001, start);
          master.gain.linearRampToValueAtTime(peakGain, start + 0.025);
          master.gain.setValueAtTime(peakGain, start + dur - 0.06);
          master.gain.exponentialRampToValueAtTime(0.0001, start + dur);

          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.frequency.setValueAtTime(19.5 + r * 1.2, start);
          lfoGain.gain.setValueAtTime(lfoDepth, start);
          lfo.connect(lfoGain);
          lfoGain.connect(master.gain);
          lfo.start(start);
          lfo.stop(start + dur + 0.02);

          master.connect(bellFilter);
          for (const freq of [980 + detune, 1260 + detune, 1980 + detune * 1.2]) {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, start);
            osc.connect(master);
            osc.start(start);
            osc.stop(start + dur + 0.02);
          }
        }
      }
    } catch {
      // Ignore transient WebAudio errors
    }
  }

  public speakCallout(text: string, tone: 'diner' | 'noir' = 'diner'): void {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = tone === 'noir' ? 0.84 : 1.02;
      utter.pitch = tone === 'noir' ? 0.78 : 1.08;
      utter.volume = 0.92;
      synth.speak(utter);
    } catch {
      // Ignore speechSynthesis errors in headless or restricted environments
    }
  }
}
