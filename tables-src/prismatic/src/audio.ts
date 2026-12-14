export type AnnouncerTone = 'hype' | 'oracle' | 'briefer';

export type VoiceClipKey =
  | 'welcome'
  | 'skill_shot'
  | 'skill_shot_2'
  | 'super_skill'
  | 'auto_launch'
  | 'vault_open'
  | 'ball_locked'
  | 'multiball'
  | 'jackpot'
  | 'jackpot_2'
  | 'ball_saved'
  | 'side_lane_save'
  | 'wizard_mode'
  | 'wizard_jackpot'
  | 'wizard_complete'
  | 'mode_transition'
  | 'game_over'
  | 'mode_prism_rush'
  | 'mode_vault_heist'
  | 'mode_crystal_cavern'
  | 'mode_neon_overdrive'
  | 'mode_cyber_grid'
  | 'mode_prismatic_source'
  | 'meteor_storm'
  | 'extra_ball'
  | 'mouth_open'
  | 'mouth_jackpot'
  | 'ramp_1'
  | 'ramp_2'
  | 'ramp_3'
  | 'ramp_4'
  | 'ramp_mb_3_left'
  | 'ramp_mb_2_left'
  | 'ramp_mb_1_left'
  | 'ramp_easter_5'
  | 'ramp_easter_10'
  | 'ramp_easter_15'
  | 'mission_start'
  | 'mission_spectrum_frenzy'
  | 'mission_crystal_hurryup'
  | 'mission_ramp_rush'
  | 'mission_guardian'
  | 'mission_portal'
  | 'secret_clue'
  | 'video_mode'
  | 'tilt';

const VOICE_CLIP_URLS: Record<VoiceClipKey, string> = {
  welcome: 'assets/audio/vo_welcome.mp3',
  skill_shot: 'assets/audio/vo_skill_shot.mp3',
  skill_shot_2: 'assets/audio/vo_skill_shot_2.mp3',
  super_skill: 'assets/audio/vo_super_skill.mp3',
  auto_launch: 'assets/audio/vo_auto_launch.mp3',
  vault_open: 'assets/audio/vo_vault_open.mp3',
  ball_locked: 'assets/audio/vo_ball_locked.mp3',
  multiball: 'assets/audio/vo_multiball.mp3',
  jackpot: 'assets/audio/vo_jackpot.mp3',
  jackpot_2: 'assets/audio/vo_jackpot_2.mp3',
  ball_saved: 'assets/audio/vo_ball_saved.mp3',
  side_lane_save: 'assets/audio/vo_side_lane_save.mp3',
  wizard_mode: 'assets/audio/vo_wizard_mode.mp3',
  wizard_jackpot: 'assets/audio/vo_wizard_jackpot.mp3',
  wizard_complete: 'assets/audio/vo_wizard_complete.mp3',
  mode_transition: 'assets/audio/vo_mode_transition.mp3',
  game_over: 'assets/audio/vo_game_over.mp3',
  mode_prism_rush: 'assets/audio/vo_mode_prism_rush.mp3',
  mode_vault_heist: 'assets/audio/vo_mode_vault_heist.mp3',
  mode_crystal_cavern: 'assets/audio/vo_mode_crystal_cavern.mp3',
  mode_neon_overdrive: 'assets/audio/vo_mode_neon_overdrive.mp3',
  mode_cyber_grid: 'assets/audio/vo_mode_cyber_grid.mp3',
  mode_prismatic_source: 'assets/audio/vo_mode_prismatic_source.mp3',
  meteor_storm: 'assets/audio/vo_meteor_storm.mp3',
  extra_ball: 'assets/audio/vo_extra_ball.mp3',
  mouth_open: 'assets/audio/vo_mouth_open.mp3',
  mouth_jackpot: 'assets/audio/vo_mouth_jackpot.mp3',
  ramp_1: 'assets/audio/vo_ramp_1.mp3',
  ramp_2: 'assets/audio/vo_ramp_2.mp3',
  ramp_3: 'assets/audio/vo_ramp_3.mp3',
  ramp_4: 'assets/audio/vo_ramp_4.mp3',
  ramp_mb_3_left: 'assets/audio/vo_ramp_mb_3_left.mp3',
  ramp_mb_2_left: 'assets/audio/vo_ramp_mb_2_left.mp3',
  ramp_mb_1_left: 'assets/audio/vo_ramp_mb_1_left.mp3',
  ramp_easter_5: 'assets/audio/vo_ramp_easter_5.mp3',
  ramp_easter_10: 'assets/audio/vo_ramp_easter_10.mp3',
  ramp_easter_15: 'assets/audio/vo_ramp_easter_15.mp3',
  mission_start: 'assets/audio/vo_mission_start.mp3',
  mission_spectrum_frenzy: 'assets/audio/vo_mission_spectrum_frenzy.mp3',
  mission_crystal_hurryup: 'assets/audio/vo_mission_crystal_hurryup.mp3',
  mission_ramp_rush: 'assets/audio/vo_mission_ramp_rush.mp3',
  mission_guardian: 'assets/audio/vo_mission_guardian.mp3',
  mission_portal: 'assets/audio/vo_mission_portal.mp3',
  secret_clue: 'assets/audio/vo_secret_clue.mp3',
  video_mode: 'assets/audio/vo_video_mode.mp3',
  tilt: 'assets/audio/vo_tilt.mp3',
};

export type BonusFanfareTier = 'combo' | 'multiplier' | 'major' | 'matrix';

/**
 * Original procedural Web Audio ambient soundtrack blending 1970s retro-futuristic
 * rock/synthwave pads, warm analog bass pulses, and subtle prismatic arpeggios.
 */
class PrismaticAmbientSynth {
  private ctx: AudioContext;
  private masterGain: GainNode;
  private padFilter: BiquadFilterNode;
  private padLfo: OscillatorNode | null = null;
  private padLfoGain: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private padGains: GainNode[] = [];
  private schedulerId: number | null = null;
  private running = false;
  private stepIndex = 0;
  private chordIndex = 0;
  private baseVolume = 0.22;
  private duckScale = 1.0;

  // Lush 1970s retro-futuristic Lydian/synthwave progression: Em9 -> Cmaj9 -> Gmaj7 -> D6/9
  private readonly chords: number[][] = [
    [164.81, 246.94, 293.66, 369.99, 493.88], // Em9
    [130.81, 196.0, 246.94, 293.66, 392.0],   // Cmaj9
    [196.0, 246.94, 293.66, 369.99, 440.0],   // Gmaj7(9)
    [146.83, 220.0, 246.94, 329.63, 369.99],  // D6/9
  ];
  private readonly bassRoots: number[] = [82.41, 65.41, 98.0, 73.42]; // E2, C2, G2, D2
  private readonly arpPatterns: number[][] = [
    [0, 2, 4, 3, 1, 4, 2, 3],
    [0, 1, 3, 4, 2, 4, 3, 1],
    [4, 2, 3, 1, 4, 3, 2, 0],
    [0, 2, 3, 4, 3, 2, 1, 4],
  ];

  constructor(ctx: AudioContext, destination: AudioNode, reverbSend: AudioNode | null) {
    this.ctx = ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(destination);

    // Warm analog low-pass filter for the 1970s synthwave pad bed
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 720;
    this.padFilter.Q.value = 1.4;
    this.padFilter.connect(this.masterGain);

    if (reverbSend) {
      const wetSend = ctx.createGain();
      wetSend.gain.value = 0.24;
      this.masterGain.connect(wetSend);
      wetSend.connect(reverbSend);
    }
  }

  public setBaseVolume(normalized: number): void {
    const clamped = Math.max(0, Math.min(1, normalized));
    this.baseVolume = clamped * 0.26;
    this.applyGainSmooth(0.18);
  }

