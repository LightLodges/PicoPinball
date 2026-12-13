export type SfxName =
  | 'flipper'
  | 'flipper_hit'
  | 'bumper'
  | 'slingshot'
  | 'spinner'
  | 'ball_clack'
  | 'shop_chime'
  | 'carousel_chime'
  | 'coaster_lift'
  | 'coaster_chain_tick'
  | 'coaster_track_rush'
  | 'ramp_whoosh'
  | 'water_splash'
  | 'water_rush'
  | 'train_whistle'
  | 'drop_tower'
  | 'funhouse_spring'
  | 'plunger'
  | 'spooky_manor'
  | 'crowd_cheer'
  | 'ball_lock'
  | 'car_ride'
  | 'firework'
  | 'thunder'
  | 'ride_coaster_wing'
  | 'ride_coaster_suspended'
  | 'ride_coaster_hyper'
  | 'ride_whirlwind'
  | 'ride_ferris'
  | 'ride_log_flume'
  | 'ride_bumper_cars'
  | 'ride_monorail'
  | 'ride_swing_ship'
  | 'ride_scrambler'
  | 'ride_safari_boat'
  | 'ride_aurora_tower'
  | 'countdown_3'
  | 'countdown_2'
  | 'countdown_1'
  | 'countdown_go'
  | 'queue_board'
  | 'tycoon_buy'
  | 'coaster_roar'
  | 'easter_egg';

import { DynamicRideMusic } from './musicEngine';
import { AudioMuteState, LightingMode, ParkStatus } from './types';

const SFX_FILES: Partial<Record<SfxName, string>> = {
  flipper: 'assets/audio/flipper.wav',
  flipper_hit: 'assets/audio/flipper_hit.wav',
  bumper: 'assets/audio/bumper.wav',
  slingshot: 'assets/audio/slingshot.wav',
  spinner: 'assets/audio/spinner.wav',
  ball_clack: 'assets/audio/ball_clack.wav',
  shop_chime: 'assets/audio/shop_chime.wav',
  carousel_chime: 'assets/audio/carousel_chime.wav',
  coaster_lift: 'assets/audio/coaster_lift.wav',
  coaster_chain_tick: 'assets/audio/coaster_chain_tick.wav',
  coaster_track_rush: 'assets/audio/coaster_track_rush.wav',
  ramp_whoosh: 'assets/audio/ramp_whoosh.wav',
  water_splash: 'assets/audio/water_splash.wav',
  water_rush: 'assets/audio/water_rush.wav',
  train_whistle: 'assets/audio/train_whistle.wav',
  drop_tower: 'assets/audio/drop_tower.wav',
  funhouse_spring: 'assets/audio/funhouse_spring.wav',
  plunger: 'assets/audio/plunger.wav',
  spooky_manor: 'assets/audio/spooky_manor.wav',
  crowd_cheer: 'assets/audio/crowd_cheer.wav',
  ball_lock: 'assets/audio/ball_lock.wav',
  car_ride: 'assets/audio/car_ride.wav',
  firework: 'assets/audio/firework.wav',
  thunder: 'assets/audio/thunder.wav',
  ride_coaster_wing: 'assets/audio/ride_coaster_wing.wav',
  ride_coaster_suspended: 'assets/audio/ride_coaster_suspended.wav',
  ride_coaster_hyper: 'assets/audio/ride_coaster_hyper.wav',
  ride_whirlwind: 'assets/audio/ride_whirlwind.wav',
  ride_ferris: 'assets/audio/ride_ferris.wav',
  ride_log_flume: 'assets/audio/ride_log_flume.wav',
  ride_bumper_cars: 'assets/audio/ride_bumper_cars.wav',
  ride_monorail: 'assets/audio/ride_monorail.wav',
  ride_swing_ship: 'assets/audio/ride_swing_ship.wav',
  ride_scrambler: 'assets/audio/ride_scrambler.wav',
  ride_safari_boat: 'assets/audio/ride_safari_boat.wav',
  ride_aurora_tower: 'assets/audio/ride_aurora_tower.wav',
};