  public setDuckScale(scale: number, rampSec = 0.22): void {
    this.duckScale = Math.max(0.15, Math.min(1, scale));
    this.applyGainSmooth(rampSec);
  }

  private applyGainSmooth(rampSec: number): void {
    if (!this.running) return;
    const now = this.ctx.currentTime;
    const target = Math.max(0.0001, this.baseVolume * this.duckScale);
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(target, now + rampSec);
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    const now = this.ctx.currentTime;

    // Slow cosmic filter sweep LFO (0.08 Hz)
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.085;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(this.padFilter.frequency);
    lfo.start(now);
    this.padLfo = lfo;
    this.padLfoGain = lfoGain;

    // 4-voice warm detuned analog pad
    const initChord = this.chords[this.chordIndex];
    this.padOscs = [];
    this.padGains = [];
    for (let i = 0; i < 4; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(initChord[i], now);
      osc.detune.setValueAtTime((i - 1.5) * 6.5, now);
      g.gain.value = i === 0 ? 0.14 : 0.1;
      osc.connect(g);
      g.connect(this.padFilter);
      osc.start(now);
      this.padOscs.push(osc);
      this.padGains.push(g);
    }

    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(0.0001, now);
    this.masterGain.gain.linearRampToValueAtTime(
      Math.max(0.0001, this.baseVolume * this.duckScale),
      now + 1.1
    );

    // 108 BPM eighth-note pulse (~277.8ms per step)
    const stepMs = 278;
    this.schedulerId = window.setInterval(() => this.onStep(), stepMs);
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);

    const stopAt = now + 0.28;
    for (const osc of this.padOscs) {
      try {
        osc.stop(stopAt);
      } catch {
        // already stopped
      }
    }
    this.padOscs = [];
    this.padGains = [];
    if (this.padLfo) {
      try {
        this.padLfo.stop(stopAt);
      } catch {
        // already stopped
      }
      this.padLfo = null;
      this.padLfoGain = null;
    }
  }

  private onStep(): void {
    if (!this.running || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const stepInBar = this.stepIndex % 16;

    // Glide warm pads smoothly on every 2-bar chord change (16 steps)
    if (stepInBar === 0) {
      this.chordIndex = Math.floor(this.stepIndex / 16) % this.chords.length;
      const chord = this.chords[this.chordIndex];
      for (let i = 0; i < this.padOscs.length; i++) {
        this.padOscs[i].frequency.setTargetAtTime(chord[i], now, 0.32);
      }
    }

    // 1. Warm analog bass pulse (classic 1970s rock-synth pulsing groove on 8th beats)
    const bassAccent = stepInBar % 4 === 0 ? 1.0 : stepInBar % 2 === 0 ? 0.68 : 0.44;
    const bassFreq = this.bassRoots[this.chordIndex] * (stepInBar === 14 ? 1.5 : 1.0);
    const bassOsc = this.ctx.createOscillator();
    const bassFilter = this.ctx.createBiquadFilter();
    const bassGain = this.ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(bassFreq, now);
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(260 + bassAccent * 220, now);
    bassFilter.frequency.exponentialRampToValueAtTime(140, now + 0.2);
    bassGain.gain.setValueAtTime(0.001, now);
    bassGain.gain.linearRampToValueAtTime(0.2 * bassAccent, now + 0.015);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    bassOsc.connect(bassFilter);
    bassFilter.connect(bassGain);
    bassGain.connect(this.masterGain);
    bassOsc.start(now);
    bassOsc.stop(now + 0.25);

    // 2. Subtle prismatic arpeggio sparkle (plays on airy syncopated steps so mix stays open)
    if (stepInBar % 2 === 0 || stepInBar === 7 || stepInBar === 15) {
      const chord = this.chords[this.chordIndex];
      const pat = this.arpPatterns[this.chordIndex];
      const noteIdx = pat[(stepInBar >> 1) % pat.length];
      const octaveBoost = stepInBar === 7 || stepInBar === 15 ? 4 : 2;
      const arpFreq = chord[noteIdx] * octaveBoost;

      const arpOsc = this.ctx.createOscillator();
      const arpGain = this.ctx.createGain();
      arpOsc.type = 'triangle';
      arpOsc.frequency.setValueAtTime(arpFreq, now);
      arpGain.gain.setValueAtTime(0.001, now);
      arpGain.gain.linearRampToValueAtTime(0.068, now + 0.014);
      arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      if (typeof this.ctx.createStereoPanner === 'function') {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = ((stepInBar % 4) - 1.5) * 0.26;
        arpOsc.connect(arpGain);
        arpGain.connect(panner);
        panner.connect(this.masterGain);
      } else {
        arpOsc.connect(arpGain);
        arpGain.connect(this.masterGain);
      }

      arpOsc.start(now);
      arpOsc.stop(now + 0.36);
    }

    this.stepIndex += 1;
  }
}

export class PrismAudioEngine {
  private ctx: AudioContext | null = null;
  private ambientSynth: PrismaticAmbientSynth | null = null;
  private sfxBus: GainNode | null = null;
  private sfxCompressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private bgmStarted = false;
  private sfxEnabled = true;
  private bgmEnabled = true;
  private voiceEnabled = true;
  private ambientVolume = 0.72;
  private lastVoiceTime = 0;
  private lastRailStrikeTime = 0;

  // Warm room reverb bus for natural human voiceovers & crystalline tails (zero robotic/synthetic TTS)
  private voiceDryGain: GainNode | null = null;
  private voiceWetGain: GainNode | null = null;
  private voiceReverb: ConvolverNode | null = null;
  private voiceBuffers = new Map<VoiceClipKey, AudioBuffer>();
  private voiceLoading = new Set<VoiceClipKey>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceEl: HTMLAudioElement | null = null;
  private bgmDuckTimer: number | null = null;

  // Melancholic retro-futuristic game-over ending music cue
  private readonly gameOverThemeUrl = 'assets/audio/game_over_theme.mp3';
  private gameOverBuffer: AudioBuffer | null = null;
  private gameOverLoading = false;
  private gameOverSource: AudioBufferSourceNode | null = null;
  private gameOverGain: GainNode | null = null;
  private gameOverEl: HTMLAudioElement | null = null;
  private inGameOverMusic = false;
  private gameOverDuckScale = 1.0;

  constructor() {
    // Strictly studio-recorded human voiceover clips (no synthetic browser speechSynthesis)
  }

  private getSfxOut(): AudioNode {
    return this.sfxBus ?? (this.ctx ? this.ctx.destination : (null as unknown as AudioNode));
  }

  private setupAudioBuses(): void {
    if (!this.ctx || this.voiceDryGain) return;

    // 1. Master SFX compressor bus so crisp modern arcade hits never clip or muddy the mix
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 16;
    comp.ratio.value = 5.0;
    comp.attack.value = 0.002;
    comp.release.value = 0.14;
    comp.connect(this.ctx.destination);

    const sfxMaster = this.ctx.createGain();
    sfxMaster.gain.value = 0.85;
    sfxMaster.connect(comp);
    this.sfxCompressor = comp;
    this.sfxBus = sfxMaster;

    // 2. Shared short white-noise buffer for crisp solenoid clicks & metallic rail transients
    const sr = this.ctx.sampleRate;
    const noiseLen = Math.floor(sr * 0.18);
    const nBuf = this.ctx.createBuffer(1, noiseLen, sr);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = nBuf;

    // 3. Warm room reverb bus for natural human voiceovers & ambient shimmer
    const dry = this.ctx.createGain();
    dry.gain.value = 0.96;
    dry.connect(this.ctx.destination);

    const len = Math.floor(sr * 0.48);
    const impulse = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, 2.8);
        const white = (Math.random() * 2 - 1) * env;
        prev = prev * 0.72 + white * 0.28;
        data[i] = prev * 0.35;
      }
    }

    const reverb = this.ctx.createConvolver();
    reverb.buffer = impulse;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.16;
    reverb.connect(wet);
    wet.connect(this.ctx.destination);

    this.voiceDryGain = dry;
    this.voiceWetGain = wet;
    this.voiceReverb = reverb;

    // 4. Original procedural retro-futuristic ambient soundtrack
    this.ambientSynth = new PrismaticAmbientSynth(this.ctx, this.ctx.destination, reverb);
    this.ambientSynth.setBaseVolume(this.ambientVolume);
  }

  private preloadVoiceClip(key: VoiceClipKey): void {
    if (!this.ctx || this.voiceBuffers.has(key) || this.voiceLoading.has(key)) return;
    const url = VOICE_CLIP_URLS[key];
    if (!url) return;
    this.voiceLoading.add(key);
    fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP'))))
      .then((arr) => (this.ctx ? this.ctx.decodeAudioData(arr) : Promise.reject(new Error('no ctx'))))
      .then((buf) => {
        this.voiceBuffers.set(key, buf);
      })
      .catch(() => {
        // Silent ignore; HTMLAudioElement fallback handles playback if fetch/decode fails
      })
      .finally(() => {
        this.voiceLoading.delete(key);
      });
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.setupAudioBuses();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    // Preload core human voiceover clips after user gesture
    if (this.ctx) {
      ([
        'welcome',
        'skill_shot',
        'skill_shot_2',
        'super_skill',
        'auto_launch',
        'vault_open',
        'ball_locked',
        'ball_saved',
        'game_over',
        'multiball',
        'jackpot',
        'jackpot_2',
        'side_lane_save',
        'wizard_mode',
        'wizard_jackpot',
        'wizard_complete',
        'mode_transition',
        'extra_ball',
        'mouth_open',
        'mouth_jackpot',
        'ramp_1',
        'ramp_2',
        'ramp_3',
        'ramp_4',
        'ramp_mb_3_left',
        'ramp_mb_2_left',
        'ramp_mb_1_left',
        'ramp_easter_5',
        'ramp_easter_10',
        'ramp_easter_15',
        'mission_start',
        'mission_spectrum_frenzy',
        'mission_crystal_hurryup',
        'mission_ramp_rush',
        'mission_guardian',
        'mission_portal',
        'secret_clue',
        'video_mode',
        'tilt',
      ] as VoiceClipKey[]).forEach((k) => this.preloadVoiceClip(k));
      this.preloadGameOverTheme();
    }
    if (this.bgmEnabled && !this.bgmStarted && !this.inGameOverMusic && this.ambientSynth) {
      this.ambientSynth.start();
      this.bgmStarted = true;
    }
  }

  private preloadGameOverTheme(): void {
    if (!this.ctx || this.gameOverBuffer || this.gameOverLoading) return;
    this.gameOverLoading = true;
    fetch(this.gameOverThemeUrl)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP'))))
      .then((arr) => (this.ctx ? this.ctx.decodeAudioData(arr) : Promise.reject(new Error('no ctx'))))
      .then((buf) => {
        this.gameOverBuffer = buf;
      })
      .catch(() => {
        // HTMLAudioElement fallback handles playback if fetch/decode fails
      })
      .finally(() => {
        this.gameOverLoading = false;
      });
  }

  private getGameOverTargetGain(): number {
    return Math.max(0.0001, this.ambientVolume * 0.48 * this.gameOverDuckScale);
  }

  private playGameOverThemeTrack(): void {
    this.stopGameOverTrackOnly(0.08);
    if (!this.bgmEnabled) return;

    if (this.ctx && this.gameOverBuffer) {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      src.buffer = this.gameOverBuffer;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(this.getGameOverTargetGain(), now + 0.65);

      // Gentle tail fade near the end of the ~29s cue
      const dur = this.gameOverBuffer.duration;
      if (dur > 3.5) {
        gain.gain.setValueAtTime(this.getGameOverTargetGain(), now + dur - 2.4);
        gain.gain.linearRampToValueAtTime(0.0001, now + dur);
      }

      src.connect(gain);
      gain.connect(this.ctx.destination);
      if (this.voiceReverb) {
        const wet = this.ctx.createGain();
        wet.gain.value = 0.14;
        gain.connect(wet);
        wet.connect(this.voiceReverb);
      }
      src.onended = () => {
        if (this.gameOverSource === src) {
          this.gameOverSource = null;
          this.gameOverGain = null;
        }
      };
      src.start(now);
      this.gameOverSource = src;
      this.gameOverGain = gain;
      return;
    }

    // HTMLAudioElement fallback if buffer has not finished decoding yet
    try {
      const el = new Audio(this.gameOverThemeUrl);
      el.volume = Math.max(0, Math.min(1, this.ambientVolume * 0.55 * this.gameOverDuckScale));
      el.onended = () => {
        if (this.gameOverEl === el) {
          this.gameOverEl = null;
        }
      };
      this.gameOverEl = el;
      el.play().catch(() => {});
    } catch {
      // ignore autoplay block
    }
  }

  private stopGameOverTrackOnly(fadeSec = 0.28): void {
    if (this.gameOverSource && this.ctx) {
      const src = this.gameOverSource;
      const gain = this.gameOverGain;
      this.gameOverSource = null;
      this.gameOverGain = null;
      const now = this.ctx.currentTime;
      if (gain) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      }
      try {
        src.stop(now + fadeSec + 0.03);
      } catch {
        // already stopped
      }
    }
    if (this.gameOverEl) {
      try {
        this.gameOverEl.pause();
        this.gameOverEl.currentTime = 0;
      } catch {
        // ignore
      }
      this.gameOverEl = null;
    }
  }

  /** Stops the melancholic game-over cue and smoothly restores gameplay BGM on new game */
  public stopGameOverMusic(resumeGameplayBgm = true): void {
    this.inGameOverMusic = false;
    this.gameOverDuckScale = 1.0;
    this.stopGameOverTrackOnly(0.32);
    if (resumeGameplayBgm && this.bgmEnabled && this.ambientSynth && !this.bgmStarted) {
      this.ambientSynth.start();
      this.bgmStarted = true;
    }
  }

  public setOptions(opts: {
    sfxEnabled?: boolean;
    bgmEnabled?: boolean;
    voiceEnabled?: boolean;
    ambientVolume?: number;
  }): void {
    if (typeof opts.sfxEnabled === 'boolean') this.sfxEnabled = opts.sfxEnabled;
    if (typeof opts.voiceEnabled === 'boolean') this.voiceEnabled = opts.voiceEnabled;
    if (typeof opts.ambientVolume === 'number' && Number.isFinite(opts.ambientVolume)) {
      this.ambientVolume = Math.max(0, Math.min(1, opts.ambientVolume));
      this.ambientSynth?.setBaseVolume(this.ambientVolume);
      if (this.gameOverGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.gameOverGain.gain.cancelScheduledValues(now);
        this.gameOverGain.gain.setValueAtTime(Math.max(0.0001, this.gameOverGain.gain.value), now);
        this.gameOverGain.gain.linearRampToValueAtTime(this.getGameOverTargetGain(), now + 0.16);
      }
      if (this.gameOverEl) {
        this.gameOverEl.volume = Math.max(0, Math.min(1, this.ambientVolume * 0.55 * this.gameOverDuckScale));
      }
    }
    if (typeof opts.bgmEnabled === 'boolean') {
      this.bgmEnabled = opts.bgmEnabled;
      if (!this.bgmEnabled) {
        this.ambientSynth?.stop();
        this.bgmStarted = false;
        this.stopGameOverTrackOnly(0.2);
      } else if (this.inGameOverMusic) {
        this.playGameOverThemeTrack();
      } else if (this.ambientSynth) {
        this.ambientSynth.start();
        this.bgmStarted = true;
      }
    }
  }

  public getAmbientVolume(): number {
    return this.ambientVolume;
  }

  private duckBgm(durationMs: number): void {
    if (!this.bgmEnabled) return;
    if (this.ambientSynth && this.bgmStarted) {
      this.ambientSynth.setDuckScale(0.32, 0.14);
    }
    if (this.inGameOverMusic) {
      this.gameOverDuckScale = 0.52;
      if (this.gameOverGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.gameOverGain.gain.cancelScheduledValues(now);
        this.gameOverGain.gain.setValueAtTime(Math.max(0.0001, this.gameOverGain.gain.value), now);
        this.gameOverGain.gain.linearRampToValueAtTime(this.getGameOverTargetGain(), now + 0.16);
      }
      if (this.gameOverEl) {
        this.gameOverEl.volume = Math.max(0, Math.min(1, this.ambientVolume * 0.55 * this.gameOverDuckScale));
      }
    }
    if (this.bgmDuckTimer !== null) {
      window.clearTimeout(this.bgmDuckTimer);
    }
    this.bgmDuckTimer = window.setTimeout(() => {
      if (this.ambientSynth && this.bgmStarted) {
        this.ambientSynth.setDuckScale(1.0, 0.45);
      }
      if (this.inGameOverMusic) {
        this.gameOverDuckScale = 1.0;
        if (this.gameOverGain && this.ctx) {
          const now = this.ctx.currentTime;
          this.gameOverGain.gain.cancelScheduledValues(now);
          this.gameOverGain.gain.setValueAtTime(Math.max(0.0001, this.gameOverGain.gain.value), now);
          this.gameOverGain.gain.linearRampToValueAtTime(this.getGameOverTargetGain(), now + 0.45);
        }
        if (this.gameOverEl) {
          this.gameOverEl.volume = Math.max(0, Math.min(1, this.ambientVolume * 0.55 * this.gameOverDuckScale));
        }
      }
      this.bgmDuckTimer = null;
    }, Math.max(900, durationMs));
  }

  /**
   * Crisp lower-playfield pop-up target SFX:
   * - Hit 1: Electromagnetic solenoid snap + bright harmonic chime/ping scaled by target & momentum
   * - Hit 2 (final): Solenoid disengage clack + crystalline shatter-pop & power-down sweep
   */
  public playPopTargetHit(
    targetIndex: number,
    isFinalHit: boolean,
    momentum = 1,
    panX = 0
  ): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();

    let dest: AudioNode = out;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.65, Math.min(0.65, panX));
      panner.connect(out);
      dest = panner;
    }

    // 1. Crisp electromagnetic solenoid snap (fast coil punch + metallic contact transient)
    const coil = this.ctx.createOscillator();
    const coilGain = this.ctx.createGain();
    coil.type = 'triangle';
    coil.frequency.setValueAtTime(isFinalHit ? 420 : 350, now);
    coil.frequency.exponentialRampToValueAtTime(isFinalHit ? 78 : 96, now + 0.048);
    coilGain.gain.setValueAtTime(isFinalHit ? 0.34 : 0.28, now);
    coilGain.gain.exponentialRampToValueAtTime(0.001, now + 0.056);
    coil.connect(coilGain);
    coilGain.connect(dest);
    coil.start(now);
    coil.stop(now + 0.06);

    if (this.noiseBuffer) {
      const snapNoise = this.ctx.createBufferSource();
      snapNoise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isFinalHit ? 3400 : 2850, now);
      bp.Q.value = 3.2;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(isFinalHit ? 0.28 : 0.22, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
      snapNoise.connect(bp);
      bp.connect(nGain);
      nGain.connect(dest);
      snapNoise.start(now);
      snapNoise.stop(now + 0.028);
    }

    const scale = [783.99, 987.77, 1174.66, 1567.98]; // G5, B5, D6, G6
    const baseFreq = scale[Math.abs(targetIndex) % scale.length] * (1 + Math.min(momentum, 4) * 0.045);

    if (!isFinalHit) {
      // 2a. Bright harmonic chime + octave shimmer overtone on 1st hit
      [1, 1.5, 2.0].forEach((mult, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        const t = now + i * 0.016;
        osc.frequency.setValueAtTime(baseFreq * mult, t);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * mult * 1.018, t + 0.14);
        g.gain.setValueAtTime(i === 0 ? 0.19 : 0.095, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + (i === 0 ? 0.22 : 0.16));
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    } else {
      // 2b. Distinct power-down sweep + crystalline shatter-pop when disappearing on 2nd hit
      const dropSweep = this.ctx.createOscillator();
      const dropFilter = this.ctx.createBiquadFilter();
      const dropGain = this.ctx.createGain();
      dropSweep.type = 'sawtooth';
      dropSweep.frequency.setValueAtTime(860, now + 0.015);
      dropSweep.frequency.exponentialRampToValueAtTime(165, now + 0.19);
      dropFilter.type = 'lowpass';
      dropFilter.frequency.setValueAtTime(2400, now + 0.015);
      dropFilter.frequency.exponentialRampToValueAtTime(320, now + 0.19);
      dropGain.gain.setValueAtTime(0.16, now + 0.015);
      dropGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      dropSweep.connect(dropFilter);
      dropFilter.connect(dropGain);
      dropGain.connect(dest);
      dropSweep.start(now + 0.015);
      dropSweep.stop(now + 0.22);

      // Sparkling shatter-pop harmonic cascade
      const shards = [1567.98, 1975.53, 2349.32, 3135.96];
      shards.forEach((f, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        const t = now + 0.01 + idx * 0.022;
        osc.frequency.setValueAtTime(f * (0.96 + Math.random() * 0.08), t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.11);
        g.gain.setValueAtTime(0.115, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.16);
      });
    }
  }

  /** Synchronized solenoid reset clack + rising shimmer when pop-up targets respawn */
  public playPopTargetRespawn(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    [0, 0.045, 0.09, 0.135].forEach((offset, idx) => {
      if (!this.ctx) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240 + idx * 95, t);
      osc.frequency.exponentialRampToValueAtTime(520 + idx * 140, t + 0.055);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  /**
   * Rich, layered modern arcade pinball bonus tally / fanfare arpeggios & crystalline swells
   * for bonuses, multipliers, and light-physics combos.
   */
  public playBonusFanfare(tier: BonusFanfareTier = 'combo', intensity = 1): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const boost = Math.max(0.85, Math.min(1.25, intensity));

    if (tier === 'multiplier') {
      // Crisp 3-tick arcade bonus tally culminating in a radiant major-9th chime swell
      [0, 0.042, 0.084].forEach((offset, idx) => {
        if (!this.ctx) return;
        const t = now + offset;
        const tick = this.ctx.createOscillator();
        const tg = this.ctx.createGain();
        tick.type = 'square';
        tick.frequency.setValueAtTime(1180 + idx * 240, t);
        tg.gain.setValueAtTime(0.09, t);
        tg.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
        tick.connect(tg);
        tg.connect(out);
        tick.start(t);
        tick.stop(t + 0.032);
      });

      const chord = [523.25, 659.25, 783.99, 987.77, 1174.66]; // Cmaj9
      chord.forEach((f, idx) => {
        if (!this.ctx) return;
        const t = now + 0.12 + idx * 0.028;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(f * boost, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.13, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        osc.connect(g);
        g.connect(out);
        if (this.voiceReverb) g.connect(this.voiceReverb);
        osc.start(t);
        osc.stop(t + 0.45);
      });
      return;
    }

    if (tier === 'combo') {
      // Punchy light-physics combo arpeggio + subtle crystalline shimmer
      const arp = [440, 554.37, 659.25, 880, 1108.73]; // A major sparkle
      arp.forEach((f, idx) => {
        if (!this.ctx) return;
        const t = now + idx * 0.038;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx === arp.length - 1 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f * boost, t);
        g.gain.setValueAtTime(0.13, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.26);
      });
      return;
    }

    // 'major' or 'matrix': Full layered modern arcade fanfare with warm analog swell + crystalline arpeggio
    const notes =
      tier === 'matrix'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0]
        : [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98];

    // Warm low-passed analog brass/synth swell underneath
    const padFreqs = tier === 'matrix' ? [261.63, 392.0] : [196.0, 293.66];
    padFreqs.forEach((pf) => {
      if (!this.ctx) return;
      const pad = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const pg = this.ctx.createGain();
      pad.type = 'sawtooth';
      pad.frequency.setValueAtTime(pf, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);
      lp.frequency.exponentialRampToValueAtTime(1950, now + 0.22);
      lp.frequency.exponentialRampToValueAtTime(640, now + 0.62);
      pg.gain.setValueAtTime(0.001, now);
      pg.gain.linearRampToValueAtTime(0.12, now + 0.05);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      pad.connect(lp);
      lp.connect(pg);
      pg.connect(out);
      pad.start(now);
      pad.stop(now + 0.68);
    });

    // Crystalline ascending arpeggio
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.044;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * boost, t);
      g.gain.setValueAtTime(0.135, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(out);
      if (this.voiceReverb && idx >= notes.length - 3) g.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  /**
   * Crisp metallic clack/ping with subtle stereo panning & pitch variation
   * when the silver pinball strikes the mitred chrome cabinet rails.
   */
  public playRailStrike(impactSpeed: number, panX = 0, isMitreCorner = false): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastRailStrikeTime < 38) return;
    this.lastRailStrikeTime = nowMs;

    const now = this.ctx.currentTime;
    const intensity = Math.max(0.22, Math.min(1.0, (impactSpeed - 110) / 620));
    const jitter = 0.93 + Math.random() * 0.14;
    const out = this.getSfxOut();

    let dest: AudioNode = out;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.7, Math.min(0.7, panX));
      panner.connect(out);
      dest = panner;
    }

    // 1. Tight steel-on-chrome impact clack (bandpass noise burst)
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((isMitreCorner ? 3900 : 3200) * jitter, now);
      bp.Q.value = 4.2;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.18 * intensity, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(dest);
      nSrc.start(now);
      nSrc.stop(now + 0.022);
    }

    // 2. Crisp metallic modal ping (inharmonic chrome overtone pair)
    const f1 = (isMitreCorner ? 2280 : 1860) * jitter;
    const f2 = f1 * 1.62;
    [f1, f2].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.97, now + 0.055);
      g.gain.setValueAtTime((idx === 0 ? 0.12 : 0.065) * intensity, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (isMitreCorner ? 0.075 : 0.052));
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.082);
    });

    // 3. Subtle cabinet body thock
    const body = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime((isMitreCorner ? 520 : 410) * jitter, now);
    body.frequency.exponentialRampToValueAtTime(145, now + 0.026);
    bGain.gain.setValueAtTime(0.11 * intensity, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    body.connect(bGain);
    bGain.connect(dest);
    body.start(now);
    body.stop(now + 0.036);
  }

  public playFlipper(up: boolean, powerMult = 1.0): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const boost = Math.max(1.0, Math.min(1.45, powerMult));

    // 1. Warm electromagnetic solenoid coil thump (clean micro-attack, no DC pop)
    const coil = this.ctx.createOscillator();
    const coilLp = this.ctx.createBiquadFilter();
    const coilGain = this.ctx.createGain();
    coil.type = 'triangle';
    coil.frequency.setValueAtTime((up ? 240 : 155) * (0.94 + boost * 0.08), now);
    coil.frequency.exponentialRampToValueAtTime(up ? 68 : 54, now + 0.052);
    coilLp.type = 'lowpass';
    coilLp.frequency.setValueAtTime(up ? 1100 : 620, now);
    coilGain.gain.setValueAtTime(0.001, now);
    coilGain.gain.linearRampToValueAtTime(up ? Math.min(0.28, 0.22 * boost) : 0.11, now + 0.003);
    coilGain.gain.exponentialRampToValueAtTime(0.0008, now + (up ? 0.064 : 0.048));
    coil.connect(coilLp);
    coilLp.connect(coilGain);
    coilGain.connect(out);
    coil.start(now);
    coil.stop(now + 0.07);

    // 2. Crisp mechanical bat-stop clack via bandpass-filtered noise (replaces harsh raw square)
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(up ? 2350 : 1450, now);
      bp.Q.value = 2.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(up ? 0.17 : 0.075, now + 0.002);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.02);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      nSrc.start(now);
      nSrc.stop(now + 0.025);
    }

    // 3. Subtle prismatic power-up harmonic when flipper overdrive is active
    if (up && boost >= 1.22) {
      const shimmer = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(boost >= 1.35 ? 880 : 659.25, now);
      shimmer.frequency.exponentialRampToValueAtTime(boost >= 1.35 ? 1318.5 : 987.77, now + 0.055);
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(0.065, now + 0.004);
      sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
      shimmer.connect(sGain);
      sGain.connect(out);
      shimmer.start(now);
      shimmer.stop(now + 0.072);
    }
  }

  /** Crisp mechanical solenoid snap + spring kick for Auto-Plunger in the shooter lane */
  public playAutoPlungerSolenoid(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();

    // 1. Punchy electromagnetic coil thump
    const thump = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(300, now);
    thump.frequency.exponentialRampToValueAtTime(64, now + 0.085);
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(0.28, now + 0.003);
    tGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
    thump.connect(tGain);
    tGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.1);

    // 2. Crisp steel latch snap (bandpass noise transient)
    if (this.noiseBuffer) {
      const snap = this.ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600, now);
      bp.Q.value = 3.0;
      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(0.18, now + 0.002);
      sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.026);
      snap.connect(bp);
      bp.connect(sGain);
      sGain.connect(out);
      snap.start(now);
      snap.stop(now + 0.032);
    }

    // 3. Upward spring launch swoosh
    const spring = this.ctx.createOscillator();
    const spGain = this.ctx.createGain();
    spring.type = 'sine';
    spring.frequency.setValueAtTime(220, now + 0.015);
    spring.frequency.exponentialRampToValueAtTime(740, now + 0.17);
    spGain.gain.setValueAtTime(0.001, now + 0.015);
    spGain.gain.linearRampToValueAtTime(0.13, now + 0.025);
    spGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);
    spring.connect(spGain);
    spGain.connect(out);
    spring.start(now + 0.015);
    spring.stop(now + 0.2);
  }

  /** Delicate crystalline timing tick when the plunger needle enters the Skill Shot sweet spot */
  public playSkillShotSweetTick(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1567.98, now); // G6
    osc.frequency.exponentialRampToValueAtTime(2093.0, now + 0.045); // C7
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.068);
  }

  public playSkillShotFanfare(isSuper: boolean): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const notes = isSuper
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === notes.length - 1 ? 'sine' : 'triangle';
      const t = now + idx * 0.052;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.3);
      osc.connect(gain);
      gain.connect(out);
      if (this.voiceReverb && idx >= notes.length - 2) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public playSpinnerTick(speedFactor = 1.0): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const f = 880 + Math.min(820, speedFactor * 380);
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + 0.02);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.024);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.028);
  }

  /** Subtle crisp rubber-kicker tick + prismatic ping for anti-stuck micro-bouncers */
  public playBouncerKick(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const tick = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    tick.type = 'triangle';
    tick.frequency.setValueAtTime(400, now);
    tick.frequency.exponentialRampToValueAtTime(150, now + 0.042);
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(0.11, now + 0.003);
    tGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);
    tick.connect(tGain);
    tGain.connect(out);
    tick.start(now);
    tick.stop(now + 0.054);

    const ping = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1180, now);
    ping.frequency.exponentialRampToValueAtTime(1520, now + 0.038);
    pGain.gain.setValueAtTime(0.001, now);
    pGain.gain.linearRampToValueAtTime(0.05, now + 0.003);
    pGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);
    ping.connect(pGain);
    pGain.connect(out);
    ping.start(now);
    ping.stop(now + 0.054);
  }

  public playMeteorSmash(combo = 1): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const pitchBoost = 1 + Math.min(combo, 10) * 0.065;

    // 1. Punchy cosmic impact thud
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(185 * pitchBoost, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.26, now + 0.004);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.17);

    // 2. Crystalline prismatic shatter shimmer
    [660, 990, 1320].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.022;
      osc.frequency.setValueAtTime(freq * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(freq * pitchBoost * 1.16, t + 0.12);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playLockChime(lockNumber: number): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const base = 330 + lockNumber * 110;
    [base, base * 1.25, base * 1.5, base * 2].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.058;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.3);
      osc.connect(gain);
      gain.connect(out);
      if (this.voiceReverb) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public playCrystalChime(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    [523.25, 659.25, 987.77, 1318.5].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.04;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
      osc.connect(gain);
      gain.connect(out);
      if (this.voiceReverb) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playMouthChomp(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    // Deep filtered mechanical jaw slam
    const sub = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const sGain = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(150, now);
    sub.frequency.exponentialRampToValueAtTime(44, now + 0.22);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.22);
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.26, now + 0.006);
    sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.25);
    sub.connect(lp);
    lp.connect(sGain);
    sGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.26);

    // Crystalline resonance chord
    [392, 523.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + 0.05 + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.13, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
      osc.connect(g);
      g.connect(out);
      if (this.voiceReverb) g.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playExtraBallFanfare(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      const t = now + idx * 0.058;
      osc.frequency.setValueAtTime(f, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2600, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.125, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.44);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      if (this.voiceReverb && idx >= notes.length - 3) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playMultiballFanfare(ballCount: number): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const notes =
      ballCount >= 4
        ? [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5]
        : [220, 277.18, 329.63, 440, 554.37, 659.25];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.062;
      osc.frequency.setValueAtTime(f, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, t);
      lp.frequency.exponentialRampToValueAtTime(900, t + 0.24);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      if (this.voiceReverb && idx >= notes.length - 2) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playPrismaticSource(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const chord = [196, 293.66, 392, 493.88, 587.33, 783.99, 1174.66];
    chord.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.025, t + 0.5);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(1100, t + 0.55);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.56);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      if (this.voiceReverb) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  /** Crisp mechanical rubber kickback + post retraction clack for one-time side lane save posts */
  public playSideLaneSave(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();

    // 1. Punchy kickback thump
    const kick = this.ctx.createOscillator();
    const kGain = this.ctx.createGain();
    kick.type = 'triangle';
    kick.frequency.setValueAtTime(320, now);
    kick.frequency.exponentialRampToValueAtTime(90, now + 0.088);
    kGain.gain.setValueAtTime(0.001, now);
    kGain.gain.linearRampToValueAtTime(0.26, now + 0.003);
    kGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);
    kick.connect(kGain);
    kGain.connect(out);
    kick.start(now);
    kick.stop(now + 0.11);

    // 2. Crisp ascending save chime
    [523.25, 783.99, 1046.5].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.035;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.125, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.17);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.19);
    });

    // 3. Mechanical solenoid post-retract drop click (filtered)
    const retract = this.ctx.createOscillator();
    const rLp = this.ctx.createBiquadFilter();
    const rGain = this.ctx.createGain();
    retract.type = 'triangle';
    retract.frequency.setValueAtTime(520, now + 0.08);
    retract.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    rLp.type = 'lowpass';
    rLp.frequency.setValueAtTime(1400, now + 0.08);
    rGain.gain.setValueAtTime(0.001, now + 0.08);
    rGain.gain.linearRampToValueAtTime(0.11, now + 0.084);
    rGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);
    retract.connect(rLp);
    rLp.connect(rGain);
    rGain.connect(out);
    retract.start(now + 0.08);
    retract.stop(now + 0.18);
  }

  /** Bold 1980s retro synthwave arpeggio fanfare for Retro Wizard Mode! */
  public playWizardModeFanfare(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const arp = [220, 277.18, 329.63, 440, 554.37, 659.25, 880, 1108.73, 1318.5];
    arp.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(1000, t + 0.34);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      if (this.voiceReverb && idx >= arp.length - 3) g.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.38);
    });
    // Warm low-passed analog bass swell
    const bass = this.ctx.createOscillator();
    const bLp = this.ctx.createBiquadFilter();
    const bGain = this.ctx.createGain();
    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(110, now);
    bass.frequency.exponentialRampToValueAtTime(55, now + 0.72);
    bLp.type = 'lowpass';
    bLp.frequency.setValueAtTime(420, now);
    bLp.frequency.exponentialRampToValueAtTime(160, now + 0.72);
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    bGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.78);
    bass.connect(bLp);
    bLp.connect(bGain);
    bGain.connect(out);
    bass.start(now);
    bass.stop(now + 0.82);
  }

  public playBumper(pitchIndex = 0): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();

    // 1. Punchy sub-bass pop-bumper thump
    const bass = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(155, now);
    bass.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.linearRampToValueAtTime(0.3, now + 0.003);
    bGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.135);
    bass.connect(bGain);
    bGain.connect(out);
    bass.start(now);
    bass.stop(now + 0.145);

    // 2. Crisp mechanical skirt snap transient
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600, now);
      bp.Q.value = 2.8;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.15, now + 0.002);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.02);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      nSrc.start(now);
      nSrc.stop(now + 0.025);
    }

    // 3. Warm musical prismatic synth chime (filtered, zero harshness)
    const freqs = [523.25, 659.25, 783.99];
    const f = freqs[pitchIndex % freqs.length];
    const ping = this.ctx.createOscillator();
    const pLp = this.ctx.createBiquadFilter();
    const pGain = this.ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(f, now);
    ping.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.085);
    pLp.type = 'lowpass';
    pLp.frequency.setValueAtTime(2200, now);
    pGain.gain.setValueAtTime(0.001, now);
    pGain.gain.linearRampToValueAtTime(0.13, now + 0.004);
    pGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.115);
    ping.connect(pLp);
    pLp.connect(pGain);
    pGain.connect(out);
    ping.start(now);
    ping.stop(now + 0.125);
  }

  public playTarget(index: number, isDrop: boolean): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const scale = [392.0, 440.0, 523.25, 587.33, 659.25];
    const freq = scale[Math.abs(index) % scale.length];

    // 1. Tactile target contact snap
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isDrop ? 2900 : 2400, now);
      bp.Q.value = 3.0;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.13, now + 0.002);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.018);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      nSrc.start(now);
      nSrc.stop(now + 0.022);
    }

    // 2. Clean filtered musical tone
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = isDrop ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * (isDrop ? 0.78 : 1.18), now + 0.11);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(isDrop ? 1800 : 2100, now);
    lp.frequency.exponentialRampToValueAtTime(700, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.145, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.135);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.145);
  }

  public playSlingshot(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();

    // 1. Snappy triangle kickback punch
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.082);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);

    // 2. Crisp rubber-band snap transient
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1950, now);
      bp.Q.value = 2.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.16, now + 0.002);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.022);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      nSrc.start(now);
      nSrc.stop(now + 0.026);
    }

    // 3. Subtle elastic twang overtone
    const twang = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    twang.type = 'sine';
    twang.frequency.setValueAtTime(620, now);
    twang.frequency.exponentialRampToValueAtTime(380, now + 0.055);
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(0.075, now + 0.003);
    tGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
    twang.connect(tGain);
    tGain.connect(out);
    twang.start(now);
    twang.stop(now + 0.066);
  }

  public playPlungerLaunch(power: number, isPrecision = false): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const p = Math.max(0.25, Math.min(1, power));

    // 1. Mechanical spring-release thump
    const thump = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(150 + p * 85, now);
    thump.frequency.exponentialRampToValueAtTime(64, now + 0.085);
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(0.24, now + 0.003);
    tGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
    thump.connect(tGain);
    tGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.105);

    // 2. Smooth rising launch sweep
    const sweep = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sweep.type = 'sine';
    sweep.frequency.setValueAtTime(175 + p * 145, now + 0.008);
    sweep.frequency.exponentialRampToValueAtTime(540 + p * 280, now + 0.19);
    sGain.gain.setValueAtTime(0.001, now + 0.008);
    sGain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.21);
    sweep.connect(sGain);
    sGain.connect(out);
    sweep.start(now + 0.008);
    sweep.stop(now + 0.22);

    // 3. Crystalline precision sweet-spot confirmation sparkle!
    if (isPrecision) {
      [1046.5, 1567.98].forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const t = now + 0.015 + idx * 0.032;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
        osc.connect(g);
        g.connect(out);
        if (this.voiceReverb) g.connect(this.voiceReverb);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    }
  }

  public playRampSweep(combo: number): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const notes = [329.63, 440, 554.37, 659.25, 880];
    const boost = 1 + Math.min(combo, 6) * 0.055;
    notes.forEach((n, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.044;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(n * boost, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(950, t + 0.18);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.115, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.2);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      if (this.voiceReverb && idx >= 3) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  public playPortalWarp(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.42);

    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(75, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.44);

    osc.connect(gain);
    gain.connect(out);
    if (this.voiceReverb) gain.connect(this.voiceReverb);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.46);
    lfo.stop(now + 0.46);
  }

  public playMagneticHoldCapture(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.92);

    sub.type = 'sine';
    sub.frequency.setValueAtTime(72, now);
    sub.frequency.exponentialRampToValueAtTime(142, now + 0.92);

    lfo.frequency.setValueAtTime(16, now);
    lfo.frequency.exponentialRampToValueAtTime(46, now + 0.92);
    lfoGain.gain.setValueAtTime(34, now);
    lfoGain.gain.linearRampToValueAtTime(62, now + 0.92);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(360, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.92);
    filter.Q.value = 3.8;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.035);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.86);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);

    osc.connect(filter);
    sub.connect(gain);
    filter.connect(gain);
    gain.connect(out);
    if (this.voiceReverb) gain.connect(this.voiceReverb);

    osc.start(now);
    sub.start(now);
    lfo.start(now);
    osc.stop(now + 0.97);
    sub.stop(now + 0.97);
    lfo.stop(now + 0.97);
  }

  public playMagneticHoldRelease(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();

    // Punchy electromagnetic coil discharge + crisp transient snap + deep bass kick
    const osc = this.ctx.createOscillator();
    const snap = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const snapGain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(1780, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.27);

    snap.type = 'square';
    snap.frequency.setValueAtTime(1180, now);
    snap.frequency.exponentialRampToValueAtTime(240, now + 0.055);

    sub.type = 'sine';
    sub.frequency.setValueAtTime(185, now);
    sub.frequency.exponentialRampToValueAtTime(44, now + 0.24);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.32);

    snapGain.gain.setValueAtTime(0.001, now);
    snapGain.gain.linearRampToValueAtTime(0.16, now + 0.004);
    snapGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);

    osc.connect(gain);
    sub.connect(gain);
    snap.connect(snapGain);
    snapGain.connect(out);
    gain.connect(out);
    if (this.voiceReverb) gain.connect(this.voiceReverb);

    osc.start(now);
    snap.start(now);
    sub.start(now);
    osc.stop(now + 0.34);
    snap.stop(now + 0.075);
    sub.stop(now + 0.34);
  }

  public playTrapDoorChime(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const chord = [293.66, 440, 587.33, 739.99];
    chord.forEach((f, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.05;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.135, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.36);
      osc.connect(gain);
      gain.connect(out);
      if (this.voiceReverb) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playRockRiff(): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const roots = [164.81, 196.0, 220.0, 246.94];
    roots.forEach((root, idx) => {
      const t = now + idx * 0.11;
      [root, root * 1.5].forEach((freq) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1650, t);
        lp.frequency.exponentialRampToValueAtTime(620, t + 0.16);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.095, t + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.17);
        osc.connect(lp);
        lp.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.18);
      });
    });
  }

  public playRollover(index: number): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const notes = [587.33, 739.99, 880.0];
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(notes[Math.abs(index) % notes.length], now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.13);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  /**
   * Distinct ball-drain cues so players immediately tell the difference between:
   * - 'multiball': quick mechanical trough drop + tight muted pulse (keeps multiball flow intact)
   * - 'ball_end': brief BGM duck + mechanical trough clunk + 3-note descending "ball lost" chime
   */
  public playDrain(kind: 'ball_end' | 'multiball' = 'ball_end'): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();

    // 1. Crisp mechanical steel-ball-into-trough clunk
    const thud = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(kind === 'multiball' ? 128 : 148, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    tGain.gain.setValueAtTime(0.001, now);
    tGain.gain.linearRampToValueAtTime(kind === 'multiball' ? 0.16 : 0.22, now + 0.006);
    tGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);
    thud.connect(tGain);
    tGain.connect(out);
    thud.start(now);
    thud.stop(now + 0.12);

    if (this.noiseBuffer) {
      const clack = this.ctx.createBufferSource();
      clack.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, now);
      bp.Q.value = 2.4;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(kind === 'multiball' ? 0.11 : 0.16, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      clack.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      clack.start(now);
      clack.stop(now + 0.038);
    }

    if (kind === 'multiball') {
      // Short, tight downward muted pulse so multiball action stays focused
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(246.94, now + 0.01); // B3
      osc.frequency.exponentialRampToValueAtTime(123.47, now + 0.22); // B2
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(640, now + 0.01);
      lp.frequency.exponentialRampToValueAtTime(220, now + 0.22);
      gain.gain.setValueAtTime(0.001, now + 0.01);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      osc.start(now + 0.01);
      osc.stop(now + 0.26);
      return;
    }

    // End-of-ball drain: briefly duck BGM so the 3-note "ball lost, next ball up" chime reads cleanly
    this.duckBgm(850);

    // 2. Distinct 3-note descending pinball "ball lost" chime (G4 -> E4 -> B3)
    const notes = [392.0, 329.63, 246.94];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const t = now + 0.045 + idx * 0.135;
      const isLast = idx === notes.length - 1;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * (isLast ? 0.96 : 0.99), t + (isLast ? 0.34 : 0.15));
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1250 - idx * 180, t);
      lp.frequency.exponentialRampToValueAtTime(340, t + (isLast ? 0.36 : 0.16));
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(isLast ? 0.19 : 0.155, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t + (isLast ? 0.38 : 0.18));
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      if (this.voiceReverb && isLast) g.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + (isLast ? 0.42 : 0.2));

      // Soft warm sub-octave under the final note
      if (isLast) {
        const sub = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(freq * 0.5, t);
        sg.gain.setValueAtTime(0.001, t);
        sg.gain.linearRampToValueAtTime(0.13, t + 0.018);
        sg.gain.exponentialRampToValueAtTime(0.0008, t + 0.38);
        sub.connect(sg);
        sg.connect(out);
        sub.start(t);
        sub.stop(t + 0.4);
      }
    });
  }

  /**
   * Unmistakable, sad, melancholic retro-futuristic Game Over cue:
   * - Immediately stops the upbeat gameplay BGM groove
   * - Plays a slow, poignant minor-key synth power-down cadence into reverb
   * - Launches the dedicated melancholic retro-futuristic ambient synth ending theme
   */
  public playGameOver(): void {
    // 1. Immediately halt upbeat gameplay synth so the end of the run is unmistakable
    this.inGameOverMusic = true;
    this.gameOverDuckScale = 1.0;
    if (this.ambientSynth && this.bgmStarted) {
      this.ambientSynth.stop();
      this.bgmStarted = false;
    }

    // 2. Launch the dedicated sad, melancholic ambient synth ending music cue
    this.playGameOverThemeTrack();

    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();

    // 3. Deep, heavy cabinet power-down trough thump
    const subDrop = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subDrop.type = 'sine';
    subDrop.frequency.setValueAtTime(110.0, now);
    subDrop.frequency.exponentialRampToValueAtTime(41.2, now + 0.55); // E1
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.24, now + 0.018);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
    subDrop.connect(subGain);
    subGain.connect(out);
    subDrop.start(now);
    subDrop.stop(now + 0.7);

    // 4. Slow, wistful descending E-minor retro-futuristic synth elegy (E4 -> D4 -> C4 -> B3 -> G3 -> E3)
    const melody = [
      { freq: 329.63, t: 0.08, dur: 0.52 }, // E4
      { freq: 293.66, t: 0.42, dur: 0.48 }, // D4
      { freq: 261.63, t: 0.76, dur: 0.52 }, // C4 (sad b6 color)
      { freq: 246.94, t: 1.14, dur: 0.56 }, // B3
      { freq: 196.0, t: 1.54, dur: 0.62 },  // G3
      { freq: 164.81, t: 1.98, dur: 1.65 }, // E3 final hollow resolve
    ];
    melody.forEach((note, idx) => {
      if (!this.ctx) return;
      const t = now + note.t;
      const isFinal = idx === melody.length - 1;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = isFinal ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(note.freq, t);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isFinal ? 1150 : 1450, t);
      lp.frequency.exponentialRampToValueAtTime(340, t + note.dur);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(isFinal ? 0.16 : 0.13, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, t + note.dur);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      if (this.voiceReverb) g.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + note.dur + 0.06);
    });

    // 5. Lush, melancholic detuned analog minor pad swell (Em9: E2, B2, G3, F#3) fading gently into the theme
    const padStart = now + 0.72;
    const padNotes = [82.41, 123.47, 196.0, 185.0];
    padNotes.forEach((pf, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(pf, padStart);
      osc.detune.setValueAtTime((idx - 1.5) * 6.0, padStart);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(640, padStart);
      lp.frequency.exponentialRampToValueAtTime(210, padStart + 2.5);
      g.gain.setValueAtTime(0.001, padStart);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.055, padStart + 0.28);
      g.gain.exponentialRampToValueAtTime(0.0008, padStart + 2.6);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      if (this.voiceReverb) g.connect(this.voiceReverb);
      osc.start(padStart);
      osc.stop(padStart + 2.7);
    });
  }

  public playNudge(tilt: boolean): void {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();

    if (!tilt) {
      // Soft physical cabinet bump thud
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.1);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }

    // Clean filtered two-step retro arcade TILT warning tone
    [220, 146.83].forEach((freq, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, t + 0.16);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(780, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.2);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  private isVoicePlaying = false;
  private voiceQueue: VoiceClipKey[] = [];
  private voiceFallbackTimer: number | null = null;

  private finishActiveVoice(): void {
    this.isVoicePlaying = false;
    this.activeVoiceSource = null;
    this.activeVoiceEl = null;
    if (this.voiceFallbackTimer !== null) {
      window.clearTimeout(this.voiceFallbackTimer);
      this.voiceFallbackTimer = null;
    }
    const next = this.voiceQueue.shift();
    if (next && this.voiceEnabled) {
      this.startVoiceClipNow(next);
    }
  }

  private startVoiceClipNow(clipKey: VoiceClipKey): boolean {
    const buf = this.voiceBuffers.get(clipKey);
    if (buf && this.ctx && this.voiceDryGain && this.voiceReverb) {
      this.isVoicePlaying = true;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.voiceDryGain);
      src.connect(this.voiceReverb);
      src.onended = () => {
        if (this.activeVoiceSource === src) {
          this.finishActiveVoice();
        }
      };
      src.start(0);
      this.activeVoiceSource = src;
      const durMs = Math.max(800, buf.duration * 1000);
      this.duckBgm(durMs + 200);
      if (this.voiceFallbackTimer !== null) window.clearTimeout(this.voiceFallbackTimer);
      this.voiceFallbackTimer = window.setTimeout(() => this.finishActiveVoice(), durMs + 600);
      return true;
    }

    const url = VOICE_CLIP_URLS[clipKey];
    if (url) {
      this.preloadVoiceClip(clipKey);
      this.isVoicePlaying = true;
      const el = new Audio(url);
      el.volume = 0.92;
      el.onended = () => {
        if (this.activeVoiceEl === el) {
          this.finishActiveVoice();
        }
      };
      el.onerror = () => {
        if (this.activeVoiceEl === el) {
          this.finishActiveVoice();
        }
      };
      el.play().catch(() => {
        if (this.activeVoiceEl === el) {
          this.finishActiveVoice();
        }
      });
      this.activeVoiceEl = el;
      this.duckBgm(2800);
      if (this.voiceFallbackTimer !== null) window.clearTimeout(this.voiceFallbackTimer);
      this.voiceFallbackTimer = window.setTimeout(() => this.finishActiveVoice(), 6500);
      return true;
    }

    return false;
  }

  private playedOnceVoiceClips = new Set<VoiceClipKey>();

  /**
   * Plays a pre-recorded warm, natural human voiceover clip on a strict single channel
   * with a clean short queue so announcer voices never overlap.
   */
  public playVoiceClip(clipKey: VoiceClipKey): boolean {
    if (!this.voiceEnabled) return false;

    if (clipKey === 'secret_clue') {
      if (this.playedOnceVoiceClips.has(clipKey)) {
        return false;
      }
      this.playedOnceVoiceClips.add(clipKey);
    }

    if (this.isVoicePlaying) {
      // Avoid queuing duplicates or building a long stale backlog
      if (this.voiceQueue[this.voiceQueue.length - 1] !== clipKey) {
        if (this.voiceQueue.length >= 2) {
          this.voiceQueue.shift();
        }
        this.voiceQueue.push(clipKey);
      }
      return true;
    }

    this.lastVoiceTime = performance.now();
    return this.startVoiceClipNow(clipKey);
  }

  /**
   * Warm human-sounding announcer callout: plays exclusively pre-recorded studio human
   * voice clips (zero synthetic browser TTS / bot speech).
   */
  public announce(_phrase: string, _tone: AnnouncerTone = 'hype', clipKey?: VoiceClipKey): void {
    if (!this.voiceEnabled) return;
    if (clipKey) {
      this.playVoiceClip(clipKey);
    }
  }
}