export class PinballAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private voGain: GainNode | null = null;
  private sfxBuffers = new Map<SfxName, AudioBuffer>();
  private musicEngine = new DynamicRideMusic();
  private ambienceAudio: HTMLAudioElement | null = null;
  private bgmStarted = false;
  private unlocked = false;
  private musicMuted = false;
  private sfxMuted = false;
  private voMuted = false;
  private currentMode: LightingMode = 'afternoon';
  private bgmDucked = false;
  private lastPlayed = new Map<string, number>();
  private activeSfxVoices = 0;
  private readonly maxSfxVoices = 24;
  private lastMusicStateKey = '';

  constructor(initialState: Partial<AudioMuteState> | boolean = false) {
    if (typeof initialState === 'boolean') {
      this.musicMuted = initialState;
      this.sfxMuted = initialState;
      this.voMuted = initialState;
    } else {
      this.musicMuted = Boolean(initialState.musicMuted);
      this.sfxMuted = Boolean(initialState.sfxMuted);
      this.voMuted = Boolean(initialState.voMuted);
    }
  }

  public isMuted(): boolean {
    return this.musicMuted && this.sfxMuted && this.voMuted;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  public isVoMuted(): boolean {
    return this.voMuted;
  }

  public getMuteState(): AudioMuteState {
    return {
      musicMuted: this.musicMuted,
      sfxMuted: this.sfxMuted,
      voMuted: this.voMuted,
    };
  }

  public getVoiceOut(): { ctx: AudioContext; gain: GainNode } | null {
    if (!this.ctx || !this.voGain) return null;
    return { ctx: this.ctx, gain: this.voGain };
  }

  private syncBgmVolume(): void {
    this.musicEngine.setDucking(this.bgmDucked);
    if (this.ambienceAudio) {
      const ambBase =
        this.currentMode === 'graduate_day' || this.currentMode === 'tycoon_rush'
          ? 0.36
          : this.currentMode === 'fright_night'
          ? 0.2
          : 0.32;
      this.ambienceAudio.volume = this.bgmDucked ? ambBase * 0.36 : ambBase;
    }
  }

  public setDucking(ducked: boolean): void {
    if (this.bgmDucked === ducked) return;
    this.bgmDucked = ducked;
    this.syncBgmVolume();
  }

  public setMusicMuted(mute: boolean): void {
    this.musicMuted = mute;
    this.musicEngine.setMuted(mute);
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(mute ? 0 : 0.78, this.ctx.currentTime, 0.02);
    }
    if (this.ambienceAudio) {
      this.ambienceAudio.muted = mute;
      if (!mute && this.ambienceAudio.paused && this.unlocked) {
        void this.ambienceAudio.play().catch(() => {});
      }
    }
  }

  public setSfxMuted(mute: boolean): void {
    this.sfxMuted = mute;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(mute ? 0 : 1.0, this.ctx.currentTime, 0.02);
    }
  }

  public setVoMuted(mute: boolean): void {
    this.voMuted = mute;
    if (this.voGain && this.ctx) {
      this.voGain.gain.setTargetAtTime(mute ? 0 : 1.18, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMusicMute(): boolean {
    this.setMusicMuted(!this.musicMuted);
    return this.musicMuted;
  }

  public toggleSfxMute(): boolean {
    this.setSfxMuted(!this.sfxMuted);
    return this.sfxMuted;
  }

  public toggleVoMute(): boolean {
    this.setVoMuted(!this.voMuted);
    return this.voMuted;
  }

  public setMuted(mute: boolean): void {
    this.setMusicMuted(mute);
    this.setSfxMuted(mute);
    this.setVoMuted(mute);
  }

  public setMode(mode: LightingMode): void {
    if (this.currentMode === mode) return;
    this.currentMode = mode;
    this.syncBgmVolume();
  }

  public setMusicState(
    mode: LightingMode,
    onCoasterRamp: boolean,
    comboCount: number,
    parkStatus: ParkStatus,
    isBoarding: boolean
  ): void {
    const key = `${mode}|${onCoasterRamp ? 1 : 0}|${comboCount >= 2 ? 1 : 0}|${parkStatus}|${isBoarding ? 1 : 0}`;
    if (key === this.lastMusicStateKey) return;
    this.lastMusicStateKey = key;
    this.setMode(mode);
    this.musicEngine.setState(mode, onCoasterRamp, comboCount, parkStatus, isBoarding);
  }

  public toggleMute(): boolean {
    const next = !this.isMuted();
    this.setMuted(next);
    return next;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.ambienceAudio && this.ambienceAudio.paused && !this.musicMuted) {
        void this.ambienceAudio.play().catch(() => {});
      }
      return;
    }
    this.unlocked = true;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      this.ctx = new AudioCtx();

      // Master compressor/limiter prevents clipping or distortion during busy multiball moments
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-10, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.14, this.ctx.currentTime);
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.84;
      this.masterGain.connect(this.compressor);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.musicMuted ? 0 : 0.78;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxMuted ? 0 : 1.0;
      this.sfxGain.connect(this.masterGain);

      // Dedicated Voiceover bus directly into compressor so VO cuts cleanly over music & SFX
      this.voGain = this.ctx.createGain();
      this.voGain.gain.value = this.voMuted ? 0 : 1.18;
      this.voGain.connect(this.compressor);

      this.musicEngine.init(this.ctx, this.bgmGain, this.musicMuted);
      this.preloadSfx();
    }

    this.startBgm();
  }

  private startBgm(): void {
    if (this.bgmStarted) return;
    this.bgmStarted = true;
    try {
      this.musicEngine.start();

      const ambience = new Audio('assets/audio/park_joy_laughter.mp3');
      ambience.loop = true;
      ambience.volume = 0.32;
      ambience.muted = this.musicMuted;
      this.ambienceAudio = ambience;
      void ambience.play().catch(() => {
        // Will retry on next gesture
      });
    } catch {
      // Ignore if audio unsupported
    }
  }

  private preloadSfx(): void {
    if (!this.ctx) return;
    for (const [name, url] of Object.entries(SFX_FILES) as Array<[SfxName, string | undefined]>) {
      if (!url) continue;
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf && this.ctx ? this.ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) this.sfxBuffers.set(name, decoded);
        })
        .catch(() => {
          // Non-fatal if individual SFX fails in headless tests
        });
    }
  }

  private playSynthCue(name: 'queue_board' | 'tycoon_buy', volume: number): void {
    if (!this.ctx || !this.sfxGain) return;
    try {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      const notes =
        name === 'queue_board'
          ? [659.25, 880.0] // friendly E5 -> A5 theme-park boarding chime
          : [587.33, 739.99, 880.0, 1174.66]; // celebratory D-major cash-register/upgrade fanfare
      const step = name === 'queue_board' ? 0.085 : 0.065;
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + idx * step;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = name === 'queue_board' ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(volume * (name === 'queue_board' ? 0.28 : 0.24), t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t + (name === 'queue_board' ? 0.28 : 0.34));
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.36);
      });
    } catch {
      // Ignore synth errors
    }
  }

  private playSynthCountdown(name: 'countdown_3' | 'countdown_2' | 'countdown_1' | 'countdown_go', volume: number): void {
    if (!this.ctx || !this.sfxGain) return;
    try {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const now = this.ctx.currentTime;
      const gain = this.ctx.createGain();
      gain.connect(this.sfxGain);

      if (name === 'countdown_go') {
        // Celebratory rising theme-park brass/calliope chord fanfare
        const freqs = [523.25, 1046.5, 1318.5, 1567.98];
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(volume * 0.38, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        for (const f of freqs) {
          const osc = this.ctx.createOscillator();
          osc.type = f < 600 ? 'triangle' : 'sawtooth';
          osc.frequency.setValueAtTime(f * 0.98, now);
          osc.frequency.exponentialRampToValueAtTime(f, now + 0.06);
          const subGain = this.ctx.createGain();
          subGain.gain.value = f < 600 ? 0.32 : 0.18;
          osc.connect(subGain);
          subGain.connect(gain);
          osc.start(now);
          osc.stop(now + 0.75);
        }
        return;
      }

      // Rising pitch for 3 -> 2 -> 1 (C5 -> E5 -> G5) with warm bell harmonic
      const baseFreq = name === 'countdown_3' ? 523.25 : name === 'countdown_2' ? 659.25 : 783.99;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume * 0.4, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(baseFreq, now);
      osc1.connect(gain);
      osc1.start(now);
      osc1.stop(now + 0.36);

      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(baseFreq * 2, now);
      const harmGain = this.ctx.createGain();
      harmGain.gain.value = 0.25;
      osc2.connect(harmGain);
      harmGain.connect(gain);
      osc2.start(now);
      osc2.stop(now + 0.36);
    } catch {
      // Ignore audio synthesis errors
    }
  }

  private noiseBuffer: AudioBuffer | null = null;

  private getNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const sampleRate = this.ctx.sampleRate || 44100;
    const len = Math.floor(sampleRate * 1.6);
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    // Slightly pink-tilted white noise for richer mechanical track rumble & wind rush
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.45));
    }
    this.noiseBuffer = buf;
    return buf;
  }

  /**
   * Rich synthesized Roller Coaster Roar SFX:
   * 1) Deep steel track rumble with rail-joint LFO rattle
   * 2) High-speed rushing wind bandpass noise sweep
   * 3) Doppler-like pitched coaster train resonance whoosh
   * Routed through sfxGain so it cleanly respects the independent SFX mute toggle.
   */
  private playCoasterRoar(volume: number): void {
    if (!this.ctx || !this.sfxGain) return;
    try {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const dur = 1.25;
      const vol = Math.min(1.0, Math.max(0.15, volume));

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(vol * 0.72, now + 0.16);
      master.gain.setValueAtTime(vol * 0.68, now + 0.48);
      master.gain.exponentialRampToValueAtTime(0.001, now + dur);
      master.connect(this.sfxGain);

      const noiseBuf = this.getNoiseBuffer();

      // Layer 1: Deep steel track rumble + rail-joint flutter (LFO modulated)
      if (noiseBuf) {
        const rumbleSrc = ctx.createBufferSource();
        rumbleSrc.buffer = noiseBuf;
        rumbleSrc.loop = true;

        const rumbleFilter = ctx.createBiquadFilter();
        rumbleFilter.type = 'lowpass';
        rumbleFilter.frequency.setValueAtTime(110, now);
        rumbleFilter.frequency.exponentialRampToValueAtTime(240, now + 0.42);
        rumbleFilter.frequency.exponentialRampToValueAtTime(85, now + dur);
        rumbleFilter.Q.value = 3.2;

        const rumbleGain = ctx.createGain();
        rumbleGain.gain.value = 0.85;

        // Rail-joint rhythmic rattle (16Hz -> 24Hz -> 13Hz)
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(16, now);
        lfo.frequency.linearRampToValueAtTime(24, now + 0.45);
        lfo.frequency.linearRampToValueAtTime(12, now + dur);
        const lfoDepth = ctx.createGain();
        lfoDepth.gain.value = 0.24;
        lfo.connect(lfoDepth);
        lfoDepth.connect(rumbleGain.gain);

        rumbleSrc.connect(rumbleFilter);
        rumbleFilter.connect(rumbleGain);
        rumbleGain.connect(master);

        rumbleSrc.start(now);
        rumbleSrc.stop(now + dur + 0.05);
        lfo.start(now);
        lfo.stop(now + dur + 0.05);

        // Layer 2: Rushing wind / air whoosh (bandpass sweep)
        const windSrc = ctx.createBufferSource();
        windSrc.buffer = noiseBuf;
        windSrc.loop = true;

        const windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.setValueAtTime(340, now);
        windFilter.frequency.exponentialRampToValueAtTime(1650, now + 0.44);
        windFilter.frequency.exponentialRampToValueAtTime(420, now + dur);
        windFilter.Q.value = 1.65;

        const windGain = ctx.createGain();
        windGain.gain.setValueAtTime(0.001, now);
        windGain.gain.linearRampToValueAtTime(0.62, now + 0.36);
        windGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        windSrc.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(master);

        windSrc.start(now);
        windSrc.stop(now + dur + 0.05);
      }

      // Layer 3: Doppler-like coaster train metallic track resonance whoosh
      const dopplerFilter = ctx.createBiquadFilter();
      dopplerFilter.type = 'bandpass';
      dopplerFilter.frequency.setValueAtTime(260, now);
      dopplerFilter.frequency.exponentialRampToValueAtTime(540, now + 0.38);
      dopplerFilter.frequency.exponentialRampToValueAtTime(180, now + dur);
      dopplerFilter.Q.value = 2.4;

      const dopplerGain = ctx.createGain();
      dopplerGain.gain.setValueAtTime(0.001, now);
      dopplerGain.gain.linearRampToValueAtTime(0.32, now + 0.25);
      dopplerGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.92);

      dopplerFilter.connect(dopplerGain);
      dopplerGain.connect(master);

      const jitter = 0.96 + Math.random() * 0.08;
      const oscConfigs: Array<{ type: OscillatorType; start: number; peak: number; end: number }> = [
        { type: 'sawtooth', start: 92 * jitter, peak: 158 * jitter, end: 68 * jitter },
        { type: 'triangle', start: 138 * jitter, peak: 224 * jitter, end: 98 * jitter },
      ];
      for (const cfg of oscConfigs) {
        const osc = ctx.createOscillator();
        osc.type = cfg.type;
        osc.frequency.setValueAtTime(cfg.start, now);
        osc.frequency.exponentialRampToValueAtTime(cfg.peak, now + 0.38);
        osc.frequency.exponentialRampToValueAtTime(cfg.end, now + dur);
        osc.connect(dopplerFilter);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      }
    } catch {
      // Ignore WebAudio synthesis errors
    }
  }

  private playEasterEggChime(volume: number): void {
    if (!this.ctx || !this.sfxGain) return;
    try {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const ctx = this.ctx;
      const now = ctx.currentTime;
      // Sparkling Googie secret discovery arpeggio (C5 -> E5 -> G5 -> B5 -> D6 -> G6)
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
      notes.forEach((freq, i) => {
        const t = now + i * 0.068;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(volume * 0.32, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    } catch {
      // Ignore synth errors
    }
  }

  public play(name: SfxName, volume = 0.7, pitchJitter = 0.05): void {
    if (this.sfxMuted || !this.ctx || !this.sfxGain) return;
    if (
      name === 'countdown_3' ||
      name === 'countdown_2' ||
      name === 'countdown_1' ||
      name === 'countdown_go'
    ) {
      this.playSynthCountdown(name, volume);
      return;
    }
    if (name === 'queue_board' || name === 'tycoon_buy') {
      this.playSynthCue(name, volume);
      return;
    }
    if (name === 'easter_egg') {
      this.playEasterEggChime(volume);
      return;
    }

    const now = performance.now();
    const minGap =
      name === 'spinner'
        ? 55
        : name === 'ball_clack'
        ? 60
        : name === 'flipper_hit'
        ? 75
        : name === 'bumper'
        ? 65
        : name === 'coaster_chain_tick'
        ? 95
        : name === 'coaster_roar'
        ? 520
        : name === 'coaster_track_rush' || name === 'water_rush'
        ? 450
        : 35;
    const prev = this.lastPlayed.get(name) ?? 0;
    if (now - prev < minGap) return;
    this.lastPlayed.set(name, now);

    if (name === 'coaster_roar') {
      this.playCoasterRoar(volume);
      return;
    }

    const buf = this.sfxBuffers.get(name);
    if (!buf) return;
    if (this.activeSfxVoices >= this.maxSfxVoices) return;

    try {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchJitter;

      const gain = this.ctx.createGain();
      gain.gain.value = Math.min(1.0, Math.max(0.0, volume));
      src.connect(gain);
      gain.connect(this.sfxGain);
      this.activeSfxVoices++;
      src.onended = () => {
        this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
        try {
          src.disconnect();
          gain.disconnect();
        } catch {
          // Ignore already disconnected nodes
        }
      };
      src.start(0);
    } catch {
      // Ignore audio scheduling errors
    }
  }
}
