// tables-src/prismatic/src/audio.ts
var VOICE_CLIP_URLS = {
  welcome: "assets/audio/vo_welcome.mp3",
  skill_shot: "assets/audio/vo_skill_shot.mp3",
  skill_shot_2: "assets/audio/vo_skill_shot_2.mp3",
  super_skill: "assets/audio/vo_super_skill.mp3",
  auto_launch: "assets/audio/vo_auto_launch.mp3",
  vault_open: "assets/audio/vo_vault_open.mp3",
  ball_locked: "assets/audio/vo_ball_locked.mp3",
  multiball: "assets/audio/vo_multiball.mp3",
  jackpot: "assets/audio/vo_jackpot.mp3",
  jackpot_2: "assets/audio/vo_jackpot_2.mp3",
  ball_saved: "assets/audio/vo_ball_saved.mp3",
  side_lane_save: "assets/audio/vo_side_lane_save.mp3",
  wizard_mode: "assets/audio/vo_wizard_mode.mp3",
  wizard_jackpot: "assets/audio/vo_wizard_jackpot.mp3",
  wizard_complete: "assets/audio/vo_wizard_complete.mp3",
  mode_transition: "assets/audio/vo_mode_transition.mp3",
  game_over: "assets/audio/vo_game_over.mp3",
  mode_prism_rush: "assets/audio/vo_mode_prism_rush.mp3",
  mode_vault_heist: "assets/audio/vo_mode_vault_heist.mp3",
  mode_crystal_cavern: "assets/audio/vo_mode_crystal_cavern.mp3",
  mode_neon_overdrive: "assets/audio/vo_mode_neon_overdrive.mp3",
  mode_cyber_grid: "assets/audio/vo_mode_cyber_grid.mp3",
  mode_prismatic_source: "assets/audio/vo_mode_prismatic_source.mp3",
  meteor_storm: "assets/audio/vo_meteor_storm.mp3",
  extra_ball: "assets/audio/vo_extra_ball.mp3",
  mouth_open: "assets/audio/vo_mouth_open.mp3",
  mouth_jackpot: "assets/audio/vo_mouth_jackpot.mp3",
  ramp_1: "assets/audio/vo_ramp_1.mp3",
  ramp_2: "assets/audio/vo_ramp_2.mp3",
  ramp_3: "assets/audio/vo_ramp_3.mp3",
  ramp_4: "assets/audio/vo_ramp_4.mp3",
  ramp_mb_3_left: "assets/audio/vo_ramp_mb_3_left.mp3",
  ramp_mb_2_left: "assets/audio/vo_ramp_mb_2_left.mp3",
  ramp_mb_1_left: "assets/audio/vo_ramp_mb_1_left.mp3",
  ramp_easter_5: "assets/audio/vo_ramp_easter_5.mp3",
  ramp_easter_10: "assets/audio/vo_ramp_easter_10.mp3",
  ramp_easter_15: "assets/audio/vo_ramp_easter_15.mp3",
  mission_start: "assets/audio/vo_mission_start.mp3",
  mission_spectrum_frenzy: "assets/audio/vo_mission_spectrum_frenzy.mp3",
  mission_crystal_hurryup: "assets/audio/vo_mission_crystal_hurryup.mp3",
  mission_ramp_rush: "assets/audio/vo_mission_ramp_rush.mp3",
  mission_guardian: "assets/audio/vo_mission_guardian.mp3",
  mission_portal: "assets/audio/vo_mission_portal.mp3",
  secret_clue: "assets/audio/vo_secret_clue.mp3",
  video_mode: "assets/audio/vo_video_mode.mp3",
  tilt: "assets/audio/vo_tilt.mp3"
};
var PrismaticAmbientSynth = class {
  constructor(ctx, destination, reverbSend) {
    this.padLfo = null;
    this.padLfoGain = null;
    this.padOscs = [];
    this.padGains = [];
    this.schedulerId = null;
    this.running = false;
    this.stepIndex = 0;
    this.chordIndex = 0;
    this.baseVolume = 0.22;
    this.duckScale = 1;
    // Lush 1970s retro-futuristic Lydian/synthwave progression: Em9 -> Cmaj9 -> Gmaj7 -> D6/9
    this.chords = [
      [164.81, 246.94, 293.66, 369.99, 493.88],
      // Em9
      [130.81, 196, 246.94, 293.66, 392],
      // Cmaj9
      [196, 246.94, 293.66, 369.99, 440],
      // Gmaj7(9)
      [146.83, 220, 246.94, 329.63, 369.99]
      // D6/9
    ];
    this.bassRoots = [82.41, 65.41, 98, 73.42];
    // E2, C2, G2, D2
    this.arpPatterns = [
      [0, 2, 4, 3, 1, 4, 2, 3],
      [0, 1, 3, 4, 2, 4, 3, 1],
      [4, 2, 3, 1, 4, 3, 2, 0],
      [0, 2, 3, 4, 3, 2, 1, 4]
    ];
    this.ctx = ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 1e-4;
    this.masterGain.connect(destination);
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = "lowpass";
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
  setBaseVolume(normalized) {
    const clamped = Math.max(0, Math.min(1, normalized));
    this.baseVolume = clamped * 0.26;
    this.applyGainSmooth(0.18);
  }
  setDuckScale(scale, rampSec = 0.22) {
    this.duckScale = Math.max(0.15, Math.min(1, scale));
    this.applyGainSmooth(rampSec);
  }
  applyGainSmooth(rampSec) {
    if (!this.running) return;
    const now = this.ctx.currentTime;
    const target = Math.max(1e-4, this.baseVolume * this.duckScale);
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(1e-4, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(target, now + rampSec);
  }
  start() {
    if (this.running) return;
    this.running = true;
    const now = this.ctx.currentTime;
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = "sine";
    lfo.frequency.value = 0.085;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(this.padFilter.frequency);
    lfo.start(now);
    this.padLfo = lfo;
    this.padLfoGain = lfoGain;
    const initChord = this.chords[this.chordIndex];
    this.padOscs = [];
    this.padGains = [];
    for (let i = 0; i < 4; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? "sawtooth" : "triangle";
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
    this.masterGain.gain.setValueAtTime(1e-4, now);
    this.masterGain.gain.linearRampToValueAtTime(
      Math.max(1e-4, this.baseVolume * this.duckScale),
      now + 1.1
    );
    const stepMs = 278;
    this.schedulerId = window.setInterval(() => this.onStep(), stepMs);
  }
  stop() {
    if (!this.running) return;
    this.running = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(1e-4, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(1e-4, now + 0.25);
    const stopAt = now + 0.28;
    for (const osc of this.padOscs) {
      try {
        osc.stop(stopAt);
      } catch {
      }
    }
    this.padOscs = [];
    this.padGains = [];
    if (this.padLfo) {
      try {
        this.padLfo.stop(stopAt);
      } catch {
      }
      this.padLfo = null;
      this.padLfoGain = null;
    }
  }
  onStep() {
    if (!this.running || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const stepInBar = this.stepIndex % 16;
    if (stepInBar === 0) {
      this.chordIndex = Math.floor(this.stepIndex / 16) % this.chords.length;
      const chord = this.chords[this.chordIndex];
      for (let i = 0; i < this.padOscs.length; i++) {
        this.padOscs[i].frequency.setTargetAtTime(chord[i], now, 0.32);
      }
    }
    const bassAccent = stepInBar % 4 === 0 ? 1 : stepInBar % 2 === 0 ? 0.68 : 0.44;
    const bassFreq = this.bassRoots[this.chordIndex] * (stepInBar === 14 ? 1.5 : 1);
    const bassOsc = this.ctx.createOscillator();
    const bassFilter = this.ctx.createBiquadFilter();
    const bassGain = this.ctx.createGain();
    bassOsc.type = "sawtooth";
    bassOsc.frequency.setValueAtTime(bassFreq, now);
    bassFilter.type = "lowpass";
    bassFilter.frequency.setValueAtTime(260 + bassAccent * 220, now);
    bassFilter.frequency.exponentialRampToValueAtTime(140, now + 0.2);
    bassGain.gain.setValueAtTime(1e-3, now);
    bassGain.gain.linearRampToValueAtTime(0.2 * bassAccent, now + 0.015);
    bassGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.23);
    bassOsc.connect(bassFilter);
    bassFilter.connect(bassGain);
    bassGain.connect(this.masterGain);
    bassOsc.start(now);
    bassOsc.stop(now + 0.25);
    if (stepInBar % 2 === 0 || stepInBar === 7 || stepInBar === 15) {
      const chord = this.chords[this.chordIndex];
      const pat = this.arpPatterns[this.chordIndex];
      const noteIdx = pat[(stepInBar >> 1) % pat.length];
      const octaveBoost = stepInBar === 7 || stepInBar === 15 ? 4 : 2;
      const arpFreq = chord[noteIdx] * octaveBoost;
      const arpOsc = this.ctx.createOscillator();
      const arpGain = this.ctx.createGain();
      arpOsc.type = "triangle";
      arpOsc.frequency.setValueAtTime(arpFreq, now);
      arpGain.gain.setValueAtTime(1e-3, now);
      arpGain.gain.linearRampToValueAtTime(0.068, now + 0.014);
      arpGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.34);
      if (typeof this.ctx.createStereoPanner === "function") {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = (stepInBar % 4 - 1.5) * 0.26;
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
};
var PrismAudioEngine = class {
  constructor() {
    this.ctx = null;
    this.ambientSynth = null;
    this.sfxBus = null;
    this.sfxCompressor = null;
    this.noiseBuffer = null;
    this.bgmStarted = false;
    this.sfxEnabled = true;
    this.bgmEnabled = true;
    this.voiceEnabled = true;
    this.ambientVolume = 0.72;
    this.lastVoiceTime = 0;
    this.lastRailStrikeTime = 0;
    // Warm room reverb bus for natural human voiceovers & crystalline tails (zero robotic/synthetic TTS)
    this.voiceDryGain = null;
    this.voiceWetGain = null;
    this.voiceReverb = null;
    this.voiceBuffers = /* @__PURE__ */ new Map();
    this.voiceLoading = /* @__PURE__ */ new Set();
    this.activeVoiceSource = null;
    this.activeVoiceEl = null;
    this.bgmDuckTimer = null;
    // Melancholic retro-futuristic game-over ending music cue
    this.gameOverThemeUrl = "assets/audio/game_over_theme.mp3";
    this.gameOverBuffer = null;
    this.gameOverLoading = false;
    this.gameOverSource = null;
    this.gameOverGain = null;
    this.gameOverEl = null;
    this.inGameOverMusic = false;
    this.gameOverDuckScale = 1;
    this.isVoicePlaying = false;
    this.voiceQueue = [];
    this.voiceFallbackTimer = null;
    this.playedOnceVoiceClips = /* @__PURE__ */ new Set();
  }
  getSfxOut() {
    return this.sfxBus ?? (this.ctx ? this.ctx.destination : null);
  }
  setupAudioBuses() {
    if (!this.ctx || this.voiceDryGain) return;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 16;
    comp.ratio.value = 5;
    comp.attack.value = 2e-3;
    comp.release.value = 0.14;
    comp.connect(this.ctx.destination);
    const sfxMaster = this.ctx.createGain();
    sfxMaster.gain.value = 0.85;
    sfxMaster.connect(comp);
    this.sfxCompressor = comp;
    this.sfxBus = sfxMaster;
    const sr = this.ctx.sampleRate;
    const noiseLen = Math.floor(sr * 0.18);
    const nBuf = this.ctx.createBuffer(1, noiseLen, sr);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = nBuf;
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
    this.ambientSynth = new PrismaticAmbientSynth(this.ctx, this.ctx.destination, reverb);
    this.ambientSynth.setBaseVolume(this.ambientVolume);
  }
  preloadVoiceClip(key) {
    if (!this.ctx || this.voiceBuffers.has(key) || this.voiceLoading.has(key)) return;
    const url = VOICE_CLIP_URLS[key];
    if (!url) return;
    this.voiceLoading.add(key);
    fetch(url).then((res) => res.ok ? res.arrayBuffer() : Promise.reject(new Error("HTTP"))).then((arr) => this.ctx ? this.ctx.decodeAudioData(arr) : Promise.reject(new Error("no ctx"))).then((buf) => {
      this.voiceBuffers.set(key, buf);
    }).catch(() => {
    }).finally(() => {
      this.voiceLoading.delete(key);
    });
  }
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.setupAudioBuses();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
      });
    }
    if (this.ctx) {
      [
        "welcome",
        "skill_shot",
        "skill_shot_2",
        "super_skill",
        "auto_launch",
        "vault_open",
        "ball_locked",
        "ball_saved",
        "game_over",
        "multiball",
        "jackpot",
        "jackpot_2",
        "side_lane_save",
        "wizard_mode",
        "wizard_jackpot",
        "wizard_complete",
        "mode_transition",
        "extra_ball",
        "mouth_open",
        "mouth_jackpot",
        "ramp_1",
        "ramp_2",
        "ramp_3",
        "ramp_4",
        "ramp_mb_3_left",
        "ramp_mb_2_left",
        "ramp_mb_1_left",
        "ramp_easter_5",
        "ramp_easter_10",
        "ramp_easter_15",
        "mission_start",
        "mission_spectrum_frenzy",
        "mission_crystal_hurryup",
        "mission_ramp_rush",
        "mission_guardian",
        "mission_portal",
        "secret_clue",
        "video_mode",
        "tilt"
      ].forEach((k) => this.preloadVoiceClip(k));
      this.preloadGameOverTheme();
    }
    if (this.bgmEnabled && !this.bgmStarted && !this.inGameOverMusic && this.ambientSynth) {
      this.ambientSynth.start();
      this.bgmStarted = true;
    }
  }
  preloadGameOverTheme() {
    if (!this.ctx || this.gameOverBuffer || this.gameOverLoading) return;
    this.gameOverLoading = true;
    fetch(this.gameOverThemeUrl).then((res) => res.ok ? res.arrayBuffer() : Promise.reject(new Error("HTTP"))).then((arr) => this.ctx ? this.ctx.decodeAudioData(arr) : Promise.reject(new Error("no ctx"))).then((buf) => {
      this.gameOverBuffer = buf;
    }).catch(() => {
    }).finally(() => {
      this.gameOverLoading = false;
    });
  }
  getGameOverTargetGain() {
    return Math.max(1e-4, this.ambientVolume * 0.48 * this.gameOverDuckScale);
  }
  playGameOverThemeTrack() {
    this.stopGameOverTrackOnly(0.08);
    if (!this.bgmEnabled) return;
    if (this.ctx && this.gameOverBuffer) {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      src.buffer = this.gameOverBuffer;
      gain.gain.setValueAtTime(1e-4, now);
      gain.gain.linearRampToValueAtTime(this.getGameOverTargetGain(), now + 0.65);
      const dur = this.gameOverBuffer.duration;
      if (dur > 3.5) {
        gain.gain.setValueAtTime(this.getGameOverTargetGain(), now + dur - 2.4);
        gain.gain.linearRampToValueAtTime(1e-4, now + dur);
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
    try {
      const el = new Audio(this.gameOverThemeUrl);
      el.volume = Math.max(0, Math.min(1, this.ambientVolume * 0.55 * this.gameOverDuckScale));
      el.onended = () => {
        if (this.gameOverEl === el) {
          this.gameOverEl = null;
        }
      };
      this.gameOverEl = el;
      el.play().catch(() => {
      });
    } catch {
    }
  }
  stopGameOverTrackOnly(fadeSec = 0.28) {
    if (this.gameOverSource && this.ctx) {
      const src = this.gameOverSource;
      const gain = this.gameOverGain;
      this.gameOverSource = null;
      this.gameOverGain = null;
      const now = this.ctx.currentTime;
      if (gain) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(1e-4, gain.gain.value), now);
        gain.gain.linearRampToValueAtTime(1e-4, now + fadeSec);
      }
      try {
        src.stop(now + fadeSec + 0.03);
      } catch {
      }
    }
    if (this.gameOverEl) {
      try {
        this.gameOverEl.pause();
        this.gameOverEl.currentTime = 0;
      } catch {
      }
      this.gameOverEl = null;
    }
  }
  /** Stops the melancholic game-over cue and smoothly restores gameplay BGM on new game */
  stopGameOverMusic(resumeGameplayBgm = true) {
    this.inGameOverMusic = false;
    this.gameOverDuckScale = 1;
    this.stopGameOverTrackOnly(0.32);
    if (resumeGameplayBgm && this.bgmEnabled && this.ambientSynth && !this.bgmStarted) {
      this.ambientSynth.start();
      this.bgmStarted = true;
    }
  }
  setOptions(opts) {
    if (typeof opts.sfxEnabled === "boolean") this.sfxEnabled = opts.sfxEnabled;
    if (typeof opts.voiceEnabled === "boolean") this.voiceEnabled = opts.voiceEnabled;
    if (typeof opts.ambientVolume === "number" && Number.isFinite(opts.ambientVolume)) {
      this.ambientVolume = Math.max(0, Math.min(1, opts.ambientVolume));
      this.ambientSynth?.setBaseVolume(this.ambientVolume);
      if (this.gameOverGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.gameOverGain.gain.cancelScheduledValues(now);
        this.gameOverGain.gain.setValueAtTime(Math.max(1e-4, this.gameOverGain.gain.value), now);
        this.gameOverGain.gain.linearRampToValueAtTime(this.getGameOverTargetGain(), now + 0.16);
      }
      if (this.gameOverEl) {
        this.gameOverEl.volume = Math.max(0, Math.min(1, this.ambientVolume * 0.55 * this.gameOverDuckScale));
      }
    }
    if (typeof opts.bgmEnabled === "boolean") {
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
  getAmbientVolume() {
    return this.ambientVolume;
  }
  duckBgm(durationMs) {
    if (!this.bgmEnabled) return;
    if (this.ambientSynth && this.bgmStarted) {
      this.ambientSynth.setDuckScale(0.32, 0.14);
    }
    if (this.inGameOverMusic) {
      this.gameOverDuckScale = 0.52;
      if (this.gameOverGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.gameOverGain.gain.cancelScheduledValues(now);
        this.gameOverGain.gain.setValueAtTime(Math.max(1e-4, this.gameOverGain.gain.value), now);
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
        this.ambientSynth.setDuckScale(1, 0.45);
      }
      if (this.inGameOverMusic) {
        this.gameOverDuckScale = 1;
        if (this.gameOverGain && this.ctx) {
          const now = this.ctx.currentTime;
          this.gameOverGain.gain.cancelScheduledValues(now);
          this.gameOverGain.gain.setValueAtTime(Math.max(1e-4, this.gameOverGain.gain.value), now);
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
  playPopTargetHit(targetIndex, isFinalHit, momentum = 1, panX = 0) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    let dest = out;
    if (typeof this.ctx.createStereoPanner === "function") {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.65, Math.min(0.65, panX));
      panner.connect(out);
      dest = panner;
    }
    const coil = this.ctx.createOscillator();
    const coilGain = this.ctx.createGain();
    coil.type = "triangle";
    coil.frequency.setValueAtTime(isFinalHit ? 420 : 350, now);
    coil.frequency.exponentialRampToValueAtTime(isFinalHit ? 78 : 96, now + 0.048);
    coilGain.gain.setValueAtTime(isFinalHit ? 0.34 : 0.28, now);
    coilGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.056);
    coil.connect(coilGain);
    coilGain.connect(dest);
    coil.start(now);
    coil.stop(now + 0.06);
    if (this.noiseBuffer) {
      const snapNoise = this.ctx.createBufferSource();
      snapNoise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(isFinalHit ? 3400 : 2850, now);
      bp.Q.value = 3.2;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(isFinalHit ? 0.28 : 0.22, now);
      nGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.022);
      snapNoise.connect(bp);
      bp.connect(nGain);
      nGain.connect(dest);
      snapNoise.start(now);
      snapNoise.stop(now + 0.028);
    }
    const scale = [783.99, 987.77, 1174.66, 1567.98];
    const baseFreq = scale[Math.abs(targetIndex) % scale.length] * (1 + Math.min(momentum, 4) * 0.045);
    if (!isFinalHit) {
      [1, 1.5, 2].forEach((mult, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = i === 0 ? "triangle" : "sine";
        const t = now + i * 0.016;
        osc.frequency.setValueAtTime(baseFreq * mult, t);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * mult * 1.018, t + 0.14);
        g.gain.setValueAtTime(i === 0 ? 0.19 : 0.095, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + (i === 0 ? 0.22 : 0.16));
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    } else {
      const dropSweep = this.ctx.createOscillator();
      const dropFilter = this.ctx.createBiquadFilter();
      const dropGain = this.ctx.createGain();
      dropSweep.type = "sawtooth";
      dropSweep.frequency.setValueAtTime(860, now + 0.015);
      dropSweep.frequency.exponentialRampToValueAtTime(165, now + 0.19);
      dropFilter.type = "lowpass";
      dropFilter.frequency.setValueAtTime(2400, now + 0.015);
      dropFilter.frequency.exponentialRampToValueAtTime(320, now + 0.19);
      dropGain.gain.setValueAtTime(0.16, now + 0.015);
      dropGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.21);
      dropSweep.connect(dropFilter);
      dropFilter.connect(dropGain);
      dropGain.connect(dest);
      dropSweep.start(now + 0.015);
      dropSweep.stop(now + 0.22);
      const shards = [1567.98, 1975.53, 2349.32, 3135.96];
      shards.forEach((f, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        const t = now + 0.01 + idx * 0.022;
        osc.frequency.setValueAtTime(f * (0.96 + Math.random() * 0.08), t);
        osc.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.11);
        g.gain.setValueAtTime(0.115, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + 0.14);
        osc.connect(g);
        g.connect(dest);
        osc.start(t);
        osc.stop(t + 0.16);
      });
    }
  }
  /** Synchronized solenoid reset clack + rising shimmer when pop-up targets respawn */
  playPopTargetRespawn() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    [0, 0.045, 0.09, 0.135].forEach((offset, idx) => {
      if (!this.ctx) return;
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(240 + idx * 95, t);
      osc.frequency.exponentialRampToValueAtTime(520 + idx * 140, t + 0.055);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(1e-3, t + 0.07);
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
  playBonusFanfare(tier = "combo", intensity = 1) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const boost = Math.max(0.85, Math.min(1.25, intensity));
    if (tier === "multiplier") {
      [0, 0.042, 0.084].forEach((offset, idx) => {
        if (!this.ctx) return;
        const t = now + offset;
        const tick = this.ctx.createOscillator();
        const tg = this.ctx.createGain();
        tick.type = "square";
        tick.frequency.setValueAtTime(1180 + idx * 240, t);
        tg.gain.setValueAtTime(0.09, t);
        tg.gain.exponentialRampToValueAtTime(1e-3, t + 0.028);
        tick.connect(tg);
        tg.connect(out);
        tick.start(t);
        tick.stop(t + 0.032);
      });
      const chord = [523.25, 659.25, 783.99, 987.77, 1174.66];
      chord.forEach((f, idx) => {
        if (!this.ctx) return;
        const t = now + 0.12 + idx * 0.028;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f * boost, t);
        g.gain.setValueAtTime(1e-3, t);
        g.gain.linearRampToValueAtTime(0.13, t + 0.025);
        g.gain.exponentialRampToValueAtTime(1e-3, t + 0.42);
        osc.connect(g);
        g.connect(out);
        if (this.voiceReverb) g.connect(this.voiceReverb);
        osc.start(t);
        osc.stop(t + 0.45);
      });
      return;
    }
    if (tier === "combo") {
      const arp = [440, 554.37, 659.25, 880, 1108.73];
      arp.forEach((f, idx) => {
        if (!this.ctx) return;
        const t = now + idx * 0.038;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx === arp.length - 1 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(f * boost, t);
        g.gain.setValueAtTime(0.13, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + 0.24);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.26);
      });
      return;
    }
    const notes = tier === "matrix" ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093] : [392, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98];
    const padFreqs = tier === "matrix" ? [261.63, 392] : [196, 293.66];
    padFreqs.forEach((pf) => {
      if (!this.ctx) return;
      const pad = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const pg = this.ctx.createGain();
      pad.type = "sawtooth";
      pad.frequency.setValueAtTime(pf, now);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(420, now);
      lp.frequency.exponentialRampToValueAtTime(1950, now + 0.22);
      lp.frequency.exponentialRampToValueAtTime(640, now + 0.62);
      pg.gain.setValueAtTime(1e-3, now);
      pg.gain.linearRampToValueAtTime(0.12, now + 0.05);
      pg.gain.exponentialRampToValueAtTime(1e-3, now + 0.65);
      pad.connect(lp);
      lp.connect(pg);
      pg.connect(out);
      pad.start(now);
      pad.stop(now + 0.68);
    });
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.044;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f * boost, t);
      g.gain.setValueAtTime(0.135, t);
      g.gain.exponentialRampToValueAtTime(1e-3, t + 0.34);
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
  playRailStrike(impactSpeed, panX = 0, isMitreCorner = false) {
    if (!this.sfxEnabled || !this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastRailStrikeTime < 38) return;
    this.lastRailStrikeTime = nowMs;
    const now = this.ctx.currentTime;
    const intensity = Math.max(0.22, Math.min(1, (impactSpeed - 110) / 620));
    const jitter = 0.93 + Math.random() * 0.14;
    const out = this.getSfxOut();
    let dest = out;
    if (typeof this.ctx.createStereoPanner === "function") {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.7, Math.min(0.7, panX));
      panner.connect(out);
      dest = panner;
    }
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime((isMitreCorner ? 3900 : 3200) * jitter, now);
      bp.Q.value = 4.2;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.18 * intensity, now);
      nGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.018);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(dest);
      nSrc.start(now);
      nSrc.stop(now + 0.022);
    }
    const f1 = (isMitreCorner ? 2280 : 1860) * jitter;
    const f2 = f1 * 1.62;
    [f1, f2].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.97, now + 0.055);
      g.gain.setValueAtTime((idx === 0 ? 0.12 : 0.065) * intensity, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + (isMitreCorner ? 0.075 : 0.052));
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.082);
    });
    const body = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime((isMitreCorner ? 520 : 410) * jitter, now);
    body.frequency.exponentialRampToValueAtTime(145, now + 0.026);
    bGain.gain.setValueAtTime(0.11 * intensity, now);
    bGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.032);
    body.connect(bGain);
    bGain.connect(dest);
    body.start(now);
    body.stop(now + 0.036);
  }
  playFlipper(up, powerMult = 1) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const boost = Math.max(1, Math.min(1.45, powerMult));
    const coil = this.ctx.createOscillator();
    const coilLp = this.ctx.createBiquadFilter();
    const coilGain = this.ctx.createGain();
    coil.type = "triangle";
    coil.frequency.setValueAtTime((up ? 240 : 155) * (0.94 + boost * 0.08), now);
    coil.frequency.exponentialRampToValueAtTime(up ? 68 : 54, now + 0.052);
    coilLp.type = "lowpass";
    coilLp.frequency.setValueAtTime(up ? 1100 : 620, now);
    coilGain.gain.setValueAtTime(1e-3, now);
    coilGain.gain.linearRampToValueAtTime(up ? Math.min(0.28, 0.22 * boost) : 0.11, now + 3e-3);
    coilGain.gain.exponentialRampToValueAtTime(8e-4, now + (up ? 0.064 : 0.048));
    coil.connect(coilLp);
    coilLp.connect(coilGain);
    coilGain.connect(out);
    coil.start(now);
    coil.stop(now + 0.07);
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(up ? 2350 : 1450, now);
      bp.Q.value = 2.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(1e-3, now);
      nGain.gain.linearRampToValueAtTime(up ? 0.17 : 0.075, now + 2e-3);
      nGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.02);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      nSrc.start(now);
      nSrc.stop(now + 0.025);
    }
    if (up && boost >= 1.22) {
      const shimmer = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      shimmer.type = "sine";
      shimmer.frequency.setValueAtTime(boost >= 1.35 ? 880 : 659.25, now);
      shimmer.frequency.exponentialRampToValueAtTime(boost >= 1.35 ? 1318.5 : 987.77, now + 0.055);
      sGain.gain.setValueAtTime(1e-3, now);
      sGain.gain.linearRampToValueAtTime(0.065, now + 4e-3);
      sGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.065);
      shimmer.connect(sGain);
      sGain.connect(out);
      shimmer.start(now);
      shimmer.stop(now + 0.072);
    }
  }
  /** Crisp mechanical solenoid snap + spring kick for Auto-Plunger in the shooter lane */
  playAutoPlungerSolenoid() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const thump = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thump.type = "triangle";
    thump.frequency.setValueAtTime(300, now);
    thump.frequency.exponentialRampToValueAtTime(64, now + 0.085);
    tGain.gain.setValueAtTime(1e-3, now);
    tGain.gain.linearRampToValueAtTime(0.28, now + 3e-3);
    tGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.095);
    thump.connect(tGain);
    tGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.1);
    if (this.noiseBuffer) {
      const snap = this.ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2600, now);
      bp.Q.value = 3;
      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(1e-3, now);
      sGain.gain.linearRampToValueAtTime(0.18, now + 2e-3);
      sGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.026);
      snap.connect(bp);
      bp.connect(sGain);
      sGain.connect(out);
      snap.start(now);
      snap.stop(now + 0.032);
    }
    const spring = this.ctx.createOscillator();
    const spGain = this.ctx.createGain();
    spring.type = "sine";
    spring.frequency.setValueAtTime(220, now + 0.015);
    spring.frequency.exponentialRampToValueAtTime(740, now + 0.17);
    spGain.gain.setValueAtTime(1e-3, now + 0.015);
    spGain.gain.linearRampToValueAtTime(0.13, now + 0.025);
    spGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.19);
    spring.connect(spGain);
    spGain.connect(out);
    spring.start(now + 0.015);
    spring.stop(now + 0.2);
  }
  /** Delicate crystalline timing tick when the plunger needle enters the Skill Shot sweet spot */
  playSkillShotSweetTick() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1567.98, now);
    osc.frequency.exponentialRampToValueAtTime(2093, now + 0.045);
    g.gain.setValueAtTime(1e-3, now);
    g.gain.linearRampToValueAtTime(0.065, now + 4e-3);
    g.gain.exponentialRampToValueAtTime(8e-4, now + 0.06);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.068);
  }
  playSkillShotFanfare(isSuper) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const notes = isSuper ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === notes.length - 1 ? "sine" : "triangle";
      const t = now + idx * 0.052;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(1e-3, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 8e-3);
      gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.3);
      osc.connect(gain);
      gain.connect(out);
      if (this.voiceReverb && idx >= notes.length - 2) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }
  playSpinnerTick(speedFactor = 1) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    const f = 880 + Math.min(820, speedFactor * 380);
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + 0.02);
    gain.gain.setValueAtTime(1e-3, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 2e-3);
    gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.024);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.028);
  }
  /** Subtle crisp rubber-kicker tick + prismatic ping for anti-stuck micro-bouncers */
  playBouncerKick() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const tick = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    tick.type = "triangle";
    tick.frequency.setValueAtTime(400, now);
    tick.frequency.exponentialRampToValueAtTime(150, now + 0.042);
    tGain.gain.setValueAtTime(1e-3, now);
    tGain.gain.linearRampToValueAtTime(0.11, now + 3e-3);
    tGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.048);
    tick.connect(tGain);
    tGain.connect(out);
    tick.start(now);
    tick.stop(now + 0.054);
    const ping = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    ping.type = "sine";
    ping.frequency.setValueAtTime(1180, now);
    ping.frequency.exponentialRampToValueAtTime(1520, now + 0.038);
    pGain.gain.setValueAtTime(1e-3, now);
    pGain.gain.linearRampToValueAtTime(0.05, now + 3e-3);
    pGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.048);
    ping.connect(pGain);
    pGain.connect(out);
    ping.start(now);
    ping.stop(now + 0.054);
  }
  playMeteorSmash(combo = 1) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const pitchBoost = 1 + Math.min(combo, 10) * 0.065;
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(185 * pitchBoost, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    subGain.gain.setValueAtTime(1e-3, now);
    subGain.gain.linearRampToValueAtTime(0.26, now + 4e-3);
    subGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.16);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.17);
    [660, 990, 1320].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      const t = now + idx * 0.022;
      osc.frequency.setValueAtTime(freq * pitchBoost, t);
      osc.frequency.exponentialRampToValueAtTime(freq * pitchBoost * 1.16, t + 0.12);
      g.gain.setValueAtTime(1e-3, t);
      g.gain.linearRampToValueAtTime(0.11, t + 5e-3);
      g.gain.exponentialRampToValueAtTime(8e-4, t + 0.14);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }
  playLockChime(lockNumber) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const base = 330 + lockNumber * 110;
    [base, base * 1.25, base * 1.5, base * 2].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      const t = now + idx * 0.058;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(1e-3, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 8e-3);
      gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.3);
      osc.connect(gain);
      gain.connect(out);
      if (this.voiceReverb) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }
  playCrystalChime() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    [523.25, 659.25, 987.77, 1318.5].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      const t = now + idx * 0.04;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(1e-3, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 8e-3);
      gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.36);
      osc.connect(gain);
      gain.connect(out);
      if (this.voiceReverb) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }
  playMouthChomp() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const sub = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const sGain = this.ctx.createGain();
    sub.type = "sawtooth";
    sub.frequency.setValueAtTime(150, now);
    sub.frequency.exponentialRampToValueAtTime(44, now + 0.22);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.22);
    sGain.gain.setValueAtTime(1e-3, now);
    sGain.gain.linearRampToValueAtTime(0.26, now + 6e-3);
    sGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.25);
    sub.connect(lp);
    lp.connect(sGain);
    sGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.26);
    [392, 523.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      const t = now + 0.05 + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(1e-3, t);
      g.gain.linearRampToValueAtTime(0.13, t + 8e-3);
      g.gain.exponentialRampToValueAtTime(8e-4, t + 0.34);
      osc.connect(g);
      g.connect(out);
      if (this.voiceReverb) g.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }
  playExtraBallFanfare() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const notes = [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
      const t = now + idx * 0.058;
      osc.frequency.setValueAtTime(f, t);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2600, t);
      gain.gain.setValueAtTime(1e-3, t);
      gain.gain.linearRampToValueAtTime(0.125, t + 8e-3);
      gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.44);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      if (this.voiceReverb && idx >= notes.length - 3) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }
  playMultiballFanfare(ballCount) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const notes = ballCount >= 4 ? [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5] : [220, 277.18, 329.63, 440, 554.37, 659.25];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      const t = now + idx * 0.062;
      osc.frequency.setValueAtTime(f, t);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2200, t);
      lp.frequency.exponentialRampToValueAtTime(900, t + 0.24);
      gain.gain.setValueAtTime(1e-3, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 8e-3);
      gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.28);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      if (this.voiceReverb && idx >= notes.length - 2) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }
  playPrismaticSource() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const chord = [196, 293.66, 392, 493.88, 587.33, 783.99, 1174.66];
    chord.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.025, t + 0.5);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(1100, t + 0.55);
      gain.gain.setValueAtTime(1e-3, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.56);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      if (this.voiceReverb) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }
  /** Crisp mechanical rubber kickback + post retraction clack for one-time side lane save posts */
  playSideLaneSave() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const kick = this.ctx.createOscillator();
    const kGain = this.ctx.createGain();
    kick.type = "triangle";
    kick.frequency.setValueAtTime(320, now);
    kick.frequency.exponentialRampToValueAtTime(90, now + 0.088);
    kGain.gain.setValueAtTime(1e-3, now);
    kGain.gain.linearRampToValueAtTime(0.26, now + 3e-3);
    kGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.1);
    kick.connect(kGain);
    kGain.connect(out);
    kick.start(now);
    kick.stop(now + 0.11);
    [523.25, 783.99, 1046.5].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      const t = now + idx * 0.035;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(1e-3, t);
      g.gain.linearRampToValueAtTime(0.125, t + 6e-3);
      g.gain.exponentialRampToValueAtTime(8e-4, t + 0.17);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.19);
    });
    const retract = this.ctx.createOscillator();
    const rLp = this.ctx.createBiquadFilter();
    const rGain = this.ctx.createGain();
    retract.type = "triangle";
    retract.frequency.setValueAtTime(520, now + 0.08);
    retract.frequency.exponentialRampToValueAtTime(140, now + 0.16);
    rLp.type = "lowpass";
    rLp.frequency.setValueAtTime(1400, now + 0.08);
    rGain.gain.setValueAtTime(1e-3, now + 0.08);
    rGain.gain.linearRampToValueAtTime(0.11, now + 0.084);
    rGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.17);
    retract.connect(rLp);
    rLp.connect(rGain);
    rGain.connect(out);
    retract.start(now + 0.08);
    retract.stop(now + 0.18);
  }
  /** Bold 1980s retro synthwave arpeggio fanfare for Retro Wizard Mode! */
  playWizardModeFanfare() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const arp = [220, 277.18, 329.63, 440, 554.37, 659.25, 880, 1108.73, 1318.5];
    arp.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(1e3, t + 0.34);
      g.gain.setValueAtTime(1e-3, t);
      g.gain.linearRampToValueAtTime(0.11, t + 8e-3);
      g.gain.exponentialRampToValueAtTime(8e-4, t + 0.36);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      if (this.voiceReverb && idx >= arp.length - 3) g.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.38);
    });
    const bass = this.ctx.createOscillator();
    const bLp = this.ctx.createBiquadFilter();
    const bGain = this.ctx.createGain();
    bass.type = "sawtooth";
    bass.frequency.setValueAtTime(110, now);
    bass.frequency.exponentialRampToValueAtTime(55, now + 0.72);
    bLp.type = "lowpass";
    bLp.frequency.setValueAtTime(420, now);
    bLp.frequency.exponentialRampToValueAtTime(160, now + 0.72);
    bGain.gain.setValueAtTime(1e-3, now);
    bGain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    bGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.78);
    bass.connect(bLp);
    bLp.connect(bGain);
    bGain.connect(out);
    bass.start(now);
    bass.stop(now + 0.82);
  }
  playBumper(pitchIndex = 0) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const bass = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    bass.type = "sine";
    bass.frequency.setValueAtTime(155, now);
    bass.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    bGain.gain.setValueAtTime(1e-3, now);
    bGain.gain.linearRampToValueAtTime(0.3, now + 3e-3);
    bGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.135);
    bass.connect(bGain);
    bGain.connect(out);
    bass.start(now);
    bass.stop(now + 0.145);
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2600, now);
      bp.Q.value = 2.8;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(1e-3, now);
      nGain.gain.linearRampToValueAtTime(0.15, now + 2e-3);
      nGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.02);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      nSrc.start(now);
      nSrc.stop(now + 0.025);
    }
    const freqs = [523.25, 659.25, 783.99];
    const f = freqs[pitchIndex % freqs.length];
    const ping = this.ctx.createOscillator();
    const pLp = this.ctx.createBiquadFilter();
    const pGain = this.ctx.createGain();
    ping.type = "triangle";
    ping.frequency.setValueAtTime(f, now);
    ping.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.085);
    pLp.type = "lowpass";
    pLp.frequency.setValueAtTime(2200, now);
    pGain.gain.setValueAtTime(1e-3, now);
    pGain.gain.linearRampToValueAtTime(0.13, now + 4e-3);
    pGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.115);
    ping.connect(pLp);
    pLp.connect(pGain);
    pGain.connect(out);
    ping.start(now);
    ping.stop(now + 0.125);
  }
  playTarget(index, isDrop) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const scale = [392, 440, 523.25, 587.33, 659.25];
    const freq = scale[Math.abs(index) % scale.length];
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(isDrop ? 2900 : 2400, now);
      bp.Q.value = 3;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(1e-3, now);
      nGain.gain.linearRampToValueAtTime(0.13, now + 2e-3);
      nGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.018);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      nSrc.start(now);
      nSrc.stop(now + 0.022);
    }
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = isDrop ? "triangle" : "sawtooth";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * (isDrop ? 0.78 : 1.18), now + 0.11);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(isDrop ? 1800 : 2100, now);
    lp.frequency.exponentialRampToValueAtTime(700, now + 0.12);
    gain.gain.setValueAtTime(1e-3, now);
    gain.gain.linearRampToValueAtTime(0.145, now + 4e-3);
    gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.135);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.145);
  }
  playSlingshot() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(76, now + 0.082);
    gain.gain.setValueAtTime(1e-3, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 3e-3);
    gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1950, now);
      bp.Q.value = 2.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(1e-3, now);
      nGain.gain.linearRampToValueAtTime(0.16, now + 2e-3);
      nGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.022);
      nSrc.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      nSrc.start(now);
      nSrc.stop(now + 0.026);
    }
    const twang = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    twang.type = "sine";
    twang.frequency.setValueAtTime(620, now);
    twang.frequency.exponentialRampToValueAtTime(380, now + 0.055);
    tGain.gain.setValueAtTime(1e-3, now);
    tGain.gain.linearRampToValueAtTime(0.075, now + 3e-3);
    tGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.06);
    twang.connect(tGain);
    tGain.connect(out);
    twang.start(now);
    twang.stop(now + 0.066);
  }
  playPlungerLaunch(power, isPrecision = false) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const p = Math.max(0.25, Math.min(1, power));
    const thump = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thump.type = "triangle";
    thump.frequency.setValueAtTime(150 + p * 85, now);
    thump.frequency.exponentialRampToValueAtTime(64, now + 0.085);
    tGain.gain.setValueAtTime(1e-3, now);
    tGain.gain.linearRampToValueAtTime(0.24, now + 3e-3);
    tGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.095);
    thump.connect(tGain);
    tGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.105);
    const sweep = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sweep.type = "sine";
    sweep.frequency.setValueAtTime(175 + p * 145, now + 8e-3);
    sweep.frequency.exponentialRampToValueAtTime(540 + p * 280, now + 0.19);
    sGain.gain.setValueAtTime(1e-3, now + 8e-3);
    sGain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    sGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.21);
    sweep.connect(sGain);
    sGain.connect(out);
    sweep.start(now + 8e-3);
    sweep.stop(now + 0.22);
    if (isPrecision) {
      [1046.5, 1567.98].forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        const t = now + 0.015 + idx * 0.032;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(1e-3, t);
        g.gain.linearRampToValueAtTime(0.11, t + 6e-3);
        g.gain.exponentialRampToValueAtTime(8e-4, t + 0.24);
        osc.connect(g);
        g.connect(out);
        if (this.voiceReverb) g.connect(this.voiceReverb);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    }
  }
  playRampSweep(combo) {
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
      osc.type = idx % 2 === 0 ? "triangle" : "sawtooth";
      osc.frequency.setValueAtTime(n * boost, t);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(950, t + 0.18);
      gain.gain.setValueAtTime(1e-3, t);
      gain.gain.linearRampToValueAtTime(0.115, t + 6e-3);
      gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.2);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      if (this.voiceReverb && idx >= 3) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }
  playPortalWarp() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.42);
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(75, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(1e-3, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.44);
    osc.connect(gain);
    gain.connect(out);
    if (this.voiceReverb) gain.connect(this.voiceReverb);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.46);
    lfo.stop(now + 0.46);
  }
  playMagneticHoldCapture() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.92);
    sub.type = "sine";
    sub.frequency.setValueAtTime(72, now);
    sub.frequency.exponentialRampToValueAtTime(142, now + 0.92);
    lfo.frequency.setValueAtTime(16, now);
    lfo.frequency.exponentialRampToValueAtTime(46, now + 0.92);
    lfoGain.gain.setValueAtTime(34, now);
    lfoGain.gain.linearRampToValueAtTime(62, now + 0.92);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(360, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.92);
    filter.Q.value = 3.8;
    gain.gain.setValueAtTime(1e-3, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.035);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.86);
    gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.95);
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
  playMagneticHoldRelease() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const osc = this.ctx.createOscillator();
    const snap = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const snapGain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(1780, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.27);
    snap.type = "square";
    snap.frequency.setValueAtTime(1180, now);
    snap.frequency.exponentialRampToValueAtTime(240, now + 0.055);
    sub.type = "sine";
    sub.frequency.setValueAtTime(185, now);
    sub.frequency.exponentialRampToValueAtTime(44, now + 0.24);
    gain.gain.setValueAtTime(1e-3, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 8e-3);
    gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.32);
    snapGain.gain.setValueAtTime(1e-3, now);
    snapGain.gain.linearRampToValueAtTime(0.16, now + 4e-3);
    snapGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.065);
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
  playTrapDoorChime() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const chord = [293.66, 440, 587.33, 739.99];
    chord.forEach((f, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.05;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(1e-3, t);
      gain.gain.linearRampToValueAtTime(0.135, t + 8e-3);
      gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.36);
      osc.connect(gain);
      gain.connect(out);
      if (this.voiceReverb) gain.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }
  playRockRiff() {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const roots = [164.81, 196, 220, 246.94];
    roots.forEach((root, idx) => {
      const t = now + idx * 0.11;
      [root, root * 1.5].forEach((freq) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, t);
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1650, t);
        lp.frequency.exponentialRampToValueAtTime(620, t + 0.16);
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.095, t + 6e-3);
        gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.17);
        osc.connect(lp);
        lp.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.18);
      });
    });
  }
  playRollover(index) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const notes = [587.33, 739.99, 880];
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(notes[Math.abs(index) % notes.length], now);
    gain.gain.setValueAtTime(1e-3, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 4e-3);
    gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.13);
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
  playDrain(kind = "ball_end") {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const thud = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thud.type = "sine";
    thud.frequency.setValueAtTime(kind === "multiball" ? 128 : 148, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    tGain.gain.setValueAtTime(1e-3, now);
    tGain.gain.linearRampToValueAtTime(kind === "multiball" ? 0.16 : 0.22, now + 6e-3);
    tGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.11);
    thud.connect(tGain);
    tGain.connect(out);
    thud.start(now);
    thud.stop(now + 0.12);
    if (this.noiseBuffer) {
      const clack = this.ctx.createBufferSource();
      clack.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1450, now);
      bp.Q.value = 2.4;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(kind === "multiball" ? 0.11 : 0.16, now);
      nGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.032);
      clack.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      clack.start(now);
      clack.stop(now + 0.038);
    }
    if (kind === "multiball") {
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(246.94, now + 0.01);
      osc.frequency.exponentialRampToValueAtTime(123.47, now + 0.22);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(640, now + 0.01);
      lp.frequency.exponentialRampToValueAtTime(220, now + 0.22);
      gain.gain.setValueAtTime(1e-3, now + 0.01);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.24);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      osc.start(now + 0.01);
      osc.stop(now + 0.26);
      return;
    }
    this.duckBgm(850);
    const notes = [392, 329.63, 246.94];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const t = now + 0.045 + idx * 0.135;
      const isLast = idx === notes.length - 1;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * (isLast ? 0.96 : 0.99), t + (isLast ? 0.34 : 0.15));
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1250 - idx * 180, t);
      lp.frequency.exponentialRampToValueAtTime(340, t + (isLast ? 0.36 : 0.16));
      g.gain.setValueAtTime(1e-3, t);
      g.gain.linearRampToValueAtTime(isLast ? 0.19 : 0.155, t + 0.012);
      g.gain.exponentialRampToValueAtTime(8e-4, t + (isLast ? 0.38 : 0.18));
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      if (this.voiceReverb && isLast) g.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + (isLast ? 0.42 : 0.2));
      if (isLast) {
        const sub = this.ctx.createOscillator();
        const sg = this.ctx.createGain();
        sub.type = "sine";
        sub.frequency.setValueAtTime(freq * 0.5, t);
        sg.gain.setValueAtTime(1e-3, t);
        sg.gain.linearRampToValueAtTime(0.13, t + 0.018);
        sg.gain.exponentialRampToValueAtTime(8e-4, t + 0.38);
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
  playGameOver() {
    this.inGameOverMusic = true;
    this.gameOverDuckScale = 1;
    if (this.ambientSynth && this.bgmStarted) {
      this.ambientSynth.stop();
      this.bgmStarted = false;
    }
    this.playGameOverThemeTrack();
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    const subDrop = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subDrop.type = "sine";
    subDrop.frequency.setValueAtTime(110, now);
    subDrop.frequency.exponentialRampToValueAtTime(41.2, now + 0.55);
    subGain.gain.setValueAtTime(1e-3, now);
    subGain.gain.linearRampToValueAtTime(0.24, now + 0.018);
    subGain.gain.exponentialRampToValueAtTime(8e-4, now + 0.65);
    subDrop.connect(subGain);
    subGain.connect(out);
    subDrop.start(now);
    subDrop.stop(now + 0.7);
    const melody = [
      { freq: 329.63, t: 0.08, dur: 0.52 },
      // E4
      { freq: 293.66, t: 0.42, dur: 0.48 },
      // D4
      { freq: 261.63, t: 0.76, dur: 0.52 },
      // C4 (sad b6 color)
      { freq: 246.94, t: 1.14, dur: 0.56 },
      // B3
      { freq: 196, t: 1.54, dur: 0.62 },
      // G3
      { freq: 164.81, t: 1.98, dur: 1.65 }
      // E3 final hollow resolve
    ];
    melody.forEach((note, idx) => {
      if (!this.ctx) return;
      const t = now + note.t;
      const isFinal = idx === melody.length - 1;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = isFinal ? "sine" : "triangle";
      osc.frequency.setValueAtTime(note.freq, t);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(isFinal ? 1150 : 1450, t);
      lp.frequency.exponentialRampToValueAtTime(340, t + note.dur);
      g.gain.setValueAtTime(1e-3, t);
      g.gain.linearRampToValueAtTime(isFinal ? 0.16 : 0.13, t + 0.03);
      g.gain.exponentialRampToValueAtTime(8e-4, t + note.dur);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      if (this.voiceReverb) g.connect(this.voiceReverb);
      osc.start(t);
      osc.stop(t + note.dur + 0.06);
    });
    const padStart = now + 0.72;
    const padNotes = [82.41, 123.47, 196, 185];
    padNotes.forEach((pf, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "sine" : "sawtooth";
      osc.frequency.setValueAtTime(pf, padStart);
      osc.detune.setValueAtTime((idx - 1.5) * 6, padStart);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(640, padStart);
      lp.frequency.exponentialRampToValueAtTime(210, padStart + 2.5);
      g.gain.setValueAtTime(1e-3, padStart);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.055, padStart + 0.28);
      g.gain.exponentialRampToValueAtTime(8e-4, padStart + 2.6);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      if (this.voiceReverb) g.connect(this.voiceReverb);
      osc.start(padStart);
      osc.stop(padStart + 2.7);
    });
  }
  playNudge(tilt) {
    if (!this.sfxEnabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const out = this.getSfxOut();
    if (!tilt) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.1);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 5e-3);
      gain.gain.exponentialRampToValueAtTime(8e-4, now + 0.12);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.13);
      return;
    }
    [220, 146.83].forEach((freq, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, t + 0.16);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(780, t);
      gain.gain.setValueAtTime(1e-3, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 8e-3);
      gain.gain.exponentialRampToValueAtTime(8e-4, t + 0.2);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }
  finishActiveVoice() {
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
  startVoiceClipNow(clipKey) {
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
      const durMs = Math.max(800, buf.duration * 1e3);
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
  /**
   * Plays a pre-recorded warm, natural human voiceover clip on a strict single channel
   * with a clean short queue so announcer voices never overlap.
   */
  playVoiceClip(clipKey) {
    if (!this.voiceEnabled) return false;
    if (clipKey === "secret_clue") {
      if (this.playedOnceVoiceClips.has(clipKey)) {
        return false;
      }
      this.playedOnceVoiceClips.add(clipKey);
    }
    if (this.isVoicePlaying) {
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
  announce(_phrase, _tone = "hype", clipKey) {
    if (!this.voiceEnabled) return;
    if (clipKey) {
      this.playVoiceClip(clipKey);
    }
  }
};

// tables-src/prismatic/src/config.ts
var TABLE_W = 540;
var TABLE_H = 900;
var PLUNGER_X = 508;
var PLUNGER_LEFT_WALL = 484;
var BALL_RADIUS = 12;
var MAX_BALLS_PER_GAME = 3;
var EVO_ART_CATALOG = [
  {
    id: "prism_portal",
    title: "PRISM PORTAL",
    subtitle: "Full-Spectrum Archway",
    src: "assets/art/evo_prism_portal.jpg",
    accentColor: "#ff7b00",
    beamHue: 28,
    cityBonusLabel: "PORTAL +25%"
  },
  {
    id: "spectrum_sphere",
    title: "SPECTRUM SPHERE",
    subtitle: "Geometric Refracted Orb",
    src: "assets/art/evo_spectrum_sphere.jpg",
    accentColor: "#00e5ff",
    beamHue: 192,
    cityBonusLabel: "BUMP +25%"
  },
  {
    id: "summit_spectrum",
    title: "SUMMIT SPECTRUM",
    subtitle: "Cosmic Starburst Ridge",
    src: "assets/art/evo_summit_spectrum.jpg",
    accentColor: "#ff2e93",
    beamHue: 330,
    cityBonusLabel: "RAMP +25%"
  },
  {
    id: "prism_citadel",
    title: "PRISM CITADEL",
    subtitle: "Faceted Glass Metropolis",
    src: "assets/art/evo_prism_citadel.jpg",
    accentColor: "#ffd400",
    beamHue: 48,
    cityBonusLabel: "TARGET +25%"
  },
  {
    id: "twilight_bay",
    title: "TWILIGHT BAY",
    subtitle: "Signal Sunset Coastline",
    src: "assets/art/evo_twilight_bay.jpg",
    accentColor: "#ff5e3a",
    beamHue: 14,
    cityBonusLabel: "TRAP +30%"
  },
  {
    id: "chromatic_pulse",
    title: "CHROMATIC PULSE",
    subtitle: "1970s Light Beam Study",
    src: "assets/art/evo_chromatic_pulse.jpg",
    accentColor: "#39ff14",
    beamHue: 112,
    cityBonusLabel: "COMBO +25%"
  },
  {
    id: "horizon_vision",
    title: "HORIZON VISION",
    subtitle: "Refracted Prism Skyline",
    src: "assets/art/evo_horizon_vision.jpg",
    accentColor: "#38bdf8",
    beamHue: 204,
    cityBonusLabel: "SPINNER +30%"
  },
  {
    id: "nebula_vortex",
    title: "NEBULA VORTEX",
    subtitle: "Deep Space Spiral Spectrum",
    src: "assets/art/evo_nebula_vortex.jpg",
    accentColor: "#c084fc",
    beamHue: 282,
    cityBonusLabel: "VAULT +30%"
  }
];
var ART_STYLE_FILTERS = [
  {
    id: "original",
    title: "ORIGINAL ART",
    subtitle: "Pure Creator Palette",
    cssFilter: "none",
    tintHex: "#ffffff",
    emissiveBoost: 0.24,
    accentColor: "#ffd400"
  },
  {
    id: "prism_chrome",
    title: "PRISM CHROME",
    subtitle: "High-Contrast Arcade Glass",
    cssFilter: "contrast(1.16) saturate(1.42) brightness(1.04)",
    tintHex: "#eef8ff",
    emissiveBoost: 0.34,
    accentColor: "#00e5ff"
  },
  {
    id: "neon_visor",
    title: "NEON VISOR",
    subtitle: "Retro Cyber Magenta & Cyan",
    cssFilter: "contrast(1.2) saturate(1.6) hue-rotate(-18deg)",
    tintHex: "#ffd8f4",
    emissiveBoost: 0.38,
    accentColor: "#ff2e93"
  },
  {
    id: "cyber_holo",
    title: "CYBER HOLO",
    subtitle: "Electric Teal Matrix Spin",
    cssFilter: "contrast(1.15) saturate(1.38) hue-rotate(42deg) brightness(1.02)",
    tintHex: "#c8fff2",
    emissiveBoost: 0.36,
    accentColor: "#00f5d4"
  },
  {
    id: "solar_synth",
    title: "SOLAR SYNTH",
    subtitle: "1970s Warm Prism Glow",
    cssFilter: "contrast(1.18) saturate(1.52) sepia(0.14) hue-rotate(-10deg)",
    tintHex: "#ffe5c2",
    emissiveBoost: 0.35,
    accentColor: "#ff7b00"
  },
  {
    id: "ultraviolet",
    title: "ULTRAVIOLET",
    subtitle: "Blacklight Crystal Refraction",
    cssFilter: "contrast(1.22) saturate(1.65) hue-rotate(24deg) brightness(0.98)",
    tintHex: "#e2ccff",
    emissiveBoost: 0.4,
    accentColor: "#a855f7"
  }
];
var GAME_MODES = [
  {
    id: "prism_rush",
    name: "PRISM RUSH",
    shortName: "RUSH",
    icon: "\u26A1",
    ruleTag: "RAMPS 2.5X",
    artId: "prism_portal",
    artStyleId: "prism_chrome",
    primaryColor: "#00e5ff",
    secondaryColor: "#ff2e93",
    primaryHue: 192,
    secondaryHue: 330,
    voClip: "mode_prism_rush"
  },
  {
    id: "vault_heist",
    name: "VAULT HEIST",
    shortName: "VAULT",
    icon: "\u{1F512}",
    ruleTag: "6-RAMP LOCK",
    artId: "prism_citadel",
    artStyleId: "cyber_holo",
    primaryColor: "#39ff14",
    secondaryColor: "#ffd400",
    primaryHue: 118,
    secondaryHue: 48,
    voClip: "mode_vault_heist"
  },
  {
    id: "crystal_cavern",
    name: "CRYSTAL CAVERN",
    shortName: "CAVERN",
    icon: "\u{1F48E}",
    ruleTag: "CAVE + DROPS",
    artId: "spectrum_sphere",
    artStyleId: "ultraviolet",
    primaryColor: "#a855f7",
    secondaryColor: "#00e5ff",
    primaryHue: 274,
    secondaryHue: 192,
    voClip: "mode_crystal_cavern"
  },
  {
    id: "neon_overdrive",
    name: "NEON OVERDRIVE",
    shortName: "NEON",
    icon: "\u{1F525}",
    ruleTag: "BUMP + SPIN 3X",
    artId: "chromatic_pulse",
    artStyleId: "solar_synth",
    primaryColor: "#ff7b00",
    secondaryColor: "#ff2e93",
    primaryHue: 28,
    secondaryHue: 332,
    voClip: "mode_neon_overdrive"
  },
  {
    id: "cyber_grid",
    name: "CYBER GRID",
    shortName: "GRID",
    icon: "\u{1F310}",
    ruleTag: "PORTAL + DROPS",
    artId: "horizon_vision",
    artStyleId: "neon_visor",
    primaryColor: "#00f5d4",
    secondaryColor: "#3b82f6",
    primaryHue: 168,
    secondaryHue: 218,
    voClip: "mode_cyber_grid"
  },
  {
    id: "prismatic_source",
    name: "PRISMATIC SOURCE",
    shortName: "SOURCE",
    icon: "\u{1F308}",
    ruleTag: "4-BALL 3X",
    artId: "summit_spectrum",
    artStyleId: "prism_chrome",
    primaryColor: "#ff2e93",
    secondaryColor: "#ffd400",
    primaryHue: 330,
    secondaryHue: 48,
    voClip: "mode_prismatic_source"
  }
];
var TYCOON_UPGRADES = [
  {
    key: "rampOverdrive",
    name: "RAMP OVERDRIVE",
    shortDesc: "+35% ramp score & -1 ramp per Vault lock",
    maxLevel: 3,
    baseCost: 40,
    costStep: 90,
    accent: "#00e5ff"
  },
  {
    key: "bumperOverdrive",
    name: "BUMPER SURGE",
    shortDesc: "Higher pop-bumper power & points",
    maxLevel: 3,
    baseCost: 45,
    costStep: 95,
    accent: "#ffd400"
  },
  {
    key: "cabinetArt",
    name: "MODULAR ART",
    shortDesc: "Unlocks Backglass Decals, Front Art & +15% pts",
    maxLevel: 3,
    baseCost: 60,
    costStep: 120,
    accent: "#ff2e93"
  },
  {
    key: "prismLighting",
    name: "PRISM LIGHTING",
    shortDesc: "Boosts cabinet LEDs, bloom & +10% all hits",
    maxLevel: 3,
    baseCost: 50,
    costStep: 100,
    accent: "#a855f7"
  },
  {
    key: "ballSaver",
    name: "BALL SAVER",
    shortDesc: "+0.3s launch save (up to 5.9s)",
    maxLevel: 3,
    baseCost: 30,
    costStep: 70,
    accent: "#38bdf8"
  },
  {
    key: "portalMult",
    name: "PORTAL BOOST",
    shortDesc: "Faster charge & +50% warp bonus",
    maxLevel: 3,
    baseCost: 65,
    costStep: 135,
    accent: "#ff7b00"
  },
  {
    key: "magnetSave",
    name: "MAGNET SAVE",
    shortDesc: "Saves draining balls (1/ball per lvl)",
    maxLevel: 3,
    baseCost: 90,
    costStep: 190,
    accent: "#39ff14"
  },
  {
    key: "wizardShortcut",
    name: "WIZARD SHORTCUT",
    shortDesc: "Lv1: 50% faster Wizard \u2022 Lv2: Instant Wizard!",
    maxLevel: 2,
    baseCost: 300,
    costStep: 500,
    accent: "#ff1744"
  }
];
var BACKGLASS_DECAL_CATALOG = [
  {
    id: "classic_chrome",
    title: "CLASSIC CHROME",
    subtitle: "Clean Mitred Bezel Frame",
    unlockTier: 0,
    accentColor: "#00e5ff",
    secondaryColor: "#ffd400"
  },
  {
    id: "prism_starburst",
    title: "PRISM STARBURST",
    subtitle: "1970s Refractor Rays (CC:BY Evo)",
    unlockTier: 1,
    accentColor: "#ffd400",
    secondaryColor: "#ff2e93"
  },
  {
    id: "laser_horizon",
    title: "LASER HORIZON",
    subtitle: "Vector Grid & Twin Prisms (CC:BY Evo)",
    unlockTier: 2,
    accentColor: "#39ff14",
    secondaryColor: "#00e5ff"
  },
  {
    id: "cosmic_eclipse",
    title: "COSMIC ECLIPSE",
    subtitle: "Full-Spectrum Halo Emblem (CC:BY Evo)",
    unlockTier: 3,
    accentColor: "#ff2e93",
    secondaryColor: "#a855f7"
  }
];
var FRONT_CABINET_ART_CATALOG = [
  {
    id: "brushed_obsidian",
    title: "BRUSHED OBSIDIAN",
    subtitle: "Signature Chrome & Dark Slate",
    unlockTier: 0,
    primaryColor: "#0f172a",
    secondaryColor: "#38bdf8",
    accentColor: "#ffd400"
  },
  {
    id: "spectrum_chevron",
    title: "SPECTRUM CHEVRON",
    subtitle: "Rainbow Arcade Racing Stripes",
    unlockTier: 1,
    primaryColor: "#1e1b4b",
    secondaryColor: "#ff2e93",
    accentColor: "#00e5ff"
  },
  {
    id: "solar_prism",
    title: "SOLAR PRISM",
    subtitle: "1970s Gold & Magenta Facets",
    unlockTier: 2,
    primaryColor: "#2a1205",
    secondaryColor: "#ff7b00",
    accentColor: "#ffd400"
  },
  {
    id: "nebula_chrome",
    title: "NEBULA CHROME",
    subtitle: "Iridescent Cosmic Mirror Finish",
    unlockTier: 3,
    primaryColor: "#170a2e",
    secondaryColor: "#a855f7",
    accentColor: "#39ff14"
  }
];
var VIDEO_MODE_PRESETS = [
  {
    id: "analog_gears",
    title: "ANALOG CLOCKWORK",
    tagline: "Brass & Solenoid Telemetry",
    promptTemplate: "EXPOSING UNDER-PLAYFIELD SOLENOIDS \u2014 CATCH PRISM CORES!",
    style: "gears",
    accent: "#ffd400"
  },
  {
    id: "digital_wireframe",
    title: "WIREFRAME MATRIX",
    tagline: "Vector Oscilloscope Breach",
    promptTemplate: "BREACHING VECTOR BLUEPRINT \u2014 CAPTURE SPECTRUM NODES!",
    style: "wireframe",
    accent: "#00e5ff"
  },
  {
    id: "prism_odyssey",
    title: "SIGNAL TOUR",
    tagline: "Interdimensional Arcana",
    promptTemplate: "HARVESTING REFRACTED LIGHT BEAMS!",
    style: "prism",
    accent: "#ff2e93"
  }
];
var WIREFRAME_ART_CATALOG = [
  {
    id: "prism_lattice",
    title: "PRISM LATTICE",
    subtitle: "Full-Spectrum Arches & Octahedra",
    gridColor: "#00e5ff",
    archColor: "#ff2e93",
    accentColor: "#ffd400",
    gridOpacity: 0.3,
    archOpacity: 0.44,
    accentOpacity: 0.38,
    prismScale: 1,
    prismSpinMult: 1,
    showFloatingPrisms: true,
    showArches: true,
    showFloorRays: true
  },
  {
    id: "synth_horizon",
    title: "SYNTH HORIZON",
    subtitle: "Sunset Magenta & Amber Vector Ribs",
    gridColor: "#ff7b00",
    archColor: "#ff2e93",
    accentColor: "#ffd400",
    gridOpacity: 0.36,
    archOpacity: 0.56,
    accentOpacity: 0.46,
    prismScale: 1.12,
    prismSpinMult: 0.85,
    showFloatingPrisms: true,
    showArches: true,
    showFloorRays: true
  },
  {
    id: "cyber_matrix",
    title: "CYBER MATRIX",
    subtitle: "Electric Cyan & Emerald Circuit Grid",
    gridColor: "#00f5d4",
    archColor: "#39ff14",
    accentColor: "#00e5ff",
    gridOpacity: 0.4,
    archOpacity: 0.5,
    accentOpacity: 0.44,
    prismScale: 0.96,
    prismSpinMult: 1.65,
    showFloatingPrisms: true,
    showArches: true,
    showFloorRays: true
  },
  {
    id: "celestial_aurora",
    title: "CELESTIAL AURORA",
    subtitle: "Violet & Gold Floating Crystal Prisms",
    gridColor: "#a855f7",
    archColor: "#00e5ff",
    accentColor: "#ffd400",
    gridOpacity: 0.28,
    archOpacity: 0.48,
    accentOpacity: 0.42,
    prismScale: 1.24,
    prismSpinMult: 0.55,
    showFloatingPrisms: true,
    showArches: true,
    showFloorRays: true
  },
  {
    id: "minimal_stealth",
    title: "MINIMAL STEALTH",
    subtitle: "Subtle Perimeter Frame Only",
    gridColor: "#38bdf8",
    archColor: "#64748b",
    accentColor: "#94a3b8",
    gridOpacity: 0.14,
    archOpacity: 0.16,
    accentOpacity: 0.12,
    prismScale: 0,
    prismSpinMult: 0.4,
    showFloatingPrisms: false,
    showArches: false,
    showFloorRays: false
  }
];
var WIREFRAME_3D_ELEMENTS = [
  "perimeter_floor_vector_grid",
  "radial_refraction_rays",
  "nested_cabinet_light_frames",
  "flanking_prism_rib_arches",
  "longitudinal_horizon_rails",
  "rear_monumental_wireframe_arch",
  "floating_wireframe_octahedrons_and_prisms"
];
var DEFAULT_UPGRADES = {
  ballSaver: 0,
  portalMult: 0,
  bumperOverdrive: 0,
  magnetSave: 0,
  rampOverdrive: 0,
  cabinetArt: 0,
  prismLighting: 0,
  wizardShortcut: 0
};
var DEFAULT_REMIX = {
  backglassId: "prism_portal",
  cityId: "spectrum_sphere",
  artStyleId: "original",
  wireframeArtId: "prism_lattice",
  backglassDecalId: "classic_chrome",
  frontCabinetArtId: "brushed_obsidian",
  videoPresetId: "analog_gears",
  customPrompt: "",
  wireframeGrid: true,
  voiceoversEnabled: true,
  bgmEnabled: true,
  sfxEnabled: true,
  ambientVolume: 0.72,
  clearTableMode: false
};
function getBackglassDecalById(id) {
  return BACKGLASS_DECAL_CATALOG.find((d) => d.id === id) || BACKGLASS_DECAL_CATALOG[0];
}
function getUpgradeCost(def, currentLevel) {
  if (currentLevel <= 0) return def.baseCost;
  const scale = currentLevel === 1 ? 1 : 3;
  return Math.round((def.baseCost + def.costStep * scale) / 10) * 10;
}
function getArtById(id) {
  return EVO_ART_CATALOG.find((a) => a.id === id) || EVO_ART_CATALOG[0];
}
function getArtStyleById(id) {
  return ART_STYLE_FILTERS.find((s) => s.id === id) || ART_STYLE_FILTERS[0];
}
function registerCustomArt(art) {
  const existingIdx = EVO_ART_CATALOG.findIndex((a) => a.id === art.id);
  if (existingIdx >= 0) {
    EVO_ART_CATALOG[existingIdx] = art;
  } else {
    EVO_ART_CATALOG.push(art);
  }
  return art;
}
function getWireframeArtById(id) {
  return WIREFRAME_ART_CATALOG.find((w) => w.id === id) || WIREFRAME_ART_CATALOG[0];
}
function buildArtPackageManifest(remix) {
  const backglass = getArtById(remix.backglassId);
  const playfield = getArtById(remix.cityId);
  const wireframeStyle = getWireframeArtById(remix.wireframeArtId);
  return {
    packageVersion: "1.1.0",
    title: "PRISMATIC",
    license: "Creative Commons: CC:BY",
    attribution: {
      creator: "Evo",
      plaqueLines: [
        "PRISMATIC",
        "Art & Design by Evo",
        "Creative Commons: CC:BY"
      ],
      finish: "Iridescent prism-edged brushed metal"
    },
    backglass,
    playfield,
    cabinet: {
      finish: "Ridged mirror chrome with sealed matte obsidian case",
      plaque: "Front iridescent attribution plaque under lockdown bar",
      lightingTheme: `${backglass.title} / ${wireframeStyle.title}`
    },
    wireframe3D: {
      style: wireframeStyle,
      playfieldGridEnabled: remix.wireframeGrid,
      elements: [...WIREFRAME_3D_ELEMENTS]
    }
  };
}
function getGameModeById(id) {
  return GAME_MODES.find((m) => m.id === id) || GAME_MODES[0];
}
function getVideoPresetById(id) {
  return VIDEO_MODE_PRESETS.find((v) => v.id === id) || VIDEO_MODE_PRESETS[0];
}

// tables-src/prismatic/src/videoMode.ts
function createInitialVideoMode() {
  return {
    active: false,
    presetId: "analog_gears",
    promptText: "",
    style: "gears",
    timeLeft: 0,
    duration: 10,
    cursorX: 0,
    scoreEarned: 0,
    nodes: [],
    gearAngle: 0,
    phase: 0
  };
}
function startVideoMode(vm, remix) {
  const preset = getVideoPresetById(remix.videoPresetId);
  vm.active = true;
  vm.presetId = preset.id;
  vm.style = preset.style;
  vm.promptText = (remix.customPrompt.trim() || preset.promptTemplate).toUpperCase();
  vm.duration = 9.5;
  vm.timeLeft = vm.duration;
  vm.cursorX = 0;
  vm.scoreEarned = 0;
  vm.gearAngle = 0;
  vm.phase = 0;
  vm.nodes = [];
  for (let i = 0; i < 16; i++) {
    const lane = i * 37 % 100 / 50 - 1;
    const isGlitch = i % 5 === 3;
    vm.nodes.push({
      x: Math.max(-0.82, Math.min(0.82, lane * 0.85)),
      y: -0.15 - i * 0.22,
      kind: isGlitch ? "glitch" : "prism",
      hue: i * 42 % 360,
      caught: false
    });
  }
}
function updateVideoMode(vm, dt, leftPressed, rightPressed, onCatchPrism, onHitGlitch, onComplete) {
  if (!vm.active) return;
  vm.timeLeft = Math.max(0, vm.timeLeft - dt);
  vm.gearAngle += dt * 1.45;
  vm.phase += dt * 3.2;
  const moveDir = (rightPressed ? 1 : 0) - (leftPressed ? 1 : 0);
  vm.cursorX = Math.max(-0.88, Math.min(0.88, vm.cursorX + moveDir * dt * 2.15));
  for (const node of vm.nodes) {
    if (node.caught) continue;
    node.y += dt * 0.42;
    if (node.y >= 0.72 && node.y <= 0.88 && Math.abs(node.x - vm.cursorX) < 0.16) {
      node.caught = true;
      if (node.kind === "prism") {
        const pts = 2500;
        vm.scoreEarned += pts;
        onCatchPrism(pts);
      } else {
        onHitGlitch();
      }
    }
  }
  if (vm.timeLeft <= 0) {
    vm.active = false;
    onComplete(vm.scoreEarned);
  }
}

// tables-src/prismatic/src/secrets.ts
var EasterEggRegistry = class {
  constructor(initialDefs = DEFAULT_EASTER_EGGS) {
    this.definitions = /* @__PURE__ */ new Map();
    this.unlocked = /* @__PURE__ */ new Map();
    for (const def of initialDefs) {
      this.register(def);
    }
  }
  register(def) {
    this.definitions.set(def.id, def);
  }
  unregister(id) {
    this.definitions.delete(id);
    this.unlocked.delete(id);
  }
  evaluate(trigger, ctx, runTimeSeconds) {
    const newlyTriggered = [];
    for (const def of this.definitions.values()) {
      if (def.trigger !== trigger) continue;
      if (!def.repeatable && this.unlocked.has(def.id)) continue;
      if (def.checkUnlock(ctx)) {
        this.unlocked.set(def.id, {
          id: def.id,
          name: def.name,
          category: def.category,
          rewardSummary: def.rewardSummary,
          accentColor: def.accentColor,
          unlockedAtRunTime: runTimeSeconds
        });
        newlyTriggered.push(def);
      }
    }
    return newlyTriggered;
  }
  isUnlocked(id) {
    return this.unlocked.has(id);
  }
  getUnlockedIds() {
    return Array.from(this.unlocked.keys());
  }
  getUnlockedRecords() {
    return Array.from(this.unlocked.values());
  }
  getAllDefinitions() {
    return Array.from(this.definitions.values());
  }
  resetRunUnlocks() {
    this.unlocked.clear();
  }
};
var DEFAULT_EASTER_EGGS = [
  {
    id: "precision_launch",
    name: "PRECISION CALIBRATOR",
    category: "skill_unlock",
    trigger: "precision_skill_shot",
    hint: "Release inside the gold plunger sweet spot and nail the lit E-V-O lane.",
    rewardSummary: "+1 VAULT RAMP \u2022 +1X MULT \u2022 GOLDEN PULSE",
    accentColor: "#ffd400",
    repeatable: true,
    checkUnlock: (ctx) => ctx.precisionSkillShots >= 1
  },
  {
    id: "vault_surge",
    name: "SECRET VAULT SURGE",
    category: "skill_unlock",
    trigger: "skill_shot",
    hint: "Chain 2 consecutive Skill Shots across launches.",
    rewardSummary: "INSTANT VAULT OPEN \u2022 TURBO FLIPPERS \u2022 +25,000",
    accentColor: "#39ff14",
    checkUnlock: (ctx) => ctx.skillShotStreak >= 2
  },
  {
    id: "prism_overclock",
    name: "PRISM OVERCLOCK",
    category: "hidden_mode",
    trigger: "skill_shot",
    hint: "Chain 3 consecutive Skill Shots (or 2 Precision Super Skill Shots).",
    rewardSummary: "100% PORTAL \u2022 SAVE POSTS UP \u2022 SECRET 2-BALL",
    accentColor: "#ff2e93",
    checkUnlock: (ctx) => ctx.skillShotStreak >= 3 || ctx.precisionSkillShots >= 2
  },
  {
    id: "chrome_resonance",
    name: "CHROME RESONANCE",
    category: "easter_egg",
    trigger: "flipper_code",
    hint: "Alternate Left-Right flippers 6 times while staged in the shooter lane.",
    rewardSummary: "+15,000 SECRET BONUS \u2022 CLUE UNLOCKED \u2022 RAINBOW WAVE",
    accentColor: "#00e5ff",
    checkUnlock: (ctx) => ctx.flipperSequence.endsWith("LRLRLR") || ctx.flipperSequence.endsWith("RLRLRL")
  },
  {
    id: "ramp_secret_5",
    name: "PRISM ECHO CHAMBER",
    category: "easter_egg",
    trigger: "ramp_milestone",
    hint: "Loop 5 elevated ramps in a single game to uncover the hidden chamber.",
    rewardSummary: "GROTTO OPEN \u2022 CLUE REVEALED \u2022 +20,000",
    accentColor: "#00e5ff",
    checkUnlock: (ctx) => ctx.totalRampHits >= 5
  },
  {
    id: "ramp_secret_10",
    name: "CHROMATIC OVERDRIVE",
    category: "easter_egg",
    trigger: "ramp_milestone",
    hint: "Loop 10 elevated ramps to awaken the secret prism overdrive chamber.",
    rewardSummary: "MOUTH OPEN \u2022 PORTALS 100% \u2022 POSTS UP \u2022 +40,000",
    accentColor: "#ff2e93",
    checkUnlock: (ctx) => ctx.totalRampHits >= 10
  },
  {
    id: "ramp_secret_15",
    name: "MASTER RAMP VAULT",
    category: "hidden_mode",
    trigger: "ramp_milestone",
    hint: "Loop 15 elevated ramps to crack open the legendary Master Ramp Vault.",
    rewardSummary: "VAULT OPEN \u2022 +1X MULT \u2022 +75,000 MASTER BONUS",
    accentColor: "#ffd400",
    checkUnlock: (ctx) => ctx.totalRampHits >= 15
  }
];

// tables-src/prismatic/src/physics.ts
var VAULT_RAMPS_REQUIRED = 8;
var MULTIBALL_BUILDUP_SEC = 2;
var BALL_SAVE_DURATION_SEC = 5;
var SKILL_SHOT_SWEET_MIN = 0.62;
var SKILL_SHOT_SWEET_MAX = 0.78;
var SKILL_SHOT_WINDOW_SEC = 3.6;
var MODE_OBJECTIVES_REQUIRED = 3;
var WIZARD_REQ_MODES = 6;
var WIZARD_REQ_RAMPS = 18;
var WIZARD_REQ_PORTALS = 3;
var WIZARD_REQ_MULTIBALLS = 2;
var WIZARD_REQ_MISSIONS = 2;
var SECRET_CLUE_LINES = [
  "CLUE 1/4: THE CRYSTAL TREE REMEMBERS THE FIRST BEAM",
  "CLUE 2/4: EIGHT RAMPS SHATTER THE OBSIDIAN VAULT SEAL",
  "CLUE 3/4: BENEATH THE MIRROR LIES THE HIDDEN GROTTO",
  "CLUE 4/4: ALL SPECTRUMS CONVERGE AT THE PRISMATIC SOURCE"
];
var SECRET_CLUE_VO = [
  "First clue uncovered. The crystal tree remembers the first beam of light.",
  "Second clue revealed. Eight ramp shots shatter the obsidian vault seal.",
  "Third clue discovered. Beneath the mirror lies the hidden grotto.",
  "Final clue unlocked! All spectrums converge at the Prismatic Source!"
];
var MISSION_CATALOG = [
  {
    id: "crystal_hurryup",
    title: "CRYSTAL CANYON HURRY-UP",
    objective: "STRIKE CENTER SCULPTURE OR CENTER RAMP!",
    target: 1,
    maxTime: 16,
    reward: 24e3,
    color: "#00e5ff",
    introVo: "Crystal Canyon hurry-up! Hit the crystal centerpiece or center ramp before time runs out!",
    voClip: "mission_crystal_hurryup"
  },
  {
    id: "spectrum_frenzy",
    title: "SPECTRUM FRENZY",
    objective: "HIT 12 SWITCHES, BUMPERS OR TARGETS!",
    target: 12,
    maxTime: 18,
    reward: 22e3,
    color: "#ff2e93",
    introVo: "Spectrum Frenzy engaged! Every bumper, target, and lane lights up for bonus points!",
    voClip: "mission_spectrum_frenzy"
  },
  {
    id: "ramp_rush",
    title: "QUAD RAMP RUSH",
    objective: "CONQUER 4 RAMP SHOTS BEFORE TIMER EXPIRES!",
    target: 4,
    maxTime: 20,
    reward: 28e3,
    color: "#ffd400",
    introVo: "Ramp Rush is on! Nail four ramps before the timer runs out to claim the summit jackpot!",
    voClip: "mission_ramp_rush"
  },
  {
    id: "guardian_awakening",
    title: "GUARDIAN AWAKENING",
    objective: "BASH THE CRYSTAL TREE SCULPTURE 4 TIMES!",
    target: 4,
    maxTime: 22,
    reward: 3e4,
    color: "#39ff14",
    introVo: "Awaken the crystal guardian! Strike the centerpiece four times!",
    voClip: "mission_guardian"
  },
  {
    id: "portal_expedition",
    title: "PORTAL EXPEDITION",
    objective: "WARP THROUGH ALPHA OR OMEGA PORTAL!",
    target: 1,
    maxTime: 20,
    reward: 26e3,
    color: "#a855f7",
    introVo: "Portal Expedition underway! Charge the rift and warp through Alpha or Omega!",
    voClip: "mission_portal"
  }
];
function createEmptyBoardCollection() {
  return {
    leftRamp: false,
    centerRamp: false,
    rightRamp: false,
    ballsBank: false,
    steelBank: false,
    evoLanes: false,
    sculptureBashed: false,
    crystalCavern: false,
    obsidianGrotto: false,
    portalWarped: false
  };
}
function countBoardCollected(bc) {
  return Object.values(bc).filter(Boolean).length;
}
function createEmptyPlayer(upgrades) {
  return {
    score: 0,
    credits: 0,
    ball: 1,
    multiplier: 1,
    evoLit: [false, false, false],
    evoCompletions: 0,
    ballsLit: [false, false, false, false, false],
    steelLit: [false, false, false, false, false],
    rampCombos: 0,
    totalRampHits: 0,
    vaultRampHits: 0,
    vaultOpen: false,
    portalCharge: 55,
    portalsUsed: 0,
    trapDoorsTriggered: 0,
    magnetCharges: upgrades.magnetSave,
    locksLit: 0,
    multiballCount: 0,
    prismaticCharge: 0,
    cavesDiscovered: [false, false],
    cluesFound: [false, false, false, false],
    missionsCompleted: 0,
    nextMissionIndex: 0,
    boardCollected: createEmptyBoardCollection(),
    boardBonusAwarded: false,
    modesCompleted: [],
    modeObjectiveCounts: {},
    wizardQualifiedNotified: false,
    wizardModeCount: 0,
    sideLaneSaves: 0,
    maxBalls: MAX_BALLS_PER_GAME,
    extraBallsEarned: 0,
    ebEvoDone: false,
    ebBallsDone: false,
    ebSteelDone: false,
    ebRampStreak: 0,
    ebLit: false,
    ebWindowTimer: 0,
    skillShotStreak: 0,
    precisionSkillShots: 0,
    totalSkillShots: 0,
    prismVictoryLit: false,
    slingshotHits: 0,
    slingshotTier: 0,
    slingshotBonusBank: 0
  };
}
var PinballTableEngine = class {
  // 0 = full artwork/HUD, 1 = pure structural wireframe + mechanics only
  constructor(audio, upgrades, remix, highScore, lifetimeCredits, onProgressPersist) {
    this.screen = "title";
    this.playerCount = 1;
    this.activePlayerIndex = 0;
    this.highScore = 0;
    this.lifetimeCredits = 0;
    this.creditScoreCarry = 0;
    this.balls = [];
    this.bumpers = [];
    this.centerpiece = {
      x: 246,
      y: 268,
      radius: 23,
      hits: 0,
      hitFlash: 0,
      awakened: false,
      mouthOpen: false,
      mouthOpenTimer: 0,
      mouthOpenAnim: 0,
      mouthChompTimer: 0,
      mouthShots: 0,
      mouthChargeHits: 0
    };
    this.spinner = {
      x: 92,
      y: 345,
      width: 34,
      angle: 0,
      angularVel: 0,
      flash: 0,
      totalSpins: 0,
      tickAccum: 0,
      hitCooldown: 0
    };
    this.rightSpinner = {
      x: 416,
      y: 342,
      width: 34,
      angle: 0,
      angularVel: 0,
      flash: 0,
      totalSpins: 0,
      tickAccum: 0,
      hitCooldown: 0
    };
    this.shotMultiplier = 1;
    this.shotMultTimer = 0;
    this.lastRampId = null;
    this.rampComboTimer = 0;
    this.rampsHitInCombo = /* @__PURE__ */ new Set();
    this.lastSpinnerSide = null;
    this.twinSpinnerTimer = 0;
    this.targets = [];
    this.rollovers = [];
    this.ramps = [];
    this.trapDoors = [];
    this.slingshots = [];
    this.sideLanePosts = [
      {
        id: "left_save_post",
        side: "left",
        x: 38,
        y: 722,
        radius: 12,
        active: true,
        hitFlash: 0,
        retractAnim: 1
      },
      {
        id: "right_save_post",
        side: "right",
        x: 463,
        y: 722,
        radius: 12,
        active: true,
        hitFlash: 0,
        retractAnim: 1
      }
    ];
    this.walls = [];
    this.bouncerPosts = [];
    this.popTargets = [];
    this.popTargetMomentum = 0;
    this.popTargetRespawnTimer = 0;
    this.activeModeId = "prism_rush";
    this.skillShotTimer = 0;
    this.lastLaunchPrecision = false;
    this.plungerOscDir = 1;
    this.plungerFlipperCode = "";
    this.easterEggs = new EasterEggRegistry();
    this.multiballBonusMult = 0;
    this.activePhysicsModifier = "none";
    this.physicsModifierTimer = 0;
    this.meteorStorm = {
      active: false,
      timer: 0,
      duration: 18,
      cooldown: 55,
      spawnTimer: 0,
      stormCombo: 0,
      debrisHits: 0,
      debris: []
    };
    this.activeMission = null;
    this.plungerPull = 0;
    // 0..1
    this.plungerCharging = false;
    this.particles = [];
    this.popups = [];
    this.scoreFeed = [];
    this.activeScienceOverlay = null;
    this.nextScoreFeedId = 1;
    this.nextScienceId = 1;
    this.shockwaves = [];
    this.videoMode = createInitialVideoMode();
    this.callout = null;
    this.telemetry = {
      ballSpeedMph: 0,
      peakSpeedMph: 0,
      comboChain: 0,
      comboTimer: 0,
      tiltWarnings: 0,
      tilted: false,
      ballSaverTimer: 0,
      multiballBuildupTimer: 0,
      lastEvent: "READY",
      flipperPowerMode: "STANDARD",
      flipperPowerMult: 1,
      multiballMode: "none",
      prismaticSourceActive: false,
      prismaticSourceTimer: 0,
      wizardModeActive: false,
      wizardModeTimer: 0,
      wizardModeReady: false,
      wizardProgress: 0,
      wizardJackpots: 0,
      activeModeId: "prism_rush",
      skillShotActive: false,
      skillShotLane: 1,
      autoLaunchFlash: 0,
      lockObjectiveText: "RAMPS 0/3 \u2192 VAULT",
      activeMissionText: "CAVES \u2192 MISSIONS",
      lastClueText: "0/4 CLUES",
      multiballMultiplier: 1,
      physicsModifier: "none",
      physicsModifierLabel: "STANDARD",
      mouthOpen: false,
      extraBallStatusText: "EB: 0/3 BANKS",
      prismLightIntensity: 0,
      prismVictoryLit: false,
      topperEventKind: "none",
      topperEventIntensity: 0
    };
    this.magneticHold = {
      id: "lorentz_flux_trap",
      name: "LORENTZ FLUX TRAP",
      shortLabel: "FLUX TRAP",
      x: 392,
      y: 188,
      radius: 22,
      fieldRadius: 42,
      capturedBallId: null,
      holdTimer: 0,
      holdDuration: 0.95,
      cooldown: 0,
      chargePoints: 0,
      chargeRatio: 0,
      captures: 0,
      pulse: 0,
      spin: 0,
      hue: 188
    };
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeRoll = 0;
    this.shakeTimer = 0;
    this.shakeDuration = 0.2;
    this.shakeIntensity = 0;
    this.shakeDirX = 0;
    this.shakeDirY = 0;
    this.rumbleIntensity = 0;
    this.rumbleTimer = 0;
    this.cabinetRecoilZ = 0;
    this.lastHapticAt = 0;
    this.time = 0;
    this.prismPulse = 0;
    this.prismStartBurstElapsed = -1;
    this.topperEventKind = "none";
    this.topperEventTimer = 0;
    this.topperEventDuration = 0;
    this.magnetFlash = 0;
    this.lockFlash = 0;
    this.railImpacts = [];
    this.railFlashLeft = 0;
    this.railFlashRight = 0;
    this.bonusFlash = 0;
    this.bonusFlashHue = 192;
    this.onModeChanged = null;
    this.unlockedArtTier = 0;
    this.ballSaveStartedForBall = false;
    this.nextBallId = 1;
    this.nextMeteorId = 1;
    this.pendingBallLaunches = [];
    this.ballEndPauseTimer = 0;
    this.gameOverDelayTimer = 0;
    this.pendingBallEndSlingPayout = 0;
    this.clearTableProgress = 0;
    this.audio = audio;
    this.upgrades = { ...upgrades };
    this.remix = { ...remix };
    this.highScore = highScore;
    this.lifetimeCredits = lifetimeCredits;
    this.onProgressPersist = onProgressPersist;
    this.players = [createEmptyPlayer(this.upgrades), createEmptyPlayer(this.upgrades)];
    this.flippers = [
      {
        side: "left",
        pivot: { x: 146, y: 792 },
        length: 76,
        baseRadius: 11,
        tipRadius: 6.5,
        restAngle: 0.44,
        activeAngle: -0.52,
        angle: 0.44,
        prevAngle: 0.44,
        angularVelocity: 0,
        pressed: false
      },
      {
        side: "right",
        pivot: { x: 354, y: 792 },
        length: 76,
        baseRadius: 11,
        tipRadius: 6.5,
        restAngle: Math.PI - 0.44,
        activeAngle: Math.PI + 0.52,
        angle: Math.PI - 0.44,
        prevAngle: Math.PI - 0.44,
        angularVelocity: 0,
        pressed: false
      }
    ];
    this.portals = [
      {
        id: "alpha",
        label: "ALPHA",
        x: 112,
        y: 190,
        radius: 21,
        hue: 192,
        spin: 0,
        flash: 0,
        exitAngle: 0.45
      },
      {
        id: "omega",
        label: "OMEGA",
        x: 392,
        y: 358,
        radius: 21,
        hue: 325,
        spin: 0,
        flash: 0,
        exitAngle: Math.PI - 0.55
      }
    ];
    this.balls = [this.createPlungerBall()];
    this.buildTableGeometry();
    this.setupAttractBall();
  }
  getEffectiveArtTier() {
    const totalUpgrades = (this.upgrades.ballSaver || 0) + (this.upgrades.portalMult || 0) + (this.upgrades.bumperOverdrive || 0) + (this.upgrades.magnetSave || 0) + (this.upgrades.rampOverdrive || 0) + (this.upgrades.cabinetArt || 0) + (this.upgrades.prismLighting || 0) + (this.upgrades.wizardShortcut || 0);
    return Math.min(3, Math.max(this.unlockedArtTier, this.upgrades.cabinetArt || 0, Math.floor(totalUpgrades / 2)));
  }
  getVaultRampsRequired() {
    const base = this.activeModeId === "vault_heist" ? 6 : VAULT_RAMPS_REQUIRED;
    const lockStep = this.players && this.activePlayer ? Math.min(2, this.activePlayer.locksLit) : 0;
    const rampReduction = this.upgrades ? this.upgrades.rampOverdrive || 0 : 0;
    return Math.max(3, base + lockStep - rampReduction);
  }
  get ball() {
    if (this.balls.length === 0) {
      if (this.ballEndPauseTimer > 0 || this.gameOverDelayTimer > 0 || this.screen === "gameover") {
        const dummy = this.createPlungerBall();
        dummy.inPlunger = false;
        dummy.y = TABLE_H + 80;
        return dummy;
      }
      this.balls.push(this.createPlungerBall());
    }
    return this.balls[0];
  }
  get activePlayer() {
    return this.players[this.activePlayerIndex];
  }
  createPlungerBall() {
    return {
      id: this.nextBallId++,
      x: PLUNGER_X,
      y: 826,
      vx: 0,
      vy: 0,
      radius: BALL_RADIUS,
      inPlunger: true,
      hasBeenLaunched: false,
      laneReentryTimer: 0,
      stuckTimer: 0,
      pocketTimer: 0,
      anchorX: PLUNGER_X,
      anchorY: 826,
      elevation: 0,
      activeRampId: null,
      rampT: 0,
      rampSpeed: 0,
      rampAwarded: false,
      rampCooldown: 0,
      trappedDoorId: null,
      trapTimer: 0,
      portalCooldown: 0,
      magneticHoldCooldown: 0,
      trail: []
    };
  }
  resetMagneticHold() {
    this.magneticHold.capturedBallId = null;
    this.magneticHold.holdTimer = 0;
    this.magneticHold.cooldown = 0;
    this.magneticHold.chargePoints = 0;
    this.magneticHold.chargeRatio = 0;
    this.magneticHold.pulse = 0;
  }
  triggerHaptics(pattern, strongMag = 0.45, weakMag = 0.25) {
    if (this.screen !== "playing") return;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - this.lastHapticAt < 28) return;
    this.lastHapticAt = now;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(pattern);
      }
    } catch {
    }
    try {
      if (typeof navigator !== "undefined" && typeof navigator.getGamepads === "function") {
        const pads = navigator.getGamepads();
        const dur = Array.isArray(pattern) ? Math.min(260, pattern.reduce((a, b) => a + b, 0)) : Math.min(220, pattern);
        for (const pad of pads) {
          const act = pad?.vibrationActuator;
          if (act?.playEffect) {
            act.playEffect("dual-rumble", {
              startDelay: 0,
              duration: Math.max(20, dur),
              weakMagnitude: Math.max(0, Math.min(1, weakMag)),
              strongMagnitude: Math.max(0, Math.min(1, strongMag))
            }).catch(() => {
            });
          }
        }
      }
    } catch {
    }
  }
  triggerImpactFeel(opts) {
    if (this.screen !== "playing") return;
    const shake = opts.shake ?? 0;
    if (shake > 0) {
      const dur = opts.duration ?? 0.16;
      this.shakeIntensity = Math.min(11, Math.max(this.shakeIntensity, shake));
      this.shakeDuration = Math.max(this.shakeDuration, dur);
      this.shakeTimer = Math.max(this.shakeTimer, dur);
      this.shakeDirX = opts.dirX ?? (Math.random() - 0.5) * 2;
      this.shakeDirY = opts.dirY ?? -0.8;
    }
    if ((opts.rumble ?? 0) > 0) {
      this.rumbleIntensity = Math.min(1, Math.max(this.rumbleIntensity, opts.rumble ?? 0));
      this.rumbleTimer = Math.max(this.rumbleTimer, opts.rumbleDur ?? 0.28);
    }
    if ((opts.recoilZ ?? 0) !== 0) {
      this.cabinetRecoilZ = Math.max(-0.22, Math.min(0.22, this.cabinetRecoilZ + (opts.recoilZ ?? 0)));
    }
    if (opts.vibrate !== void 0) {
      this.triggerHaptics(opts.vibrate, opts.strongMag ?? 0.45, opts.weakMag ?? 0.28);
    }
  }
  triggerMagneticHoldTest() {
    if (this.screen !== "playing") {
      this.startNewGame();
    }
    const b = this.ball;
    b.inPlunger = false;
    b.hasBeenLaunched = true;
    b.activeRampId = null;
    b.trappedDoorId = null;
    b.elevation = 0;
    b.magneticHoldCooldown = 0;
    this.magneticHold.cooldown = 0;
    this.magneticHold.capturedBallId = null;
    b.x = this.magneticHold.x;
    b.y = this.magneticHold.y;
    b.vx = 0;
    b.vy = -80;
    this.step(1 / 60);
  }
  setupAttractBall() {
    this.balls = [
      {
        id: this.nextBallId++,
        x: 245,
        y: 260,
        vx: 260,
        vy: -320,
        radius: BALL_RADIUS,
        inPlunger: false,
        hasBeenLaunched: true,
        laneReentryTimer: 0,
        stuckTimer: 0,
        pocketTimer: 0,
        anchorX: 245,
        anchorY: 260,
        elevation: 0,
        activeRampId: null,
        rampT: 0,
        rampSpeed: 0,
        rampAwarded: false,
        rampCooldown: 0,
        trappedDoorId: null,
        trapTimer: 0,
        portalCooldown: 0,
        magneticHoldCooldown: 0,
        trail: []
      }
    ];
  }
  buildTableGeometry() {
    this.walls = [];
    const archSteps = 44;
    const cx = 274;
    const cy = 165;
    const rx = 256;
    const ry = 148;
    let prevX = cx - rx;
    let prevY = cy;
    for (let i = 1; i <= archSteps; i++) {
      const a = Math.PI + i / archSteps * Math.PI;
      const nx = cx + Math.cos(a) * rx;
      const ny = cy + Math.sin(a) * ry;
      const isCorner = i <= 6 || i >= archSteps - 5;
      const side = i <= 11 ? "left" : i >= archSteps - 10 ? "right" : "top";
      this.walls.push({
        x1: prevX,
        y1: prevY,
        x2: nx,
        y2: ny,
        restitution: 0.28,
        railSide: side,
        isMitreCorner: isCorner
      });
      prevX = nx;
      prevY = ny;
    }
    this.walls.push({ x1: 18, y1: 165, x2: 18, y2: 755, restitution: 0.74, railSide: "left" });
    this.walls.push({ x1: 530, y1: 165, x2: 530, y2: 865, restitution: 0.65, railSide: "right" });
    this.walls.push({ x1: PLUNGER_LEFT_WALL, y1: 865, x2: 530, y2: 865, restitution: 0.4 });
    this.walls.push({ x1: PLUNGER_LEFT_WALL, y1: 195, x2: PLUNGER_LEFT_WALL, y2: 755, restitution: 0.76, railSide: "right" });
    this.walls.push({ x1: PLUNGER_LEFT_WALL, y1: 755, x2: PLUNGER_LEFT_WALL, y2: 865, restitution: 0.56, railSide: "right" });
    this.walls.push({ x1: PLUNGER_LEFT_WALL, y1: 120, x2: PLUNGER_LEFT_WALL, y2: 195, restitution: 0.68, oneWay: true, railSide: "right" });
    this.walls.push({ x1: 18, y1: 755, x2: 142, y2: 855, restitution: 0.48, railSide: "left", isMitreCorner: true });
    this.walls.push({ x1: 58, y1: 625, x2: 58, y2: 732, restitution: 0.7, railSide: "left" });
    this.walls.push({ x1: 58, y1: 732, x2: 146, y2: 781, restitution: 0.58, railSide: "left", isMitreCorner: true });
    this.walls.push({ x1: PLUNGER_LEFT_WALL, y1: 755, x2: 358, y2: 855, restitution: 0.48, railSide: "right", isMitreCorner: true });
    this.walls.push({ x1: 442, y1: 625, x2: 442, y2: 732, restitution: 0.7, railSide: "right" });
    this.walls.push({ x1: 442, y1: 732, x2: 354, y2: 781, restitution: 0.58, railSide: "right", isMitreCorner: true });
    const laneXs = [150, 212, 274, 336];
    for (const lx of laneXs) {
      this.walls.push({ x1: lx, y1: 92, x2: lx, y2: 156, restitution: 0.74 });
    }
    this.bouncerPosts = [
      // Top E-V-O lane divider rubber caps (prevents balls balancing on divider tops)
      { id: "evo_post_0", x: 150, y: 90, radius: 6.5, kickSpeed: 335, biasX: 0.25, biasY: -0.35, hue: 192, hitFlash: 0 },
      { id: "evo_post_1", x: 212, y: 90, radius: 6.5, kickSpeed: 335, biasX: -0.2, biasY: -0.35, hue: 118, hitFlash: 0 },
      { id: "evo_post_2", x: 274, y: 90, radius: 6.5, kickSpeed: 335, biasX: 0.2, biasY: -0.35, hue: 48, hitFlash: 0 },
      { id: "evo_post_3", x: 336, y: 90, radius: 6.5, kickSpeed: 335, biasX: -0.25, biasY: -0.35, hue: 325, hitFlash: 0 },
      // Left & Right inlane divider top rubber caps (minimal inward bias so outlanes drain naturally)
      { id: "inlane_cap_l", x: 58, y: 623, radius: 7, kickSpeed: 240, biasX: 0.05, biasY: -0.35, hue: 192, hitFlash: 0 },
      { id: "inlane_cap_r", x: 442, y: 623, radius: 7, kickSpeed: 240, biasX: -0.05, biasY: -0.35, hue: 325, hitFlash: 0 },
      // Left & Right slingshot top apex bouncers (prevents balancing on slingshot tips)
      { id: "sling_tip_l", x: 98, y: 634, radius: 7.5, kickSpeed: 420, biasX: 0.55, biasY: -0.65, hue: 328, hitFlash: 0 },
      { id: "sling_tip_r", x: 402, y: 634, radius: 7.5, kickSpeed: 420, biasX: -0.55, biasY: -0.65, hue: 328, hitFlash: 0 },
      // Left & Right upper target-bank pocket deflectors (keeps balls from wedging behind target banks)
      { id: "bank_guard_l", x: 28, y: 372, radius: 7.5, kickSpeed: 410, biasX: 0.85, biasY: -0.35, hue: 48, hitFlash: 0 },
      { id: "bank_guard_r", x: 472, y: 372, radius: 7.5, kickSpeed: 410, biasX: -0.85, biasY: -0.35, hue: 192, hitFlash: 0 }
    ];
    this.slingshots = [
      {
        id: "left_sling",
        ax: 98,
        ay: 636,
        bx: 150,
        by: 734,
        cx: 98,
        cy: 712,
        kickNx: 0.88,
        kickNy: -0.47,
        flash: 0
      },
      {
        id: "right_sling",
        ax: 402,
        ay: 636,
        bx: 350,
        by: 734,
        cx: 402,
        cy: 712,
        kickNx: -0.88,
        kickNy: -0.47,
        flash: 0
      }
    ];
    for (const s of this.slingshots) {
      this.walls.push({ x1: s.ax, y1: s.ay, x2: s.cx, y2: s.cy, restitution: 0.74 });
      this.walls.push({ x1: s.cx, y1: s.cy, x2: s.bx, y2: s.by, restitution: 0.74 });
    }
    this.rollovers = [
      { id: "evo_e", index: 0, letter: "E", x: 181, y: 124, radius: 16, lit: false, flash: 0, cooldown: 0 },
      { id: "evo_v", index: 1, letter: "V", x: 243, y: 124, radius: 16, lit: false, flash: 0, cooldown: 0 },
      { id: "evo_o", index: 2, letter: "O", x: 305, y: 124, radius: 16, lit: false, flash: 0, cooldown: 0 }
    ];
    this.bumpers = [
      { id: "bump_top", x: 246, y: 184, radius: 21, label: "PRISM", hue: 35, hitFlash: 0 },
      { id: "bump_left", x: 160, y: 292, radius: 21, label: "PULSE", hue: 192, hitFlash: 0 },
      { id: "bump_right", x: 332, y: 292, radius: 21, label: "VOLT", hue: 328, hitFlash: 0 }
    ];
    this.targets = [];
    const ballsLetters = ["B", "A", "L", "L", "S"];
    for (let i = 0; i < 5; i++) {
      const y1 = 382 + i * 38;
      const y2 = y1 + 28;
      const x1 = 34 + i * 2.5;
      const x2 = x1 + 2;
      this.targets.push({
        id: `balls_${i}`,
        bank: "BALLS",
        index: i,
        letter: ballsLetters[i],
        x1,
        y1,
        x2,
        y2,
        nx: 1,
        ny: 0,
        isDrop: true,
        dropped: false,
        lit: false,
        hitFlash: 0,
        hue: (i * 55 + 10) % 360
      });
    }
    const steelLetters = ["S", "T", "E", "E", "L"];
    for (let i = 0; i < 5; i++) {
      const y1 = 382 + i * 38;
      const y2 = y1 + 28;
      const x1 = 466 - i * 2.5;
      const x2 = x1 - 2;
      this.targets.push({
        id: `steel_${i}`,
        bank: "STEEL",
        index: i,
        letter: steelLetters[i],
        x1,
        y1,
        x2,
        y2,
        nx: -1,
        ny: 0,
        isDrop: false,
        dropped: false,
        lit: false,
        hitFlash: 0,
        hue: (i * 55 + 185) % 360
      });
    }
    this.ramps = [
      {
        id: "left_prism_ramp",
        name: "LEFT CROSSOVER RAMP",
        hue: 190,
        entry: { x: 102, y: 274 },
        entryRadius: 14.5,
        minEntryVy: -360,
        points: [
          { x: 102, y: 274 },
          { x: 58, y: 175 },
          { x: 84, y: 84 },
          { x: 248, y: 62 },
          { x: 418, y: 92 },
          { x: 448, y: 255 },
          { x: 440, y: 520 },
          { x: 422, y: 695 }
        ],
        exitVelocity: { x: -28, y: 285 },
        flash: 0,
        hits: 0
      },
      {
        id: "center_spectrum_ramp",
        name: "CENTER SPIRAL RAMP",
        hue: 45,
        entry: { x: 326, y: 386 },
        entryRadius: 15,
        minEntryVy: -380,
        points: [
          { x: 326, y: 386 },
          { x: 352, y: 248 },
          { x: 386, y: 132 },
          { x: 306, y: 92 },
          { x: 176, y: 100 },
          { x: 102, y: 168 },
          { x: 78, y: 440 },
          { x: 78, y: 695 }
        ],
        exitVelocity: { x: 28, y: 285 },
        flash: 0,
        hits: 0
      },
      {
        id: "right_overdrive_ramp",
        name: "RIGHT PERIMETER RAMP",
        hue: 325,
        entry: { x: 404, y: 262 },
        entryRadius: 14.5,
        minEntryVy: -360,
        points: [
          { x: 404, y: 262 },
          { x: 446, y: 152 },
          { x: 404, y: 74 },
          { x: 252, y: 50 },
          { x: 90, y: 76 },
          { x: 56, y: 215 },
          { x: 64, y: 520 },
          { x: 78, y: 695 }
        ],
        exitVelocity: { x: 32, y: 275 },
        flash: 0,
        hits: 0
      }
    ];
    for (const ramp of this.ramps) {
      const p0 = ramp.points[0];
      const p1 = ramp.points[1];
      const rdx = p1.x - p0.x;
      const rdy = p1.y - p0.y;
      const rLen = Math.max(1, Math.hypot(rdx, rdy));
      const dirX = rdx / rLen;
      const dirY = rdy / rLen;
      const perpX = -dirY;
      const perpY = dirX;
      const mouthHalf = 21.5;
      const throatHalf = 18.5;
      const wallLen = 26;
      const railSide = ramp.id === "left_prism_ramp" ? "left" : ramp.id === "right_overdrive_ramp" ? "right" : "top";
      for (const sideSign of [-1, 1]) {
        const x1 = p0.x + perpX * mouthHalf * sideSign;
        const y1 = p0.y + perpY * mouthHalf * sideSign;
        const x2 = p0.x + dirX * wallLen + perpX * throatHalf * sideSign;
        const y2 = p0.y + dirY * wallLen + perpY * throatHalf * sideSign;
        this.walls.push({
          x1,
          y1,
          x2,
          y2,
          restitution: 0.84,
          railSide
        });
      }
    }
    this.trapDoors = [
      {
        id: "underground_vault",
        name: "UNDERGROUND VAULT",
        x: 136,
        y: 472,
        radius: 20,
        open: false,
        // Must be unlocked by 3 ramp hits before opening for ball lock!
        openTimer: 0,
        flash: 0,
        hue: 48,
        ejectVel: { x: 220, y: -380 }
      },
      {
        id: "mirror_hideaway",
        name: "OBSIDIAN GROTTO",
        x: 364,
        y: 472,
        radius: 20,
        open: false,
        openTimer: 0,
        flash: 0,
        hue: 280,
        ejectVel: { x: -220, y: -380 }
      }
    ];
    this.popTargets = [
      { id: "pop_l1", x: 118, y: 566, radius: 14, hits: 0, maxHits: 2, active: true, popAnim: 1, hitFlash: 0, hue: 192, respawnTimer: 0 },
      { id: "pop_r1", x: 382, y: 566, radius: 14, hits: 0, maxHits: 2, active: true, popAnim: 1, hitFlash: 0, hue: 328, respawnTimer: 0 },
      { id: "pop_l2", x: 176, y: 622, radius: 14, hits: 0, maxHits: 2, active: true, popAnim: 1, hitFlash: 0, hue: 48, respawnTimer: 0 },
      { id: "pop_r2", x: 324, y: 622, radius: 14, hits: 0, maxHits: 2, active: true, popAnim: 1, hitFlash: 0, hue: 122, respawnTimer: 0 }
    ];
  }
  resetPopTargets() {
    this.popTargetMomentum = 0;
    this.popTargetRespawnTimer = 0;
    for (const pt of this.popTargets) {
      pt.hits = 0;
      pt.active = true;
      pt.popAnim = 1;
      pt.hitFlash = 0;
      pt.respawnTimer = 0;
    }
  }
  resetRunEconomy() {
    this.lifetimeCredits = 0;
    this.creditScoreCarry = 0;
    this.upgrades = { ...DEFAULT_UPGRADES };
    for (const pl of this.players) {
      pl.credits = 0;
      pl.magnetCharges = 0;
    }
  }
  startNewGame(playerCount) {
    if (playerCount) this.playerCount = playerCount;
    this.audio.stopGameOverMusic(true);
    this.resetRunEconomy();
    this.screen = "playing";
    this.activePlayerIndex = 0;
    this.players = [createEmptyPlayer(this.upgrades), createEmptyPlayer(this.upgrades)];
    this.popups = [];
    this.scoreFeed = [];
    this.activeScienceOverlay = null;
    this.videoMode.active = false;
    this.activeMission = null;
    this.centerpiece.hits = 0;
    this.centerpiece.hitFlash = 0;
    this.centerpiece.awakened = false;
    this.centerpiece.mouthOpen = false;
    this.centerpiece.mouthOpenTimer = 0;
    this.centerpiece.mouthOpenAnim = 0;
    this.centerpiece.mouthChompTimer = 0;
    this.centerpiece.mouthShots = 0;
    this.centerpiece.mouthChargeHits = 0;
    this.multiballBonusMult = 0;
    this.activePhysicsModifier = "none";
    this.physicsModifierTimer = 0;
    this.spinner.angularVel = 0;
    this.spinner.totalSpins = 0;
    this.spinner.flash = 0;
    this.rightSpinner.angularVel = 0;
    this.rightSpinner.totalSpins = 0;
    this.rightSpinner.flash = 0;
    this.shotMultiplier = 1;
    this.shotMultTimer = 0;
    this.lastRampId = null;
    this.rampComboTimer = 0;
    this.rampsHitInCombo.clear();
    this.lastSpinnerSide = null;
    this.twinSpinnerTimer = 0;
    this.pendingBallLaunches = [];
    this.ballEndPauseTimer = 0;
    this.gameOverDelayTimer = 0;
    this.pendingBallEndSlingPayout = 0;
    this.resetMagneticHold();
    this.magneticHold.captures = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakeRoll = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.rumbleIntensity = 0;
    this.rumbleTimer = 0;
    this.cabinetRecoilZ = 0;
    this.clearTableProgress = this.remix.clearTableMode ? 1 : 0;
    this.ballSaveStartedForBall = false;
    this.activeModeId = "prism_rush";
    this.skillShotTimer = SKILL_SHOT_WINDOW_SEC;
    this.lastLaunchPrecision = false;
    this.plungerOscDir = 1;
    this.plungerFlipperCode = "";
    this.easterEggs.resetRunUnlocks();
    this.prismStartBurstElapsed = 0;
    this.topperEventKind = "none";
    this.topperEventTimer = 0;
    this.topperEventDuration = 0;
    this.meteorStorm = {
      active: false,
      timer: 0,
      duration: 18,
      cooldown: 48,
      spawnTimer: 0,
      stormCombo: 0,
      debrisHits: 0,
      debris: []
    };
    this.telemetry = {
      ballSpeedMph: 0,
      peakSpeedMph: 0,
      comboChain: 0,
      comboTimer: 0,
      tiltWarnings: 0,
      tilted: false,
      ballSaverTimer: 0,
      multiballBuildupTimer: 0,
      lastEvent: "SKILL SHOT",
      flipperPowerMode: "STANDARD",
      flipperPowerMult: 1,
      multiballMode: "none",
      prismaticSourceActive: false,
      prismaticSourceTimer: 0,
      wizardModeActive: false,
      wizardModeTimer: 0,
      wizardModeReady: false,
      wizardProgress: 0,
      wizardJackpots: 0,
      activeModeId: "prism_rush",
      skillShotActive: true,
      skillShotLane: 1,
      autoLaunchFlash: 0,
      lockObjectiveText: "AIM LIT LANE \u2022 SKILL SHOT!",
      activeMissionText: "CAVES \u2192 MISSIONS",
      lastClueText: "0/4 CLUES",
      multiballMultiplier: 1,
      physicsModifier: "none",
      physicsModifierLabel: "STANDARD",
      mouthOpen: false,
      extraBallStatusText: "EB: 0/3 BANKS",
      prismLightIntensity: 0,
      prismVictoryLit: false,
      topperEventKind: "none",
      topperEventIntensity: 0
    };
    this.resetSideLanePosts();
    this.resetPopTargets();
    this.syncTableStateToActivePlayer();
    this.trapDoors[0].open = false;
    this.trapDoors[0].openTimer = 0;
    this.trapDoors[1].open = false;
    this.trapDoors[1].openTimer = 0;
    this.balls = [this.createPlungerBall()];
    this.plungerPull = 0;
    this.plungerCharging = false;
    this.refreshLockObjectiveText();
    this.onModeChanged?.();
    this.triggerCallout(
      this.playerCount === 2 ? "PRISMATIC \u2022 2P READY" : "PRISMATIC READY!",
      "AIM FOR LIT TOP LANE \u2014 SKILL SHOT!",
      "#00e5ff",
      "Welcome to Prismatic! Pull the plunger and aim for the lit lane!",
      "hype",
      "welcome"
    );
  }
  getPhysicsModParams() {
    switch (this.activePhysicsModifier) {
      case "turbo_flippers":
        return { gravityMult: 1, flipperMult: 1.28, bumperMult: 1.08, scoreMult: 1.15, label: "TURBO FLIPPERS", color: "#00e5ff" };
      case "low_grav_prism":
        return { gravityMult: 0.78, flipperMult: 1.08, bumperMult: 1.12, scoreMult: 1.2, label: "PRISM LOW-G", color: "#a855f7" };
      case "hyper_gravity":
        return { gravityMult: 1.24, flipperMult: 1.18, bumperMult: 1.25, scoreMult: 1.35, label: "HYPER GRAVITY", color: "#ff7b00" };
      case "super_elastic":
        return { gravityMult: 1, flipperMult: 1.14, bumperMult: 1.38, scoreMult: 1.25, label: "SUPER ELASTIC", color: "#ff2e93" };
      default:
        return { gravityMult: 1, flipperMult: 1, bumperMult: 1, scoreMult: 1, label: "STANDARD", color: "#94a3b8" };
    }
  }
  setPhysicsModifier(mod, duration = 24, announce = true) {
    this.activePhysicsModifier = mod;
    this.physicsModifierTimer = mod === "none" ? 0 : Math.max(this.physicsModifierTimer, duration);
    const params = this.getPhysicsModParams();
    this.telemetry.physicsModifier = mod;
    this.telemetry.physicsModifierLabel = params.label;
    if (announce && mod !== "none" && this.screen === "playing") {
      this.popups.push({
        x: 250,
        y: 500,
        text: `\u26A1 ${params.label}`,
        color: params.color,
        life: 1.3,
        maxLife: 1.3,
        scale: 1.15
      });
    }
    this.refreshLockObjectiveText();
  }
  openCreatureMouth(duration = 16, announce = true) {
    const cp = this.centerpiece;
    const wasOpen = cp.mouthOpen;
    cp.mouthOpen = true;
    cp.mouthOpenTimer = Math.max(cp.mouthOpenTimer, duration);
    cp.mouthChargeHits = 0;
    this.telemetry.mouthOpen = true;
    this.prismPulse = 1.2;
    this.spawnSparks(cp.x, cp.y + 18, "#00e5ff", 18);
    this.shockwaves.push({
      x: cp.x,
      y: cp.y + 10,
      radius: 14,
      maxRadius: 92,
      color: this.activePlayer.ebLit ? "#ffd400" : "#00e5ff",
      life: 0.42,
      maxLife: 0.42
    });
    if (announce && !wasOpen && this.screen === "playing") {
      this.audio.playCrystalChime();
      this.triggerCallout(
        this.activePlayer.ebLit ? "\u2605 SHOOT OPEN MOUTH: EXTRA BALL! \u2605" : "GUARDIAN MOUTH OPEN!",
        this.activePlayer.ebLit ? `${Math.ceil(this.activePlayer.ebWindowTimer)}s WINDOW \u2022 SHOOT CENTER!` : this.balls.length >= 2 ? "SHOOT CENTER JAWS FOR MULTIBALL JACKPOT!" : "SHOOT CENTER JAWS FOR WAVE-PARTICLE BONUS!",
        this.activePlayer.ebLit ? "#ffd400" : "#00e5ff",
        "The guardian jaws are open! Shoot straight into the mouth!",
        "hype",
        "mouth_open"
      );
    }
    this.refreshLockObjectiveText();
  }
  lightExtraBallChallenge() {
    if (this.screen === "title") {
      this.startNewGame();
    }
    const p = this.activePlayer;
    if (p.extraBallsEarned >= 2) return;
    p.ebEvoDone = true;
    p.ebBallsDone = true;
    p.ebSteelDone = true;
    p.ebRampStreak = 3 + p.extraBallsEarned;
    p.ebLit = true;
    p.ebWindowTimer = 12;
    this.openCreatureMouth(13, false);
    this.audio.playLockChime(3);
    this.triggerCallout(
      "\u2605 EXTRA BALL LIT \u2014 12s! \u2605",
      "SHOOT THE OPEN CREATURE MOUTH NOW!",
      "#ffd400",
      "Extra ball is lit! Shoot the open guardian mouth before time runs out!",
      "hype",
      "mouth_open"
    );
    this.refreshLockObjectiveText();
  }
  shootCreatureMouthTest() {
    if (this.screen === "title") {
      this.startNewGame();
    }
    this.openCreatureMouth(16, false);
    const b = this.ball;
    b.inPlunger = false;
    b.hasBeenLaunched = true;
    b.activeRampId = null;
    b.trappedDoorId = null;
    b.elevation = 0;
    b.x = this.centerpiece.x;
    b.y = this.centerpiece.y + 42;
    b.vx = 0;
    b.vy = -520;
  }
  checkExtraBallBankMilestone(x, y) {
    const p = this.activePlayer;
    if (p.extraBallsEarned >= 2 || p.ebLit) return;
    const doneCount = (p.ebEvoDone ? 1 : 0) + (p.ebBallsDone ? 1 : 0) + (p.ebSteelDone ? 1 : 0);
    if (doneCount === 3) {
      const req = 3 + p.extraBallsEarned;
      this.popups.push({
        x,
        y: y - 34,
        text: `EB: CHAIN ${req} RAMPS!`,
        color: "#ffd400",
        life: 1.5,
        maxLife: 1.5,
        scale: 1.2
      });
    }
    this.refreshLockObjectiveText();
  }
  handleCreatureMouthCapture(b) {
    const cp = this.centerpiece;
    const p = this.activePlayer;
    b.trappedDoorId = "creature_mouth";
    b.trapTimer = 0.85;
    b.x = cp.x;
    b.y = cp.y + 6;
    b.vx = 0;
    b.vy = 0;
    cp.mouthChompTimer = 0.85;
    cp.hitFlash = 1;
    cp.mouthShots += 1;
    this.prismPulse = 1.5;
    this.shakeTimer = 0.22;
    this.shakeX = 0;
    this.shakeY = -6;
    this.audio.playMouthChomp();
    if (this.telemetry.wizardModeReady && !this.telemetry.wizardModeActive) {
      this.activateRetroWizardMode(false);
    }
    this.recordBoardCollect("sculptureBashed", cp.x, cp.y);
    this.advanceMissionProgress("sculpture", cp.x, cp.y);
    this.addPortalCharge(35);
    this.addPrismaticCharge(28);
    this.spawnPrismaticBurst(cp.x, cp.y + 12, 24, 48);
    this.shockwaves.push({
      x: cp.x,
      y: cp.y + 8,
      radius: 16,
      maxRadius: 155,
      color: "#ffd400",
      life: 0.55,
      maxLife: 0.55
    });
    if (this.screen === "playing" && p.ebLit && p.ebWindowTimer > 0 && p.extraBallsEarned < 2) {
      p.extraBallsEarned += 1;
      p.maxBalls += 1;
      p.ebLit = false;
      p.ebWindowTimer = 0;
      p.ebEvoDone = false;
      p.ebBallsDone = false;
      p.ebSteelDone = false;
      p.ebRampStreak = 0;
      this.audio.playExtraBallFanfare();
      this.awardPoints(75e3, cp.x, cp.y - 24, "#ffd400", "\u2605 EXTRA BALL! \u2605", true);
      this.triggerCallout(
        "\u2605 EXTRA BALL EARNED! \u2605",
        `+1 BALL (${p.maxBalls} TOTAL) \u2022 +75,000 MASTER BONUS!`,
        "#ffd400",
        "Extra ball! Unbelievable mastery! You just unlocked an extra ball!",
        "hype",
        "extra_ball"
      );
      this.refreshLockObjectiveText();
      return;
    }
    if (this.balls.length >= 2) {
      this.multiballBonusMult = Math.min(4, this.multiballBonusMult + 1);
      const totalMbMult = Math.min(8, this.balls.length + Math.floor(this.multiballBonusMult));
      this.telemetry.multiballMultiplier = totalMbMult;
      const nextMods = ["super_elastic", "turbo_flippers", "low_grav_prism", "hyper_gravity"];
      const nextMod = nextMods[cp.mouthShots % nextMods.length];
      this.setPhysicsModifier(nextMod, 22, false);
      const modParams = this.getPhysicsModParams();
      this.awardPoints(2e4, cp.x, cp.y - 22, "#ff2e93", `PRISMATIC JACKPOT ${totalMbMult}X!`, true);
      this.triggerTopperShow("jackpot", 3.6);
      if (this.multiballBonusMult >= 4) {
        p.prismVictoryLit = true;
        this.prismPulse = 1.8;
      }
      this.triggerCallout(
        `PRISMATIC JACKPOT \u2022 ${totalMbMult}X MULT!`,
        `PHYSICS: ${modParams.label}`,
        modParams.color,
        "Direct hit into the crystal jaws! Massive prismatic jackpot!",
        "hype",
        "mouth_jackpot"
      );
    } else {
      this.awardPoints(15e3, cp.x, cp.y - 22, "#00e5ff", "WAVE-PARTICLE SPLIT!", true);
      this.pushScienceOverlay("wave", "WAVE-PARTICLE SPLIT", "\u03BB = h/p \u2022 DUALITY", "#00e5ff", 4.5);
      this.setPhysicsModifier("turbo_flippers", 16, false);
      if (!p.vaultOpen) {
        this.openVaultDoor(cp.x, cp.y, false);
      } else {
        this.advanceVaultLock("GUARDIAN MOUTH", cp.x, cp.y);
      }
      this.triggerCallout(
        "WAVE-PARTICLE SPLIT BONUS!",
        "+15,000 \u2022 VAULT OPEN \u2022 TURBO FLIPPERS!",
        "#00e5ff"
      );
    }
    this.refreshLockObjectiveText();
  }
  triggerMeteorStorm() {
    if (this.screen === "title") {
      this.startNewGame();
    }
    const ms = this.meteorStorm;
    ms.active = true;
    ms.timer = ms.duration;
    ms.cooldown = 55;
    ms.spawnTimer = 0.2;
    ms.stormCombo = 0;
    for (let i = 0; i < 3; i++) {
      this.spawnMeteorDebris(150 + i * 110);
    }
    this.prismPulse = 1.4;
    this.audio.playCrystalChime();
    this.triggerCallout(
      "\u2604\uFE0F COSMIC METEOR STORM!",
      "PRISMATIC AURORA \u2022 SMASH DEBRIS!",
      "#00f5d4",
      "Cosmic meteor storm incoming! Smash the glowing prism debris!",
      "hype",
      "meteor_storm"
    );
    this.refreshLockObjectiveText();
    this.onModeChanged?.();
  }
  spawnMeteorDebris(startY) {
    const ms = this.meteorStorm;
    if (ms.debris.length >= 6) return;
    const x = 86 + Math.random() * 330;
    const y = startY ?? 120 + Math.random() * 90;
    ms.debris.push({
      id: this.nextMeteorId++,
      x,
      y,
      vx: (Math.random() - 0.5) * 58,
      vy: 48 + Math.random() * 44,
      radius: 17,
      hue: Math.random() * 360 | 0,
      spin: Math.random() * Math.PI * 2,
      life: 7.5,
      maxLife: 7.5
    });
    this.spawnSparks(x, y, "#00f5d4", 10);
  }
  updateMeteorStorm(dt) {
    const ms = this.meteorStorm;
    if (this.screen !== "playing") return;
    if (!ms.active) {
      if (this.balls.some((b) => !b.inPlunger)) {
        ms.cooldown -= dt;
        if (ms.cooldown <= 0) {
          this.triggerMeteorStorm();
        }
      }
      return;
    }
    ms.timer -= dt;
    ms.spawnTimer -= dt;
    if (ms.spawnTimer <= 0 && ms.timer > 1.5) {
      ms.spawnTimer = 1.05;
      this.spawnMeteorDebris();
    }
    for (let i = ms.debris.length - 1; i >= 0; i--) {
      const m = ms.debris[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.spin += dt * 4.2;
      m.life -= dt;
      if (m.x < 52 || m.x > PLUNGER_LEFT_WALL - 36) {
        m.vx = -m.vx;
      }
      if (m.life <= 0 || m.y > 760) {
        ms.debris.splice(i, 1);
      }
    }
    if (ms.timer <= 0) {
      ms.active = false;
      ms.timer = 0;
      ms.debris = [];
      const hits = ms.stormCombo;
      this.triggerCallout(
        "AURORA STORM CLEAR",
        hits > 0 ? `${hits} METEORS SMASHED!` : "SKIES CLEARING",
        "#00e5ff"
      );
      this.onModeChanged?.();
    }
  }
  setGameMode(modeId, announce = true) {
    const mode = getGameModeById(modeId);
    this.activeModeId = mode.id;
    this.telemetry.activeModeId = mode.id;
    this.remix.backglassId = mode.artId;
    this.remix.cityId = mode.artId;
    this.remix.artStyleId = mode.artStyleId;
    this.prismPulse = 1.25;
    const p = this.activePlayer;
    if (mode.id === "vault_heist") {
      if (p.vaultRampHits >= this.getVaultRampsRequired() && !p.vaultOpen) {
        this.openVaultDoor(136, 472, false);
      }
    } else if (mode.id === "crystal_cavern") {
      this.openTrapDoor("mirror_hideaway", 65);
    } else if (mode.id === "cyber_grid") {
      this.remix.wireframeGrid = true;
      p.portalCharge = Math.max(p.portalCharge, 85);
    } else if (mode.id === "prismatic_source") {
      if (this.screen === "playing" && !this.telemetry.prismaticSourceActive) {
        this.activatePrismaticSource(true);
      }
    }
    this.refreshLockObjectiveText();
    this.onModeChanged?.();
    if (announce && mode.id !== "prismatic_source") {
      this.audio.playRockRiff();
      this.triggerCallout(
        `${mode.icon} ${mode.name}`,
        mode.ruleTag,
        mode.primaryColor,
        `${mode.name}! ${mode.ruleTag}`,
        "hype",
        mode.voClip
      );
    }
  }
  cycleGameMode() {
    const idx = GAME_MODES.findIndex((m) => m.id === this.activeModeId);
    const next = GAME_MODES[(idx + 1) % GAME_MODES.length];
    this.setGameMode(next.id, true);
  }
  syncTableStateToActivePlayer() {
    const p = this.activePlayer;
    for (let i = 0; i < 3; i++) {
      this.rollovers[i].lit = p.evoLit[i];
    }
    for (const t of this.targets) {
      if (t.bank === "BALLS") {
        t.lit = p.ballsLit[t.index];
        t.dropped = p.ballsLit[t.index];
      } else {
        t.lit = p.steelLit[t.index];
        t.dropped = false;
      }
    }
    this.trapDoors[0].open = p.vaultOpen;
    this.trapDoors[0].openTimer = p.vaultOpen ? 999 : 0;
  }
  setFlipper(side, pressed) {
    const fl = side === "left" ? this.flippers[0] : this.flippers[1];
    if (fl.pressed === pressed) return;
    fl.pressed = pressed;
    if (this.screen === "playing" && !this.telemetry.tilted && !this.videoMode.active) {
      this.audio.playFlipper(pressed, this.telemetry.flipperPowerMult);
      if (pressed) {
        this.triggerHaptics(9, 0.14, 0.2);
        const dir = side === "right" ? 1 : -1;
        this.cycleEvoLanes(dir);
        const stagedInPlunger = this.balls.some((b) => b.inPlunger);
        if (this.telemetry.skillShotActive && stagedInPlunger) {
          this.telemetry.skillShotLane = (this.telemetry.skillShotLane + dir + 3) % 3;
        }
        if (stagedInPlunger) {
          this.plungerFlipperCode = (this.plungerFlipperCode + (side === "left" ? "L" : "R")).slice(-8);
          this.evaluateEasterEggs("flipper_code", 250, 420);
        }
      }
    }
  }
  cycleEvoLanes(dir) {
    const p = this.activePlayer;
    const [e, v, o] = p.evoLit;
    if (dir === 1) {
      p.evoLit = [o, e, v];
    } else {
      p.evoLit = [v, o, e];
    }
    this.syncTableStateToActivePlayer();
  }
  setPlungerCharge(charging) {
    if (this.screen !== "playing") return;
    const hasPlungerBall = this.balls.some((b) => b.inPlunger);
    if (charging && hasPlungerBall) {
      this.plungerCharging = true;
    } else if (!charging && this.plungerCharging) {
      this.plungerCharging = false;
      this.releasePlunger();
    }
  }
  releasePlunger() {
    const b = this.balls.find((ball) => ball.inPlunger);
    if (!b) return;
    const rawPull = this.plungerPull;
    const isPrecision = rawPull >= SKILL_SHOT_SWEET_MIN && rawPull <= SKILL_SHOT_SWEET_MAX;
    const power = Math.max(0.42, rawPull);
    b.inPlunger = false;
    b.hasBeenLaunched = true;
    b.laneReentryTimer = 0;
    b.x = PLUNGER_X;
    b.y = 826;
    if (isPrecision) {
      const laneVyTable = [-1595, -1540, -1566];
      const targetLane = Math.max(0, Math.min(2, this.telemetry.skillShotLane));
      const sweetMid = (SKILL_SHOT_SWEET_MIN + SKILL_SHOT_SWEET_MAX) * 0.5;
      const microOffset = (rawPull - sweetMid) * 10;
      b.vy = laneVyTable[targetLane] - microOffset;
      b.vx = -12;
    } else {
      b.vy = -(1360 + power * 300);
      b.vx = -12 + (Math.random() - 0.5) * 10;
    }
    this.lastLaunchPrecision = isPrecision;
    this.plungerPull = 0;
    this.plungerOscDir = 1;
    this.plungerFlipperCode = "";
    this.telemetry.skillShotActive = true;
    this.skillShotTimer = SKILL_SHOT_WINDOW_SEC;
    this.telemetry.lastEvent = isPrecision ? "PRECISION LAUNCH" : "LAUNCHED";
    this.audio.playPlungerLaunch(power, isPrecision);
    this.triggerImpactFeel({
      shake: isPrecision ? 3.2 : 2.2,
      duration: 0.14,
      recoilZ: -0.07,
      dirX: 0.15,
      dirY: -1,
      vibrate: isPrecision ? [16, 18, 28] : 18,
      strongMag: 0.35,
      weakMag: 0.25
    });
    this.spawnSparks(b.x, b.y + 10, isPrecision ? "#ffd400" : "#00e5ff", isPrecision ? 22 : 16);
  }
  nudgeTable(dirX = 0) {
    if (this.screen !== "playing" || this.telemetry.tilted || this.videoMode.active) return;
    if (this.balls.every((b) => b.inPlunger)) return;
    this.telemetry.tiltWarnings += 1;
    const shoveX = dirX || (Math.random() > 0.5 ? 1 : -1);
    const isTilt = this.telemetry.tiltWarnings >= 3;
    this.triggerImpactFeel({
      shake: isTilt ? 10.5 : 7.8,
      duration: isTilt ? 0.38 : 0.24,
      rumble: isTilt ? 0.95 : 0.55,
      rumbleDur: isTilt ? 0.48 : 0.24,
      dirX: shoveX,
      dirY: -0.9,
      recoilZ: -0.14,
      vibrate: isTilt ? [60, 30, 90, 30, 120] : [32, 18, 42],
      strongMag: isTilt ? 0.95 : 0.72,
      weakMag: isTilt ? 0.85 : 0.45
    });
    if (isTilt) {
      this.telemetry.tilted = true;
      this.flippers[0].pressed = false;
      this.flippers[1].pressed = false;
      this.audio.playNudge(true);
      this.triggerCallout("TILT!", "FLIPPERS LOCKED", "#ff2e63", "Easy there! Tilt! Flippers locked for this ball.", "briefer", "tilt");
      return;
    }
    for (const b of this.balls) {
      if (b.inPlunger || b.trappedDoorId || b.activeRampId) continue;
      b.vx += (dirX || (Math.random() - 0.5) * 2) * 140;
      b.vy -= 130;
    }
    this.audio.playNudge(false);
    this.triggerCallout(
      `DANGER ${this.telemetry.tiltWarnings}/3`,
      "NUDGE WARNING",
      "#ffd400"
    );
  }
  triggerVideoModeManual() {
    if (this.screen !== "playing" || this.videoMode.active) return;
    startVideoMode(this.videoMode, this.remix);
    this.audio.playRockRiff();
    this.triggerCallout("VIDEO MODE", "STEER WITH FLIPPERS", "#ffd400", "Video mode engaged!", "hype", "video_mode");
  }
  applyUpgrades(upgrades) {
    this.upgrades = { ...upgrades };
    this.activePlayer.magnetCharges = Math.max(this.activePlayer.magnetCharges, upgrades.magnetSave);
    this.unlockedArtTier = Math.max(this.unlockedArtTier, this.getEffectiveArtTier());
    if (this.screen === "playing") {
      this.checkWizardQualificationNotice(250, 360);
      this.refreshLockObjectiveText();
    }
  }
  triggerCallout(title, subtitle, color, speechPhrase, tone = "hype", voiceClip) {
    this.callout = {
      title,
      subtitle,
      color,
      timer: 2.7,
      maxTimer: 2.7
    };
    this.telemetry.lastEvent = title;
    if ((speechPhrase || voiceClip) && this.screen === "playing") {
      this.audio.announce(speechPhrase || "", tone, voiceClip);
    }
  }
  resetSideLanePosts() {
    for (const post of this.sideLanePosts) {
      post.active = true;
      post.hitFlash = 0;
      post.retractAnim = 1;
    }
  }
  getWizardQualification(p = this.activePlayer) {
    const shortcutLv = this.upgrades.wizardShortcut || 0;
    const loopScale = 1 + p.wizardModeCount * 0.5;
    const shortcutScale = shortcutLv >= 1 ? 0.5 : 1;
    const reqModes = shortcutLv >= 1 ? 3 : WIZARD_REQ_MODES;
    const reqRamps = Math.max(4, Math.round(WIZARD_REQ_RAMPS * loopScale * shortcutScale));
    const reqPortals = Math.max(1, Math.round(WIZARD_REQ_PORTALS * loopScale * shortcutScale));
    const reqMultiballs = Math.max(1, Math.round(WIZARD_REQ_MULTIBALLS * loopScale * shortcutScale));
    const reqMissions = Math.max(1, Math.round(WIZARD_REQ_MISSIONS * loopScale * shortcutScale));
    const modes = p.modesCompleted.length;
    const ramps = p.totalRampHits;
    const portals = p.portalsUsed;
    const multiballs = p.multiballCount;
    const missions = p.missionsCompleted;
    const qualified = shortcutLv >= 2 || modes >= reqModes && ramps >= reqRamps && portals >= reqPortals && multiballs >= reqMultiballs && missions >= reqMissions;
    const modeFrac = Math.min(1, modes / reqModes);
    const rampFrac = Math.min(1, ramps / reqRamps);
    const portalFrac = Math.min(1, portals / reqPortals);
    const mbFrac = Math.min(1, multiballs / reqMultiballs);
    const missionFrac = Math.min(1, missions / reqMissions);
    const rawPct = Math.round((modeFrac * 0.5 + (rampFrac + portalFrac + mbFrac + missionFrac) * 0.125) * 100);
    const pct = qualified ? 100 : Math.min(99, rawPct);
    const parts = [];
    if (!qualified) {
      if (modes < reqModes) parts.push(`MODES ${modes}/${reqModes}`);
      if (ramps < reqRamps) parts.push(`RAMPS ${ramps}/${reqRamps}`);
      if (portals < reqPortals) parts.push(`PORTALS ${portals}/${reqPortals}`);
      if (multiballs < reqMultiballs) parts.push(`MB ${multiballs}/${reqMultiballs}`);
      if (missions < reqMissions) parts.push(`MISSIONS ${missions}/${reqMissions}`);
    }
    return {
      qualified,
      pct,
      modes,
      ramps,
      reqRamps,
      portals,
      reqPortals,
      multiballs,
      reqMultiballs,
      missions,
      reqMissions,
      missingText: parts.length > 0 ? parts.slice(0, 3).join(" \u2022 ") : "SHOOT VAULT, MOUTH, OR PRESS [W]!"
    };
  }
  checkWizardQualificationNotice(x = 250, y = 360) {
    if (this.screen !== "playing" || this.telemetry.wizardModeActive) return;
    const p = this.activePlayer;
    const q = this.getWizardQualification(p);
    this.telemetry.wizardProgress = q.modes;
    this.telemetry.wizardModeReady = q.qualified;
    if (q.qualified && !p.wizardQualifiedNotified) {
      p.wizardQualifiedNotified = true;
      this.audio.playBonusFanfare("major", 1.2);
      this.prismPulse = 1.6;
      this.spawnSparks(x, y, "#39ff14", 32);
      this.triggerCallout(
        "\u26A1 WIZARD MODE QUALIFIED!",
        "SHOOT OPEN VAULT, CREATURE MOUTH, OR PRESS [W]!",
        "#39ff14"
      );
    }
  }
  markModeObjectiveComplete(_reason, x, y) {
    if (this.screen !== "playing" || this.telemetry.wizardModeActive) return;
    const p = this.activePlayer;
    if (p.modesCompleted.includes(this.activeModeId)) {
      this.checkWizardQualificationNotice(x, y);
      return;
    }
    const nextCount = (p.modeObjectiveCounts[this.activeModeId] ?? 0) + 1;
    p.modeObjectiveCounts[this.activeModeId] = nextCount;
    if (nextCount < MODE_OBJECTIVES_REQUIRED) {
      const modeDef = getGameModeById(this.activeModeId);
      this.popups.push({
        x,
        y: y - 28,
        text: `${modeDef.shortName} ${nextCount}/${MODE_OBJECTIVES_REQUIRED}`,
        color: modeDef.primaryColor,
        life: 1.25,
        maxLife: 1.25,
        scale: 1.05
      });
      this.refreshLockObjectiveText();
      return;
    }
    p.modesCompleted.push(this.activeModeId);
    const q = this.getWizardQualification(p);
    this.telemetry.wizardProgress = q.modes;
    this.telemetry.wizardModeReady = q.qualified;
    this.popups.push({
      x,
      y: y - 28,
      text: `MODE MASTERED (${q.modes}/${WIZARD_REQ_MODES})`,
      color: "#ff2e93",
      life: 1.5,
      maxLife: 1.5,
      scale: 1.2
    });
    this.checkWizardQualificationNotice(x, y);
    this.refreshLockObjectiveText();
  }
  pickJackpotClip() {
    return Math.random() < 0.5 ? "jackpot" : "jackpot_2";
  }
  pushScienceOverlay(kind, title, formula, color, duration = 4) {
    this.activeScienceOverlay = {
      id: this.nextScienceId++,
      kind,
      title,
      formula,
      color,
      timer: duration,
      maxTimer: duration
    };
  }
  awardPoints(basePoints, x, y, color, label, isComboHit = false) {
    if (this.screen !== "playing") return;
    const p = this.activePlayer;
    if (isComboHit) {
      this.telemetry.comboChain += 1;
      this.telemetry.comboTimer = this.telemetry.wizardModeActive ? 5.5 : this.activeModeId === "prism_rush" ? 4.6 : 3.2;
    }
    const cityArt = getArtById(this.remix.cityId);
    const cityMult = cityArt.id === "horizon_vision" ? 1.15 : 1;
    const comboBonus = 1 + Math.min(this.telemetry.comboChain, 12) * 0.12;
    const stackMultiball = this.balls.length >= 2 ? Math.min(8, this.balls.length + Math.floor(this.multiballBonusMult)) : 1;
    this.telemetry.multiballMultiplier = stackMultiball;
    const prismaticBonus = this.telemetry.prismaticSourceActive ? 3 : 1;
    const wizardBonus = this.telemetry.wizardModeActive ? 5 : 1;
    const frenzyBonus = this.activeMission?.id === "spectrum_frenzy" ? 1.5 : 1;
    const physScoreMult = this.getPhysicsModParams().scoreMult;
    const upgradeScoreMult = 1 + this.upgrades.cabinetArt * 0.15 + this.upgrades.prismLighting * 0.1;
    const total = Math.round(
      basePoints * p.multiplier * comboBonus * cityMult * Math.max(stackMultiball, prismaticBonus, wizardBonus) * frenzyBonus * physScoreMult * upgradeScoreMult
    );
    p.score += total;
    this.creditScoreCarry += total;
    const CREDIT_SCORE_DIVISOR = 12e3;
    const earnedCredits = Math.floor(this.creditScoreCarry / CREDIT_SCORE_DIVISOR);
    if (earnedCredits > 0) {
      this.creditScoreCarry -= earnedCredits * CREDIT_SCORE_DIVISOR;
      p.credits += earnedCredits;
      this.lifetimeCredits += earnedCredits;
    }
    if (p.score > this.highScore) {
      this.highScore = p.score;
    }
    this.scoreFeed.unshift({
      id: this.nextScoreFeedId++,
      label: label ? label.replace(/!+$/, "").trim() : "SCORE",
      points: total,
      color,
      age: 0
    });
    if (this.scoreFeed.length > 5) {
      this.scoreFeed.length = 5;
    }
  }
  recordBoardCollect(key, x, y) {
    if (this.screen !== "playing") return;
    const p = this.activePlayer;
    if (p.boardCollected[key]) return;
    p.boardCollected[key] = true;
    const count = countBoardCollected(p.boardCollected);
    if (count === 10 && !p.boardBonusAwarded) {
      p.boardBonusAwarded = true;
      p.prismaticCharge = 100;
      this.audio.playPrismaticSource();
      this.triggerBonusVfx("major", x, y, 48, false);
      this.awardPoints(5e4, x, y, "#ffd400", "SPECTRUM BONUS!", true);
      this.triggerCallout(
        "ALL 10 COLLECTED!",
        "+50,000 SPECTRUM BONUS \u2022 SOURCE READY",
        "#ffd400",
        "Prismatic Source is ready!",
        "oracle",
        "mode_prismatic_source"
      );
    } else if (count === 5) {
      this.triggerBonusVfx("combo", x, y, 192);
      this.awardPoints(12e3, x, y, "#00e5ff", "HALF BOARD!", true);
      this.uncoverNextClue(x, y);
    }
  }
  uncoverNextClue(x, y) {
    if (this.screen !== "playing") return;
    const p = this.activePlayer;
    const nextIdx = p.cluesFound.findIndex((found) => !found);
    if (nextIdx === -1) return;
    p.cluesFound[nextIdx] = true;
    const clueText = SECRET_CLUE_LINES[nextIdx];
    const clueVo = SECRET_CLUE_VO[nextIdx];
    this.telemetry.lastClueText = `CLUE ${nextIdx + 1}/4`;
    this.audio.playCrystalChime();
    this.addPrismaticCharge(18);
    this.awardPoints(7500, x, y - 16, "#a855f7", `CLUE ${nextIdx + 1}/4!`);
    if (p.cluesFound.every(Boolean)) {
      this.triggerBonusVfx("major", 250, 420, 48);
      this.awardPoints(35e3, 250, 420, "#ffd400", "DISPERSION BONUS!", true);
      this.openVaultDoor(250, 420, false);
      this.triggerCallout(
        "ALL 4 CLUES SOLVED!",
        "VAULT OPEN \u2022 +35,000 DISPERSION BONUS",
        "#ffd400",
        "All four clues solved! The Vault stands wide open!",
        "oracle",
        "vault_open"
      );
    } else if (nextIdx === 0) {
      this.triggerCallout(`SECRET CLUE ${nextIdx + 1}/4`, clueText, "#a855f7", clueVo, "oracle", "secret_clue");
    } else {
      this.triggerCallout(`SECRET CLUE ${nextIdx + 1}/4`, clueText, "#a855f7");
    }
  }
  startNextMission() {
    if (this.screen !== "playing" || this.activeMission) return;
    const p = this.activePlayer;
    const def = MISSION_CATALOG[p.nextMissionIndex % MISSION_CATALOG.length];
    p.nextMissionIndex += 1;
    this.activeMission = {
      id: def.id,
      title: def.title,
      objective: def.objective,
      progress: 0,
      target: def.target,
      timeLeft: def.maxTime,
      maxTime: def.maxTime,
      reward: def.reward,
      color: def.color
    };
    this.telemetry.activeMissionText = `${def.title} ${0}/${def.target}`;
    this.audio.playRockRiff();
    this.triggerCallout(`MISSION: ${def.title}`, def.objective, def.color, def.introVo, "briefer", def.voClip);
  }
  advanceMissionProgress(kind, x, y) {
    const m = this.activeMission;
    if (!m || this.screen !== "playing") return;
    let match = false;
    if (m.id === "crystal_hurryup" && (kind === "sculpture" || kind === "center_ramp")) match = true;
    else if (m.id === "spectrum_frenzy" && kind === "switch") match = true;
    else if (m.id === "ramp_rush" && (kind === "ramp" || kind === "center_ramp")) match = true;
    else if (m.id === "guardian_awakening" && kind === "sculpture") match = true;
    else if (m.id === "portal_expedition" && kind === "portal") match = true;
    if (!match) return;
    m.progress = Math.min(m.target, m.progress + 1);
    if (m.id === "spectrum_frenzy") {
      this.awardPoints(1200, x, y, m.color, "FRENZY!");
    }
    if (m.progress >= m.target) {
      const p = this.activePlayer;
      p.missionsCompleted += 1;
      const hurryScale = m.id === "crystal_hurryup" ? 0.5 + 0.5 * (m.timeLeft / m.maxTime) : 1;
      const bonus = Math.round(m.reward * hurryScale);
      const completedTitle = m.title;
      this.activeMission = null;
      this.telemetry.activeMissionText = `MISSIONS: ${p.missionsCompleted}`;
      this.triggerBonusVfx("major", x, y, 118);
      this.addPrismaticCharge(24);
      this.awardPoints(bonus, x, y, "#39ff14", "REFRACTION BONUS!", true);
      this.markModeObjectiveComplete(completedTitle, x, y);
      this.triggerCallout(
        `MISSION CLEAR \u2022 REFRACTION BONUS!`,
        `${completedTitle} +${bonus.toLocaleString()}`,
        "#39ff14"
      );
      if (p.missionsCompleted % 2 === 1) {
        this.uncoverNextClue(x, y);
      }
    }
  }
  discoverHiddenCave(caveIndex, x, y) {
    if (this.screen !== "playing") return;
    const p = this.activePlayer;
    const caveName = caveIndex === 0 ? "CRYSTAL CAVERN" : "OBSIDIAN GROTTO";
    const firstTime = !p.cavesDiscovered[caveIndex];
    p.cavesDiscovered[caveIndex] = true;
    this.recordBoardCollect(caveIndex === 0 ? "crystalCavern" : "obsidianGrotto", x, y);
    this.audio.playCrystalChime();
    const caveMult = this.activeModeId === "crystal_cavern" ? 2 : 1;
    this.awardPoints(Math.round((firstTime ? 9500 : 4500) * caveMult), x, y, "#a855f7", `${caveName}!`, true);
    if (firstTime) {
      if (!this.telemetry.prismaticSourceActive && this.activeModeId !== "crystal_cavern") {
        this.setGameMode("crystal_cavern", false);
      }
      this.triggerCallout(
        `CAVE: ${caveName}`,
        "MISSION & CLUE UNLOCKED!",
        "#a855f7",
        "Crystal Cavern unlocked!",
        "oracle",
        "mode_crystal_cavern"
      );
      this.uncoverNextClue(x, y);
    }
    if (!this.activeMission) {
      this.startNextMission();
    }
  }
  openVaultDoor(x, y, announce = true) {
    const p = this.activePlayer;
    p.vaultRampHits = this.getVaultRampsRequired();
    p.vaultOpen = true;
    this.openTrapDoor("underground_vault", 999);
    this.lockFlash = 1;
    this.audio.playTrapDoorChime();
    this.spawnSparks(136, 472, "#39ff14", 24);
    this.shockwaves.push({
      x: 136,
      y: 472,
      radius: 12,
      maxRadius: 110,
      color: "#39ff14",
      life: 0.45,
      maxLife: 0.45
    });
    if (announce) {
      this.triggerCallout(
        "VAULT OPEN!",
        `SHOOT VAULT \u2192 LOCK ${Math.min(3, p.locksLit + 1)}/3`,
        "#39ff14",
        "The Vault is open! Shoot the left trap door to lock the ball!",
        "briefer",
        "vault_open"
      );
    }
    this.refreshLockObjectiveText();
  }
  registerVaultRampProgress(x, y, rampName, skipVoice = false) {
    if (this.screen !== "playing") return;
    const p = this.activePlayer;
    const req = this.getVaultRampsRequired();
    if (p.vaultOpen) {
      this.triggerCallout(
        rampName,
        "VAULT OPEN \u2192 LOCK BALL!",
        "#39ff14"
      );
      return;
    }
    p.vaultRampHits = Math.min(req, p.vaultRampHits + 1);
    const remaining = req - p.vaultRampHits;
    if (remaining <= 0) {
      this.openVaultDoor(x, y, !skipVoice);
    } else {
      let rampClip;
      if (!skipVoice && this.balls.length < 2) {
        if (p.locksLit >= 2) {
          if (remaining === 3) rampClip = "ramp_mb_3_left";
          else if (remaining === 2) rampClip = "ramp_mb_2_left";
          else if (remaining === 1) rampClip = "ramp_mb_1_left";
          else if (p.vaultRampHits === 1) rampClip = "ramp_1";
          else if (p.vaultRampHits === 2) rampClip = "ramp_2";
        } else {
          if (p.vaultRampHits === 1) rampClip = "ramp_1";
          else if (p.vaultRampHits === 2) rampClip = "ramp_2";
          else if (p.vaultRampHits === 3) rampClip = "ramp_3";
          else if (remaining === 1) rampClip = "ramp_4";
        }
      }
      const subtitle = p.locksLit >= 2 ? `${remaining} RAMP${remaining > 1 ? "S" : ""} LEFT \u2192 MULTIBALL!` : `${remaining} MORE RAMP${remaining > 1 ? "S" : ""} \u2192 VAULT`;
      this.triggerCallout(
        `RAMP ${p.vaultRampHits}/${req}`,
        subtitle,
        "#ffd400",
        rampClip ? subtitle : void 0,
        "hype",
        rampClip
      );
    }
    this.refreshLockObjectiveText();
  }
  addPortalCharge(amount) {
    if (this.screen !== "playing") return;
    const p = this.activePlayer;
    const wasCharged = p.portalCharge >= 100;
    const modeBoost = this.activeModeId === "cyber_grid" ? 1.65 : 1;
    const mult = (1 + this.upgrades.portalMult * 0.25) * modeBoost;
    p.portalCharge = Math.min(100, p.portalCharge + amount * mult);
    if (!wasCharged && p.portalCharge >= 100) {
      this.audio.playTrapDoorChime();
      this.triggerCallout(
        "PORTALS CHARGED!",
        "ALPHA \u2194 OMEGA READY",
        "#00e5ff"
      );
    }
  }
  addPrismaticCharge(amount) {
    if (this.screen !== "playing" || this.telemetry.prismaticSourceActive || this.telemetry.wizardModeActive || this.balls.length >= 2 || this.telemetry.multiballMode !== "none") {
      return;
    }
    const p = this.activePlayer;
    const wasReady = p.prismaticCharge >= 100;
    const scaled = Math.max(0.5, amount * 0.42);
    p.prismaticCharge = Math.min(100, p.prismaticCharge + scaled);
    if (!wasReady && p.prismaticCharge >= 100) {
      this.audio.playPrismaticSource();
      this.triggerCallout(
        "PRISMATIC SOURCE READY!",
        "CENTER RAMP OR [P] \u2192 4-BALL!",
        "#ff2e93",
        "Prismatic Source is ready!",
        "oracle",
        "mode_prismatic_source"
      );
    }
    this.refreshLockObjectiveText();
  }
  /**
   * Ball Locks come strictly from the Underground Vault.
   */
  advanceVaultLock(sourceLabel, x, y) {
    if (this.screen !== "playing") return false;
    const p = this.activePlayer;
    const vaultMult = this.activeModeId === "vault_heist" ? 2 : 1;
    this.lockFlash = 1;
    this.addPrismaticCharge(18);
    this.spawnPrismaticBurst(x, y, 20, 120);
    if (this.balls.length >= 2 || this.telemetry.multiballMode !== "none") {
      this.audio.playLockChime(Math.min(4, this.balls.length));
      this.awardPoints(Math.round(25e3 * vaultMult), x, y, "#ffd400", "REFRACTION BONUS!", true);
      this.triggerCallout(
        "VAULT REFRACTION BONUS!",
        `${sourceLabel} \u2022 SHOOT CRYSTAL JAWS FOR JACKPOT!`,
        "#ffd400"
      );
      return false;
    }
    p.locksLit = Math.min(3, p.locksLit + 1);
    this.audio.playLockChime(p.locksLit);
    if (p.locksLit === 1) {
      p.vaultOpen = false;
      p.vaultRampHits = 0;
      this.awardPoints(Math.round(5e3 * vaultMult), x, y, "#00e5ff", "LOCK 1!", true);
      this.triggerCallout(
        "BALL 1 LOCKED!",
        `HIT ${this.getVaultRampsRequired()} RAMPS \u2192 LOCK 2`,
        "#00e5ff",
        "Ball locked! Keep those ramps rolling!",
        "hype",
        "ball_locked"
      );
      this.refreshLockObjectiveText();
      return false;
    }
    if (p.locksLit === 2) {
      p.vaultOpen = false;
      p.vaultRampHits = 0;
      this.awardPoints(Math.round(8e3 * vaultMult), x, y, "#ffd400", "LOCK 2!", true);
      this.triggerCallout(
        "BALL 2 LOCKED!",
        `HIT ${this.getVaultRampsRequired()} RAMPS \u2192 MULTIBALL!`,
        "#ffd400",
        "Ball locked! One more for multiball!",
        "hype",
        "ball_locked"
      );
      this.refreshLockObjectiveText();
      return false;
    }
    p.locksLit = 0;
    p.vaultRampHits = 0;
    this.launchMultiball(3, "trinity_3");
    return true;
  }
  launchMultiball(targetBallCount, mode) {
    if (this.screen === "title") {
      this.startNewGame();
    }
    const p = this.activePlayer;
    p.multiballCount += 1;
    for (const b of this.balls) {
      if (b.inPlunger) {
        b.inPlunger = false;
        b.hasBeenLaunched = true;
        b.vy = -1320;
        b.vx = -20;
      }
    }
    const chosenMode = mode ?? (targetBallCount >= 4 ? "quad_4" : targetBallCount === 3 ? "trinity_3" : "portal_2");
    this.telemetry.multiballMode = chosenMode;
    this.telemetry.ballSaverTimer = 0;
    this.prismPulse = 1.1;
    this.lockFlash = 0.85;
    const needed = Math.max(0, targetBallCount - (this.balls.length + this.pendingBallLaunches.length));
    if (needed > 0) {
      this.telemetry.multiballBuildupTimer = MULTIBALL_BUILDUP_SEC;
    }
    for (let i = 0; i < needed; i++) {
      this.pendingBallLaunches.push({
        delay: MULTIBALL_BUILDUP_SEC + i * 0.42,
        fromPortal: i % 2 === 1
      });
    }
    this.openTrapDoor("underground_vault", 20);
    this.openTrapDoor("mirror_hideaway", 20);
    this.openCreatureMouth(16, false);
    const modForMode = chosenMode === "retro_wizard" ? "hyper_gravity" : chosenMode === "prismatic_source" ? "super_elastic" : targetBallCount >= 3 ? "hyper_gravity" : "turbo_flippers";
    this.setPhysicsModifier(modForMode, 18, false);
    const modParams = this.getPhysicsModParams();
    this.telemetry.multiballMultiplier = Math.min(8, Math.max(targetBallCount, this.balls.length) + Math.floor(this.multiballBonusMult));
    this.audio.playMultiballFanfare(targetBallCount);
    this.triggerImpactFeel({
      shake: 7.5,
      duration: 0.42,
      rumble: 0.85,
      rumbleDur: 0.68,
      recoilZ: -0.1,
      vibrate: [45, 30, 55, 30, 85],
      strongMag: 0.85,
      weakMag: 0.6
    });
    this.spawnSparks(250, 530, "#ffd400", 26);
    this.shockwaves.push({
      x: 250,
      y: 530,
      radius: 20,
      maxRadius: 210,
      color: targetBallCount >= 4 ? "#ff2e93" : "#00e5ff",
      life: 0.65,
      maxLife: 0.65
    });
    if (chosenMode === "retro_wizard") {
      this.triggerCallout(
        "\u26A1 WIZARD MULTIBALL!",
        `GET READY (2s) \u2022 4-BALL 5X \u2022 ${modParams.label}!`,
        "#ff2e93",
        "Multiball! Retro Wizard Mode engaged!",
        "hype",
        "multiball"
      );
      if (this.screen === "playing") {
        this.audio.playVoiceClip("wizard_mode");
      }
    } else if (chosenMode === "prismatic_source") {
      this.triggerCallout(
        "\u{1F308} PRISMATIC MULTIBALL!",
        `GET READY (2s) \u2022 4-BALL SOURCE \u2022 ${modParams.label}!`,
        "#ff2e93",
        "Multiball! Prismatic Source unleashed!",
        "oracle",
        "multiball"
      );
      if (this.screen === "playing") {
        this.audio.playVoiceClip("mode_prismatic_source");
      }
    } else if (targetBallCount >= 4) {
      this.triggerCallout(
        "4-BALL QUAD MULTIBALL!",
        `GET READY (2s) \u2022 ${modParams.label} \u2022 SHOOT MOUTH FOR 8X!`,
        "#ff2e93",
        "Multiball! Keep your eyes on the flippers!",
        "hype",
        "multiball"
      );
    } else if (targetBallCount === 3) {
      this.triggerCallout(
        "3-BALL TRINITY MULTIBALL!",
        `GET READY (2s) \u2022 ${modParams.label} \u2022 RAMPS STACK MULT!`,
        "#39ff14",
        "Multiball! Keep your eyes on the flippers!",
        "hype",
        "multiball"
      );
    } else {
      this.triggerCallout(
        "2-BALL PORTAL MULTIBALL!",
        `GET READY (2s) \u2022 ${modParams.label} \u2022 CRYSTAL JAWS OPEN!`,
        "#00e5ff",
        "Multiball! Keep your eyes on the flippers!",
        "hype",
        "multiball"
      );
    }
    this.refreshLockObjectiveText();
  }
  activateRetroWizardMode(force = false) {
    if (this.screen === "title") {
      this.startNewGame();
    }
    const p = this.activePlayer;
    const q = this.getWizardQualification(p);
    if (!force && !q.qualified && !this.telemetry.wizardModeActive) {
      this.triggerCallout(
        `WIZARD LOCKED \u2022 ${q.pct}%`,
        q.missingText,
        "#ff2e93"
      );
      return;
    }
    this.telemetry.wizardModeActive = true;
    this.telemetry.wizardModeTimer = 22;
    this.telemetry.wizardModeReady = false;
    this.telemetry.wizardJackpots = 0;
    this.telemetry.prismaticSourceActive = false;
    this.telemetry.prismaticSourceTimer = 0;
    this.remix.wireframeGrid = true;
    this.prismPulse = 1.6;
    this.resetSideLanePosts();
    this.audio.playWizardModeFanfare();
    this.launchMultiball(4, "retro_wizard");
    this.triggerTopperShow("jackpot", 3.8);
    this.refreshLockObjectiveText();
    this.onModeChanged?.();
  }
  triggerTopperShow(kind, duration = 3.4) {
    if (this.topperEventTimer > 0 && this.topperEventKind === "easter_egg" && kind === "jackpot") {
      this.topperEventTimer = Math.max(this.topperEventTimer, duration);
      this.topperEventDuration = Math.max(this.topperEventDuration, duration);
      return;
    }
    this.topperEventKind = kind;
    this.topperEventTimer = Math.max(this.topperEventTimer, duration);
    this.topperEventDuration = Math.max(this.topperEventDuration, duration);
    this.telemetry.topperEventKind = kind;
    this.telemetry.topperEventIntensity = 1;
  }
  completeWizardVictory() {
    if (this.screen === "title") {
      this.startNewGame();
      this.prismStartBurstElapsed = -1;
    }
    const p = this.activePlayer;
    const jpCount = Math.max(4, this.telemetry.wizardJackpots);
    this.telemetry.wizardJackpots = jpCount;
    this.telemetry.wizardModeActive = false;
    this.telemetry.wizardModeTimer = 0;
    p.wizardModeCount += 1;
    p.prismVictoryLit = true;
    p.modesCompleted = [];
    p.modeObjectiveCounts = {};
    p.wizardQualifiedNotified = false;
    this.telemetry.wizardProgress = 0;
    this.telemetry.wizardModeReady = false;
    this.telemetry.prismVictoryLit = true;
    this.telemetry.prismLightIntensity = 1;
    this.prismPulse = 1.8;
    const finishBonus = 4e4 + jpCount * 5e3;
    this.awardPoints(finishBonus, 250, 420, "#ffd400", "WIZARD VICTORY!", true);
    this.triggerTopperShow("jackpot", 4.5);
    this.triggerCallout(
      "\u26A1 RETRO WIZARD COMPLETE!",
      `${jpCount} SURGES \u2022 +${finishBonus.toLocaleString()} DISPERSION BONUS`,
      "#ffd400",
      "Retro Wizard Mode complete! What a legendary run on Prismatic!",
      "hype",
      "wizard_complete"
    );
    this.onModeChanged?.();
  }
  triggerBonusVfx(tier, x, y, hue, playAudio = true) {
    const intensity = tier === "major" || tier === "matrix" ? 1.15 : tier === "multiplier" ? 1.05 : 0.92;
    if (playAudio) {
      this.audio.playBonusFanfare(tier, intensity);
    }
    this.bonusFlash = Math.min(1.4, Math.max(this.bonusFlash, tier === "combo" ? 0.8 : 1.15));
    this.bonusFlashHue = hue;
    this.prismPulse = Math.max(this.prismPulse, tier === "combo" ? 0.95 : 1.35);
    this.shockwaves.push({
      x,
      y,
      radius: 14,
      maxRadius: tier === "combo" ? 74 : 108,
      color: `hsl(${hue}, 100%, 66%)`,
      life: tier === "combo" ? 0.32 : 0.44,
      maxLife: tier === "combo" ? 0.32 : 0.44
    });
  }
  resolvePopTargetHit(pt, idx, b, nx, ny, bumperMult) {
    pt.hits += 1;
    pt.hitFlash = 1;
    this.prismPulse = Math.max(this.prismPulse, pt.hits >= pt.maxHits ? 1.45 : 1.05);
    this.popTargetMomentum = Math.min(4, this.popTargetMomentum + 1);
    const incomingSpeed = Math.hypot(b.vx, b.vy);
    const momentumBonus = this.popTargetMomentum * 55;
    const isFinalHit = pt.hits >= pt.maxHits;
    const kickSpeed = Math.min(
      1180,
      Math.max(
        isFinalHit ? 720 : 590,
        incomingSpeed * (isFinalHit ? 1.32 : 1.22) + (isFinalHit ? 185 : 135) + momentumBonus
      ) * bumperMult
    );
    const tx = -ny;
    const ty = nx;
    const vt = b.vx * tx + b.vy * ty;
    b.vx = nx * kickSpeed + tx * vt * 0.28;
    b.vy = ny * kickSpeed + ty * vt * 0.28;
    const panX = pt.x / TABLE_W * 2 - 1;
    this.audio.playPopTargetHit(idx, isFinalHit, this.popTargetMomentum, panX);
    this.spawnPrismaticBurst(pt.x + nx * pt.radius, pt.y + ny * pt.radius, isFinalHit ? 20 : 12, pt.hue);
    this.shockwaves.push({
      x: pt.x,
      y: pt.y,
      radius: pt.radius,
      maxRadius: pt.radius + (isFinalHit ? 82 : 56),
      color: isFinalHit ? "#ffd400" : `hsl(${pt.hue}, 100%, 64%)`,
      life: isFinalHit ? 0.4 : 0.28,
      maxLife: isFinalHit ? 0.4 : 0.28
    });
    if (isFinalHit) {
      this.shockwaves.push({
        x: pt.x,
        y: pt.y,
        radius: pt.radius * 0.7,
        maxRadius: pt.radius + 42,
        color: "#ffffff",
        life: 0.22,
        maxLife: 0.22
      });
    }
    const sciCatalog = [
      { kind: "prism", label1: "REFRACT BOOST!", f1: "n\u2081sin\u03B8\u2081 = n\u2082sin\u03B8\u2082", label2: "PHOTON SHATTER!", f2: "\u03B8c = 41.8\xB0 \u2022 MAX E" },
      { kind: "spectrum", label1: "DISPERSION +1", f1: "\u03BB = 488nm \u2022 +24% v", label2: "SPECTRUM CLEAR!", f2: "\u0394\u03BB = 310nm \u2022 BURST" },
      { kind: "refract", label1: "MOMENTUM +1", f1: "p = h/\u03BB \u2022 SURGE", label2: "PRISM COLLAPSE!", f2: "E = hc/\u03BB \u2022 +32% v" },
      { kind: "wave", label1: "WAVE RESONANCE", f1: "\u03BB = 532nm \u2022 LOCK", label2: "CRITICAL REFLECT!", f2: "I \u221D E\u2080\xB2 \u2022 VANISH!" }
    ];
    const sci = sciCatalog[idx % sciCatalog.length];
    const pts = isFinalHit ? 6e3 + Math.round(this.popTargetMomentum * 1e3) : 2500 + Math.round(this.popTargetMomentum * 500);
    this.awardPoints(
      pts,
      pt.x,
      pt.y - 14,
      isFinalHit ? "#ffd400" : `hsl(${pt.hue}, 100%, 66%)`,
      isFinalHit ? "POP SHATTER" : "POP TARGET",
      isFinalHit
    );
    this.pushScienceOverlay(
      sci.kind,
      isFinalHit ? sci.label2 : sci.label1,
      isFinalHit ? sci.f2 : sci.f1,
      isFinalHit ? "#ffd400" : `hsl(${pt.hue}, 100%, 70%)`,
      4.2
    );
    this.addPortalCharge(isFinalHit ? 14 : 8);
    this.addPrismaticCharge(isFinalHit ? 7 : 4);
    this.advanceMissionProgress("switch", pt.x, pt.y);
    if (isFinalHit) {
      pt.active = false;
      const anyLeft = this.popTargets.some((t) => t.active);
      if (!anyLeft) {
        this.popTargetRespawnTimer = 5.5;
        this.triggerBonusVfx("matrix", 250, 560, 48);
        this.awardPoints(2e4, 250, 560, "#ffd400", "PRISM MATRIX CLEAR!", true);
        this.triggerCallout(
          "PRISM MATRIX CLEARED!",
          "MAX MOMENTUM \u2022 +20,000 OPTICAL BONUS",
          "#00e5ff"
        );
      }
    }
  }
  hitPopTargetTest(idx = 0) {
    if (this.screen === "title") {
      this.startNewGame();
      this.prismStartBurstElapsed = -1;
    }
    const pt = this.popTargets[idx % this.popTargets.length];
    if (!pt || !pt.active) return;
    const b = this.ball;
    b.inPlunger = false;
    b.hasBeenLaunched = true;
    b.x = pt.x;
    b.y = pt.y - pt.radius - b.radius;
    b.vx = 180;
    b.vy = 420;
    this.resolvePopTargetHit(pt, idx % this.popTargets.length, b, 0, -1, 1);
  }
  activatePrismaticSource(force = false) {
    if (this.screen === "title") {
      this.startNewGame();
    }
    const p = this.activePlayer;
    if (!force && p.prismaticCharge < 100 && !this.telemetry.prismaticSourceActive) {
      this.triggerCallout(
        `SOURCE ${Math.round(p.prismaticCharge)}%`,
        "CHARGE TO 100%",
        "#a855f7"
      );
      return;
    }
    p.prismaticCharge = 0;
    this.activeModeId = "prismatic_source";
    this.telemetry.activeModeId = "prismatic_source";
    this.remix.backglassId = "summit_spectrum";
    this.remix.cityId = "summit_spectrum";
    this.remix.artStyleId = "prism_chrome";
    this.telemetry.prismaticSourceActive = true;
    this.telemetry.prismaticSourceTimer = 25;
    this.audio.playPrismaticSource();
    this.launchMultiball(4, "prismatic_source");
    this.markModeObjectiveComplete("PRISMATIC SOURCE", 250, 420);
    this.refreshLockObjectiveText();
    this.onModeChanged?.();
  }
  spawnMultiballExtra(fromPortal) {
    if (this.balls.length >= 4) return;
    if (fromPortal) {
      const pt = this.portals[this.balls.length % 2];
      const angle = pt.exitAngle + (Math.random() - 0.5) * 0.35;
      const spd = 760;
      const spawnX = Math.max(42, Math.min(PLUNGER_LEFT_WALL - 36, pt.x + Math.cos(angle) * (pt.radius + BALL_RADIUS * 0.35)));
      const spawnY = Math.max(64, Math.min(760, pt.y + Math.sin(angle) * (pt.radius + BALL_RADIUS * 0.35)));
      this.balls.push({
        id: this.nextBallId++,
        x: spawnX,
        y: spawnY,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: BALL_RADIUS,
        inPlunger: false,
        hasBeenLaunched: true,
        laneReentryTimer: 0,
        stuckTimer: 0,
        pocketTimer: 0,
        anchorX: spawnX,
        anchorY: spawnY,
        elevation: 0,
        activeRampId: null,
        rampT: 0,
        rampSpeed: 0,
        rampAwarded: false,
        rampCooldown: 0,
        trappedDoorId: null,
        trapTimer: 0,
        portalCooldown: 1.5,
        magneticHoldCooldown: 0,
        trail: []
      });
      pt.flash = 1;
      this.audio.playPortalWarp();
      this.spawnSparks(pt.x, pt.y, `hsl(${pt.hue}, 100%, 62%)`, 20);
    } else {
      const nb = this.createPlungerBall();
      nb.inPlunger = false;
      nb.hasBeenLaunched = true;
      nb.vy = -(1240 + Math.random() * 220);
      nb.vx = -22 + (Math.random() - 0.5) * 28;
      this.balls.push(nb);
      this.audio.playAutoPlungerSolenoid();
      this.telemetry.autoLaunchFlash = 0.85;
      this.spawnSparks(nb.x, nb.y, "#39ff14", 18);
    }
  }
  updateFlipperPower() {
    const modFlipMult = this.getPhysicsModParams().flipperMult;
    if (this.telemetry.wizardModeActive) {
      this.telemetry.flipperPowerMode = "PRISMATIC";
      this.telemetry.flipperPowerMult = Number(Math.min(1.55, 1.38 * modFlipMult).toFixed(2));
    } else if (this.telemetry.prismaticSourceActive) {
      this.telemetry.flipperPowerMode = "PRISMATIC";
      this.telemetry.flipperPowerMult = Number(Math.min(1.5, 1.32 * modFlipMult).toFixed(2));
    } else if (this.balls.length >= 2 || this.activePhysicsModifier === "turbo_flippers") {
      this.telemetry.flipperPowerMode = "OVERDRIVE";
      this.telemetry.flipperPowerMult = Number(Math.min(1.42, (this.balls.length >= 4 ? 1.24 : 1.18) * modFlipMult).toFixed(2));
    } else if (this.telemetry.comboChain >= 2 || this.activeModeId === "prism_rush") {
      this.telemetry.flipperPowerMode = "COMBO";
      this.telemetry.flipperPowerMult = Number(Math.min(1.26, (1.08 + this.telemetry.comboChain * 0.025) * modFlipMult).toFixed(2));
    } else {
      this.telemetry.flipperPowerMode = "STANDARD";
      this.telemetry.flipperPowerMult = Number(modFlipMult.toFixed(2));
    }
  }
  refreshLockObjectiveText() {
    const p = this.activePlayer;
    const req = this.getVaultRampsRequired();
    const mode = getGameModeById(this.activeModeId);
    const modParams = this.getPhysicsModParams();
    const wq = this.getWizardQualification(p);
    this.telemetry.wizardProgress = wq.modes;
    this.telemetry.wizardModeReady = wq.qualified && !this.telemetry.wizardModeActive;
    if (wq.qualified && !p.wizardQualifiedNotified && !this.telemetry.wizardModeActive && this.screen === "playing") {
      this.checkWizardQualificationNotice();
    }
    this.telemetry.mouthOpen = this.centerpiece.mouthOpen;
    this.telemetry.physicsModifier = this.activePhysicsModifier;
    this.telemetry.physicsModifierLabel = modParams.label;
    this.telemetry.multiballMultiplier = this.balls.length >= 2 ? Math.min(8, this.balls.length + Math.floor(this.multiballBonusMult)) : 1;
    if (p.extraBallsEarned >= 2) {
      this.telemetry.extraBallStatusText = `\u2605 EB MAX (${p.extraBallsEarned}/2)`;
    } else if (p.ebLit && p.ebWindowTimer > 0) {
      this.telemetry.extraBallStatusText = `\u2605 MOUTH ${Math.ceil(p.ebWindowTimer)}s!`;
    } else {
      const banksDone = (p.ebEvoDone ? 1 : 0) + (p.ebBallsDone ? 1 : 0) + (p.ebSteelDone ? 1 : 0);
      if (banksDone < 3) {
        this.telemetry.extraBallStatusText = `EB: ${banksDone}/3 BANKS`;
      } else {
        const reqStreak = 3 + p.extraBallsEarned;
        this.telemetry.extraBallStatusText = `EB: RAMP ${p.ebRampStreak}/${reqStreak}`;
      }
    }
    if (this.telemetry.wizardModeActive) {
      this.telemetry.activeMissionText = `\u26A1 RETRO WIZARD \u2022 ${this.telemetry.wizardJackpots} JACKPOTS`;
    } else if (this.activeMission) {
      const m = this.activeMission;
      this.telemetry.activeMissionText = `${m.title} ${m.progress}/${m.target} \u2022 ${Math.ceil(m.timeLeft)}s`;
    } else {
      this.telemetry.activeMissionText = `${mode.icon} ${mode.name} \u2022 ${mode.ruleTag}`;
    }
    if (p.ebLit && p.ebWindowTimer > 0) {
      this.telemetry.lockObjectiveText = `\u2605 EXTRA BALL LIT (${Math.ceil(p.ebWindowTimer)}s) \u2022 SHOOT OPEN MOUTH! \u2605`;
    } else if (this.telemetry.wizardModeActive) {
      this.telemetry.lockObjectiveText = `\u26A1 WIZARD ${Math.ceil(this.telemetry.wizardModeTimer)}s \u2022 ${this.telemetry.multiballMultiplier}X \u2022 ${modParams.label}`;
    } else if (this.telemetry.wizardModeReady) {
      this.telemetry.lockObjectiveText = "\u26A1 WIZARD QUALIFIED! SHOOT VAULT / MOUTH OR [W]!";
    } else if (this.meteorStorm.active) {
      this.telemetry.lockObjectiveText = `\u2604\uFE0F METEOR STORM ${Math.ceil(this.meteorStorm.timer)}s \u2022 x${this.meteorStorm.stormCombo}`;
    } else if (this.telemetry.skillShotActive && this.balls.some((b) => b.inPlunger)) {
      const laneLetter = ["E", "V", "O"][this.telemetry.skillShotLane] || "V";
      this.telemetry.lockObjectiveText = `SKILL SHOT: AIM LANE [${laneLetter}]`;
    } else if (this.telemetry.prismaticSourceActive) {
      this.telemetry.lockObjectiveText = `PRISMATIC SOURCE ${Math.ceil(this.telemetry.prismaticSourceTimer)}s \u2022 ${this.telemetry.multiballMultiplier}X \u2022 ${modParams.label}`;
    } else if (this.balls.length >= 2) {
      this.telemetry.lockObjectiveText = `${this.balls.length}-BALL \u2022 ${this.telemetry.multiballMultiplier}X MULT \u2022 ${modParams.label}`;
    } else if (this.centerpiece.mouthOpen) {
      this.telemetry.lockObjectiveText = `MOUTH OPEN (${Math.ceil(this.centerpiece.mouthOpenTimer)}s) \u2022 SHOOT CENTER!`;
    } else if (p.prismaticCharge >= 100) {
      this.telemetry.lockObjectiveText = "SOURCE READY \u2022 [P] OR RAMP!";
    } else if (p.vaultOpen) {
      this.telemetry.lockObjectiveText = `VAULT OPEN \u2022 LOCK ${Math.min(3, p.locksLit + 1)}/3`;
    } else {
      this.telemetry.lockObjectiveText = `${mode.icon} ${mode.shortName} \u2022 RAMPS ${p.vaultRampHits}/${req} \u2022 ${this.telemetry.extraBallStatusText}`;
    }
  }
  step(dt) {
    const clampedDt = Math.min(dt, 0.05);
    this.time += clampedDt;
    this.prismPulse = Math.max(0, this.prismPulse - clampedDt * 2.2);
    this.magnetFlash = Math.max(0, this.magnetFlash - clampedDt * 2.5);
    this.lockFlash = Math.max(0, this.lockFlash - clampedDt * 2);
    this.centerpiece.hitFlash = Math.max(0, this.centerpiece.hitFlash - clampedDt * 3.2);
    this.telemetry.autoLaunchFlash = Math.max(0, this.telemetry.autoLaunchFlash - clampedDt * 2.8);
    let startBurstIntensity = 0;
    if (this.screen === "playing" && this.prismStartBurstElapsed >= 0) {
      this.prismStartBurstElapsed += clampedDt;
      const e = this.prismStartBurstElapsed;
      const burstStart = 1.65;
      const burstPeakIn = 1.85;
      const burstPeakOut = 2.55;
      const burstEnd = 2.85;
      if (e >= burstStart && e < burstEnd) {
        if (e < burstPeakIn) {
          const u = (e - burstStart) / (burstPeakIn - burstStart);
          startBurstIntensity = u * u * (3 - 2 * u);
        } else if (e <= burstPeakOut) {
          startBurstIntensity = 1;
        } else {
          const u = 1 - (e - burstPeakOut) / (burstEnd - burstPeakOut);
          startBurstIntensity = u * u * (3 - 2 * u);
        }
      } else if (e >= burstEnd) {
        this.prismStartBurstElapsed = -1;
      }
    }
    const victoryLit = this.screen === "gameover" ? this.players.some((pl) => pl.prismVictoryLit) : this.activePlayer.prismVictoryLit;
    this.telemetry.prismVictoryLit = victoryLit;
    this.telemetry.prismLightIntensity = victoryLit ? 1 : startBurstIntensity;
    if (this.topperEventTimer > 0) {
      this.topperEventTimer = Math.max(0, this.topperEventTimer - clampedDt);
      const fadeOut = Math.min(1, this.topperEventTimer / 0.55);
      this.telemetry.topperEventKind = this.topperEventKind;
      this.telemetry.topperEventIntensity = fadeOut;
      if (this.topperEventTimer <= 0) {
        this.topperEventKind = "none";
        this.topperEventDuration = 0;
        this.telemetry.topperEventKind = "none";
        this.telemetry.topperEventIntensity = 0;
      }
    } else {
      this.telemetry.topperEventKind = "none";
      this.telemetry.topperEventIntensity = 0;
    }
    if (this.ballEndPauseTimer > 0) {
      this.ballEndPauseTimer = Math.max(0, this.ballEndPauseTimer - clampedDt);
      if (this.ballEndPauseTimer === 0 && this.screen === "playing") {
        this.completeBallTransition();
      }
    }
    if (this.gameOverDelayTimer > 0) {
      this.gameOverDelayTimer = Math.max(0, this.gameOverDelayTimer - clampedDt);
      if (this.gameOverDelayTimer === 0 && this.screen === "playing") {
        this.finishGame(true);
      }
    }
    let targetClear = 0;
    if (this.remix.clearTableMode) {
      targetClear = 1;
    } else if (this.screen === "gameover" || this.gameOverDelayTimer > 0) {
      targetClear = 1;
    } else if (this.screen === "playing") {
      const p = this.activePlayer;
      const ballFrac = Math.max(0, Math.min(1, (p.ball - 1) / Math.max(1, p.maxBalls)));
      const wizFrac = Math.max(0, Math.min(1, this.telemetry.wizardProgress / 100));
      const climaxBoost = this.telemetry.wizardModeActive ? 0.35 : this.telemetry.prismaticSourceActive ? 0.22 : 0;
      targetClear = Math.min(0.86, ballFrac * 0.56 + wizFrac * 0.28 + climaxBoost);
    }
    const clearRate = this.remix.clearTableMode || this.gameOverDelayTimer > 0 ? 1.8 : 1.1;
    this.clearTableProgress += (targetClear - this.clearTableProgress) * Math.min(1, clampedDt * clearRate);
    if (Math.abs(targetClear - this.clearTableProgress) < 2e-3) {
      this.clearTableProgress = targetClear;
    }
    this.railFlashLeft = Math.max(0, this.railFlashLeft - clampedDt * 5.2);
    this.railFlashRight = Math.max(0, this.railFlashRight - clampedDt * 5.2);
    this.bonusFlash = Math.max(0, this.bonusFlash - clampedDt * 2.1);
    for (let i = this.railImpacts.length - 1; i >= 0; i--) {
      const ri = this.railImpacts[i];
      ri.life -= clampedDt;
      if (ri.life <= 0) this.railImpacts.splice(i, 1);
    }
    this.popTargetMomentum = Math.max(0, this.popTargetMomentum - clampedDt * 0.22);
    for (const pt of this.popTargets) {
      pt.hitFlash = Math.max(0, pt.hitFlash - clampedDt * 3.4);
      const targetPop = pt.active ? 1 : 0;
      pt.popAnim += (targetPop - pt.popAnim) * Math.min(1, clampedDt * 12);
    }
    if (this.popTargetRespawnTimer > 0) {
      this.popTargetRespawnTimer -= clampedDt;
      if (this.popTargetRespawnTimer <= 0) {
        this.popTargetRespawnTimer = 0;
        for (const pt of this.popTargets) {
          pt.hits = 0;
          pt.active = true;
          pt.hitFlash = 0.85;
        }
        this.audio.playPopTargetRespawn();
      }
    }
    if (this.shotMultTimer > 0) {
      this.shotMultTimer = Math.max(0, this.shotMultTimer - clampedDt);
      if (this.shotMultTimer === 0) this.shotMultiplier = 1;
    }
    if (this.rampComboTimer > 0) {
      this.rampComboTimer = Math.max(0, this.rampComboTimer - clampedDt);
      if (this.rampComboTimer === 0) {
        this.lastRampId = null;
        this.rampsHitInCombo.clear();
      }
    }
    if (this.twinSpinnerTimer > 0) {
      this.twinSpinnerTimer = Math.max(0, this.twinSpinnerTimer - clampedDt);
      if (this.twinSpinnerTimer === 0) this.lastSpinnerSide = null;
    }
    const spinners = [
      { sp: this.spinner, color: "#00e5ff" },
      { sp: this.rightSpinner, color: "#ff2e93" }
    ];
    for (const { sp, color } of spinners) {
      sp.flash = Math.max(0, sp.flash - clampedDt * 3.5);
      sp.hitCooldown = Math.max(0, sp.hitCooldown - clampedDt);
      if (Math.abs(sp.angularVel) > 0.2) {
        const deltaAngle = sp.angularVel * clampedDt;
        sp.angle += deltaAngle;
        sp.tickAccum += Math.abs(deltaAngle);
        sp.angularVel *= Math.pow(0.955, clampedDt * 60);
        while (sp.tickAccum >= Math.PI) {
          sp.tickAccum -= Math.PI;
          sp.totalSpins += 1;
          sp.flash = 0.85;
          if (this.screen === "playing") {
            const isNeon = this.activeModeId === "neon_overdrive";
            const spinPts = (isNeon ? 750 : 250) * this.shotMultiplier;
            this.audio.playSpinnerTick(Math.abs(sp.angularVel) / 28);
            this.awardPoints(spinPts, sp.x, sp.y - 14, isNeon ? "#ff7b00" : color, "SPINNER");
            this.addPortalCharge(2);
            this.addPrismaticCharge(1);
          }
        }
      } else {
        sp.angularVel = 0;
      }
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - clampedDt);
      const frac = this.shakeDuration > 0 ? this.shakeTimer / this.shakeDuration : 0;
      const amp = this.shakeIntensity * frac * frac;
      const oscA = Math.sin(this.time * 58);
      const oscB = Math.cos(this.time * 47 + 1.1);
      this.shakeX = (this.shakeDirX * 0.55 + oscA * 0.85) * amp;
      this.shakeY = (this.shakeDirY * 0.45 + oscB * 0.75) * amp;
      this.shakeRoll = oscA * amp * 28e-4;
      if (this.shakeTimer === 0) {
        this.shakeIntensity = 0;
        this.shakeX = 0;
        this.shakeY = 0;
        this.shakeRoll = 0;
      }
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeRoll = 0;
    }
    if (this.rumbleTimer > 0) {
      this.rumbleTimer = Math.max(0, this.rumbleTimer - clampedDt);
      const rAmp = this.rumbleIntensity * Math.min(1, this.rumbleTimer * 3.5);
      this.shakeX += Math.sin(this.time * 74) * rAmp * 2.2;
      this.shakeY += Math.cos(this.time * 66) * rAmp * 1.8;
      this.shakeRoll += Math.sin(this.time * 52) * rAmp * 22e-4;
      if (this.rumbleTimer === 0) {
        this.rumbleIntensity = 0;
      }
    }
    this.cabinetRecoilZ *= Math.max(0, 1 - clampedDt * 16);
    if (this.callout) {
      this.callout.timer -= clampedDt;
      if (this.callout.timer <= 0) this.callout = null;
    }
    if (this.activeScienceOverlay && this.activeScienceOverlay.timer > 0) {
      this.activeScienceOverlay.timer = Math.max(0, this.activeScienceOverlay.timer - clampedDt);
    }
    for (const entry of this.scoreFeed) {
      entry.age += clampedDt;
    }
    for (const b of this.bumpers) b.hitFlash = Math.max(0, b.hitFlash - clampedDt * 4);
    for (const t of this.targets) t.hitFlash = Math.max(0, t.hitFlash - clampedDt * 4);
    for (const r of this.rollovers) {
      r.flash = Math.max(0, r.flash - clampedDt * 3);
      r.cooldown = Math.max(0, r.cooldown - clampedDt);
    }
    for (const rm of this.ramps) rm.flash = Math.max(0, rm.flash - clampedDt * 2.5);
    for (const sl of this.slingshots) sl.flash = Math.max(0, sl.flash - clampedDt * 4.5);
    for (const bp of this.bouncerPosts) bp.hitFlash = Math.max(0, bp.hitFlash - clampedDt * 5);
    for (const post of this.sideLanePosts) {
      post.hitFlash = Math.max(0, post.hitFlash - clampedDt * 3.5);
      const targetAnim = post.active ? 1 : 0;
      post.retractAnim += (targetAnim - post.retractAnim) * Math.min(1, clampedDt * 14);
    }
    for (const td of this.trapDoors) {
      td.flash = Math.max(0, td.flash - clampedDt * 3);
      if (td.open && td.openTimer < 500) {
        td.openTimer -= clampedDt;
        if (td.openTimer <= 0) {
          td.open = false;
          if (td.id === "underground_vault") {
            this.activePlayer.vaultOpen = false;
          }
        }
      }
    }
    for (const pt of this.portals) {
      pt.spin += clampedDt * (this.activePlayer.portalCharge >= 100 || this.telemetry.prismaticSourceActive || this.telemetry.wizardModeActive ? 5.2 : 1.4);
      pt.flash = Math.max(0, pt.flash - clampedDt * 3);
    }
    const mh = this.magneticHold;
    if (mh.capturedBallId !== null && !this.balls.some((ball) => ball.id === mh.capturedBallId)) {
      this.resetMagneticHold();
    }
    mh.spin += clampedDt * (mh.capturedBallId !== null ? 9.5 + mh.chargeRatio * 11.5 : 1.9);
    mh.pulse = Math.max(0, mh.pulse - clampedDt * 2.6);
    if (mh.cooldown > 0) mh.cooldown = Math.max(0, mh.cooldown - clampedDt);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * clampedDt;
      pt.y += pt.vy * clampedDt;
      pt.vy += 260 * clampedDt;
      pt.life -= clampedDt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y -= 34 * clampedDt;
      pop.life -= clampedDt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= clampedDt;
      const prog = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = sw.maxRadius * prog;
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    if (this.videoMode.active) {
      updateVideoMode(
        this.videoMode,
        clampedDt,
        this.flippers[0].pressed,
        this.flippers[1].pressed,
        (pts) => {
          this.audio.playRollover(Math.floor(Math.random() * 3));
          this.awardPoints(pts, TABLE_W * 0.5, TABLE_H * 0.45, "#39ff14", "PRISM CORE");
        },
        () => {
          this.audio.playNudge(false);
          this.shakeTimer = 0.14;
          this.shakeX = 5;
        },
        (total) => {
          this.triggerCallout(
            "VIDEO MODE COMPLETE",
            `+${total.toLocaleString()} REFLECTION BONUS`,
            "#39ff14"
          );
          this.onProgressPersist();
        }
      );
      return;
    }
    if (this.screen === "playing") {
      if (this.activeMission) {
        this.activeMission.timeLeft -= clampedDt;
        if (this.activeMission.timeLeft <= 0) {
          const expiredTitle = this.activeMission.title;
          this.activeMission = null;
          this.triggerCallout("MISSION TIMED OUT", expiredTitle, "#ff7b00");
        }
      }
      if (this.telemetry.comboTimer > 0) {
        this.telemetry.comboTimer -= clampedDt;
        if (this.telemetry.comboTimer <= 0) {
          this.telemetry.comboChain = 0;
          if (!this.activePlayer.ebLit) {
            this.activePlayer.ebRampStreak = 0;
          }
        }
      }
      const cp = this.centerpiece;
      if (cp.mouthChompTimer > 0) {
        cp.mouthChompTimer = Math.max(0, cp.mouthChompTimer - clampedDt);
      }
      if (cp.mouthOpen) {
        const keepOpen = this.balls.length >= 2 || this.activePlayer.ebLit;
        if (!keepOpen) {
          cp.mouthOpenTimer -= clampedDt;
          if (cp.mouthOpenTimer <= 0) {
            cp.mouthOpen = false;
            cp.mouthOpenTimer = 0;
          }
        }
      }
      if (this.activePlayer.ebLit && this.activePlayer.ebWindowTimer > 0) {
        this.activePlayer.ebWindowTimer -= clampedDt;
        if (this.activePlayer.ebWindowTimer <= 0) {
          this.activePlayer.ebLit = false;
          this.activePlayer.ebWindowTimer = 0;
          this.activePlayer.ebRampStreak = 0;
          this.triggerCallout("EXTRA BALL WINDOW EXPIRED", "CHAIN RAMPS TO RE-LIGHT!", "#ff7b00");
        }
      }
      if (this.activePhysicsModifier !== "none" && this.physicsModifierTimer > 0) {
        if (this.balls.length <= 1 && !this.telemetry.prismaticSourceActive && !this.telemetry.wizardModeActive) {
          this.physicsModifierTimer -= clampedDt;
          if (this.physicsModifierTimer <= 0) {
            this.activePhysicsModifier = "none";
            this.physicsModifierTimer = 0;
          }
        }
      }
      if (this.telemetry.wizardModeActive) {
        this.telemetry.wizardModeTimer -= clampedDt;
        if (this.telemetry.wizardModeTimer <= 0) {
          const jpCount = this.telemetry.wizardJackpots;
          this.telemetry.wizardModeActive = false;
          this.telemetry.wizardModeTimer = 0;
          const p = this.activePlayer;
          p.wizardModeCount += 1;
          p.prismVictoryLit = true;
          p.modesCompleted = [];
          p.modeObjectiveCounts = {};
          p.wizardQualifiedNotified = false;
          this.telemetry.wizardProgress = 0;
          this.telemetry.wizardModeReady = false;
          this.telemetry.prismVictoryLit = true;
          this.telemetry.prismLightIntensity = 1;
          this.prismPulse = 1.8;
          if (this.balls.length <= 1) {
            this.telemetry.multiballMode = "none";
          }
          const finishBonus = 4e4 + jpCount * 5e3;
          this.awardPoints(finishBonus, 250, 420, "#ffd400", "WIZARD VICTORY!", true);
          this.triggerTopperShow("jackpot", 4.5);
          this.triggerCallout(
            "\u26A1 RETRO WIZARD COMPLETE!",
            `${jpCount} SURGES \u2022 +${finishBonus.toLocaleString()} DISPERSION BONUS`,
            "#ffd400",
            "Retro Wizard Mode complete! What a legendary run on Prismatic!",
            "hype",
            "wizard_complete"
          );
          this.onModeChanged?.();
        }
      }
      if (this.telemetry.prismaticSourceActive) {
        this.telemetry.prismaticSourceTimer -= clampedDt;
        if (this.telemetry.prismaticSourceTimer <= 0) {
          this.telemetry.prismaticSourceActive = false;
          this.telemetry.prismaticSourceTimer = 0;
          if (this.balls.length <= 1) {
            this.telemetry.multiballMode = "none";
          }
          this.triggerCallout("SOURCE COMPLETE", "HIT RAMPS \u2192 VAULT", "#00e5ff");
        }
      }
      if (this.telemetry.multiballBuildupTimer > 0) {
        this.telemetry.multiballBuildupTimer = Math.max(0, this.telemetry.multiballBuildupTimer - clampedDt);
      }
      if (this.pendingBallLaunches.length > 0) {
        for (let i = this.pendingBallLaunches.length - 1; i >= 0; i--) {
          this.pendingBallLaunches[i].delay -= clampedDt;
          if (this.pendingBallLaunches[i].delay <= 0) {
            const job = this.pendingBallLaunches.splice(i, 1)[0];
            this.spawnMultiballExtra(Boolean(job.fromPortal));
          }
        }
      }
      const isMbNow = this.balls.length > 1 || this.pendingBallLaunches.length > 0 || this.telemetry.multiballMode !== "none";
      const ballExitedShooterLane = this.balls.some(
        (b) => !b.inPlunger && b.hasBeenLaunched && b.x < PLUNGER_LEFT_WALL - 8
      );
      if (isMbNow) {
        this.telemetry.ballSaverTimer = 0;
      } else if (!this.ballSaveStartedForBall && ballExitedShooterLane) {
        this.ballSaveStartedForBall = true;
        this.telemetry.ballSaverTimer = Math.min(6, BALL_SAVE_DURATION_SEC + this.upgrades.ballSaver * 0.3);
      } else if (this.ballSaveStartedForBall && this.telemetry.ballSaverTimer > 0) {
        this.telemetry.ballSaverTimer = Math.max(0, this.telemetry.ballSaverTimer - clampedDt);
      }
      if (this.telemetry.skillShotActive && !this.balls.some((b) => b.inPlunger)) {
        this.skillShotTimer -= clampedDt;
        if (this.skillShotTimer <= 0) {
          this.telemetry.skillShotActive = false;
          this.skillShotTimer = 0;
          this.activePlayer.skillShotStreak = 0;
        }
      }
      if (this.plungerCharging && this.balls.some((b) => b.inPlunger)) {
        const wasInSweet = this.plungerPull >= SKILL_SHOT_SWEET_MIN && this.plungerPull <= SKILL_SHOT_SWEET_MAX;
        const chargeRate = wasInSweet ? 0.48 : 0.64;
        this.plungerPull += clampedDt * chargeRate * this.plungerOscDir;
        if (this.plungerPull >= 1) {
          this.plungerPull = 1;
          this.plungerOscDir = -1;
        } else if (this.plungerPull <= 0.16) {
          this.plungerPull = 0.16;
          this.plungerOscDir = 1;
        }
        const nowInSweet = this.plungerPull >= SKILL_SHOT_SWEET_MIN && this.plungerPull <= SKILL_SHOT_SWEET_MAX;
        if (nowInSweet && !wasInSweet) {
          this.audio.playSkillShotSweetTick();
        }
      }
      this.updateMeteorStorm(clampedDt);
    } else if (this.screen === "title") {
      this.flippers[0].pressed = this.balls.some((b) => b.y > 720 && b.x < 250 && b.vy > 0);
      this.flippers[1].pressed = this.balls.some((b) => b.y > 720 && b.x >= 250 && b.vy > 0);
      this.centerpiece.mouthOpen = Math.sin(this.time * 0.8) > 0.25;
    }
    const jawTarget = this.centerpiece.mouthChompTimer > 0.35 ? 0.15 : this.centerpiece.mouthOpen ? 1 : 0;
    this.centerpiece.mouthOpenAnim += (jawTarget - this.centerpiece.mouthOpenAnim) * Math.min(1, clampedDt * 10);
    this.updateFlipperPower();
    this.refreshLockObjectiveText();
    const substeps = 12;
    const subDt = clampedDt / substeps;
    for (let s = 0; s < substeps; s++) {
      this.stepPhysics(subDt);
    }
    for (const b of this.balls) {
      if (b.trappedDoorId && (!Number.isFinite(b.trapTimer) || b.trapTimer > 4)) {
        b.trapTimer = 0.45;
      }
      if (b.activeRampId && (!this.ramps.some((r) => r.id === b.activeRampId) || !Number.isFinite(b.rampT))) {
        b.activeRampId = null;
        b.elevation = 0;
        b.rampT = 0;
        b.rampSpeed = 0;
      }
      const badCoords = !Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.vx) || !Number.isFinite(b.vy) || !b.inPlunger && (b.x < 6 || b.x > TABLE_W - 2 || b.y < 6);
      if (badCoords) {
        b.inPlunger = false;
        b.trappedDoorId = null;
        b.activeRampId = null;
        b.elevation = 0;
        b.x = 250;
        b.y = 340;
        b.vx = (Math.random() - 0.5) * 160;
        b.vy = 260;
        b.portalCooldown = 1.5;
        b.magneticHoldCooldown = 1.5;
        b.stuckTimer = 0;
        b.pocketTimer = 0;
        b.anchorX = b.x;
        b.anchorY = b.y;
        b.trail = [];
        this.spawnSparks(b.x, b.y, "#00e5ff", 16);
      }
    }
    if (this.screen === "playing" && this.balls.length === 0 && this.pendingBallLaunches.length === 0 && this.ballEndPauseTimer <= 0 && this.gameOverDelayTimer <= 0) {
      this.balls.push(this.createPlungerBall());
      this.resetMagneticHold();
    }
    let fastestPx = 0;
    let fastestInPlayfield = false;
    for (const b of this.balls) {
      if (b.inPlunger) continue;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > fastestPx) {
        fastestPx = sp;
        fastestInPlayfield = b.x < PLUNGER_LEFT_WALL - 14;
      }
      if (!b.trappedDoorId) {
        b.trail.push({
          x: b.x,
          y: b.y,
          hue: (this.time * (this.telemetry.prismaticSourceActive ? 340 : 180) + b.id * 90) % 360,
          elev: b.elevation
        });
        if (b.trail.length > 14) b.trail.shift();
      }
    }
    const mph = Math.min(138, Math.round(fastestPx * 0.064));
    this.telemetry.ballSpeedMph = mph;
    if (mph > this.telemetry.peakSpeedMph && fastestInPlayfield) {
      this.telemetry.peakSpeedMph = mph;
    }
  }
  stepPhysics(dt) {
    const flipMode = this.telemetry.flipperPowerMode;
    const modFlipMult = this.getPhysicsModParams().flipperMult;
    const baseUpSpeed = flipMode === "PRISMATIC" ? 35 : flipMode === "OVERDRIVE" ? 32 : flipMode === "COMBO" ? 29.8 : 28.2;
    const upSpeed = Math.min(38.5, baseUpSpeed * (0.85 + modFlipMult * 0.15));
    for (const fl of this.flippers) {
      fl.prevAngle = fl.angle;
      const target = fl.pressed && !this.telemetry.tilted ? fl.activeAngle : fl.restAngle;
      const speed = fl.pressed ? upSpeed : 20;
      const diff = target - fl.angle;
      const maxStep = speed * dt;
      if (Math.abs(diff) <= maxStep) {
        fl.angle = target;
      } else {
        fl.angle += Math.sign(diff) * maxStep;
      }
      fl.angularVelocity = (fl.angle - fl.prevAngle) / dt;
    }
    const drainedIds = [];
    for (let bi = 0; bi < this.balls.length; bi++) {
      const b = this.balls[bi];
      const drained = this.stepSingleBall(b, dt);
      if (drained) {
        drainedIds.push(b.id);
      }
    }
    if (this.balls.length > 1) {
      for (let i = 0; i < this.balls.length; i++) {
        const a = this.balls[i];
        if (a.inPlunger || a.trappedDoorId || a.elevation > 0) continue;
        for (let j = i + 1; j < this.balls.length; j++) {
          const b = this.balls[j];
          if (b.inPlunger || b.trappedDoorId || b.elevation > 0) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minDist = a.radius + b.radius;
          if (dist < minDist && dist > 1e-3) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minDist - dist) * 0.505;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const imp = -0.94 * vn;
              a.vx -= imp * nx;
              a.vy -= imp * ny;
              b.vx += imp * nx;
              b.vy += imp * ny;
            }
          }
        }
      }
    }
    for (const id of drainedIds) {
      this.handleBallDrain(id);
    }
  }
  stepSingleBall(b, dt) {
    if (b.portalCooldown > 0) b.portalCooldown = Math.max(0, b.portalCooldown - dt);
    if (b.rampCooldown > 0) b.rampCooldown = Math.max(0, b.rampCooldown - dt);
    if (b.magneticHoldCooldown > 0) b.magneticHoldCooldown = Math.max(0, b.magneticHoldCooldown - dt);
    if (b.inPlunger) {
      b.x = PLUNGER_X;
      b.y = 826 + this.plungerPull * 24;
      b.vx = 0;
      b.vy = 0;
      return false;
    }
    const mh = this.magneticHold;
    if (mh.capturedBallId === b.id) {
      mh.holdTimer += dt;
      mh.chargeRatio = Math.min(1, mh.holdTimer / mh.holdDuration);
      mh.chargePoints += dt * 4800;
      mh.pulse = Math.max(mh.pulse, 0.55 + mh.chargeRatio * 0.45);
      const orbitR = (1 - mh.chargeRatio * 0.78) * 7;
      const orbitAng = mh.spin * 2.55;
      const tremor = mh.chargeRatio > 0.62 ? (mh.chargeRatio - 0.62) * 3.8 : 0;
      b.x = mh.x + Math.cos(orbitAng) * orbitR + (Math.random() - 0.5) * tremor;
      b.y = mh.y + Math.sin(orbitAng) * orbitR + (Math.random() - 0.5) * tremor;
      b.vx = 0;
      b.vy = 0;
      b.elevation = 0;
      b.stuckTimer = 0;
      b.pocketTimer = 0;
      b.anchorX = b.x;
      b.anchorY = b.y;
      if (this.screen === "playing") {
        this.rumbleIntensity = Math.max(this.rumbleIntensity, 0.22 + mh.chargeRatio * 0.36);
        this.rumbleTimer = Math.max(this.rumbleTimer, 0.08);
      }
      if (Math.random() < dt * (28 + mh.chargeRatio * 34)) {
        const sparkCol = mh.chargeRatio > 0.6 ? "#ffd400" : "#00e5ff";
        this.spawnSparks(b.x, b.y, sparkCol, 1);
      }
      if (mh.holdTimer >= mh.holdDuration) {
        const releaseBonus = Math.round(Math.max(2500, mh.chargePoints) * this.shotMultiplier);
        const launchAngle = Math.PI * 0.76 + (Math.random() - 0.5) * 0.2;
        const launchSpeed = 940 + Math.min(240, mh.captures * 34);
        b.x = mh.x + Math.cos(launchAngle) * (mh.radius + b.radius * 0.35);
        b.y = mh.y + Math.sin(launchAngle) * (mh.radius + b.radius * 0.35);
        b.vx = Math.cos(launchAngle) * launchSpeed;
        b.vy = Math.sin(launchAngle) * launchSpeed;
        b.magneticHoldCooldown = 2.6;
        b.portalCooldown = Math.max(b.portalCooldown, 0.45);
        b.anchorX = b.x;
        b.anchorY = b.y;
        b.stuckTimer = 0;
        b.pocketTimer = 0;
        mh.capturedBallId = null;
        mh.holdTimer = 0;
        mh.chargeRatio = 0;
        mh.chargePoints = 0;
        mh.cooldown = 2.2;
        mh.pulse = 1;
        this.audio.playMagneticHoldRelease();
        this.triggerImpactFeel({
          shake: 8.2,
          duration: 0.28,
          rumble: 0.78,
          rumbleDur: 0.26,
          dirX: Math.cos(launchAngle),
          dirY: Math.sin(launchAngle),
          recoilZ: -0.14,
          vibrate: [30, 14, 64],
          strongMag: 0.86,
          weakMag: 0.58
        });
        this.awardPoints(releaseBonus, mh.x, mh.y - 20, "#00e5ff", "FLUX RELEASE!", true);
        this.addPortalCharge(12);
        this.addPrismaticCharge(8);
        this.spawnPrismaticBurst(mh.x, mh.y, 26, mh.hue);
        this.shockwaves.push({
          x: mh.x,
          y: mh.y,
          radius: mh.radius * 0.65,
          maxRadius: mh.fieldRadius + 92,
          color: "#00e5ff",
          life: 0.46,
          maxLife: 0.46
        });
        this.shockwaves.push({
          x: mh.x,
          y: mh.y,
          radius: mh.radius * 0.4,
          maxRadius: mh.fieldRadius + 48,
          color: "#ffd400",
          life: 0.28,
          maxLife: 0.28
        });
        this.pushScienceOverlay("refract", "LORENTZ FLUX TRAP", "F = q(v \xD7 B) \u2022 RELEASE", "#00e5ff", 3.4);
      }
      return false;
    }
    if (b.trappedDoorId) {
      b.trapTimer -= dt;
      if (b.trapTimer <= 0) {
        const trappedId = b.trappedDoorId;
        b.trappedDoorId = null;
        if (trappedId === "creature_mouth") {
          const cp = this.centerpiece;
          const ejectSide = Math.random() < 0.5 ? -1 : 1;
          b.x = cp.x + ejectSide * 8;
          b.y = cp.y + cp.radius + b.radius + 10;
          b.vx = ejectSide * (145 + Math.random() * 55);
          b.vy = 540 + Math.random() * 70;
          if (this.balls.length <= 1 && !this.activePlayer.ebLit) {
            cp.mouthOpen = false;
            cp.mouthOpenTimer = 0;
          }
          this.audio.playPlungerLaunch(0.85);
          this.spawnSparks(cp.x, cp.y + 24, "#00e5ff", 24);
          this.shockwaves.push({
            x: cp.x,
            y: cp.y + 18,
            radius: 12,
            maxRadius: 110,
            color: "#00e5ff",
            life: 0.42,
            maxLife: 0.42
          });
          return false;
        }
        const td = this.trapDoors.find((d) => d.id === trappedId);
        if (td) {
          b.x = td.x + Math.sign(td.ejectVel.x) * 26;
          b.y = td.y - 18;
          b.vx = td.ejectVel.x + (Math.random() - 0.5) * 40;
          b.vy = td.ejectVel.y;
          td.flash = 1;
          if (td.id === "underground_vault") {
            td.open = this.balls.length >= 2 || this.activePlayer.vaultOpen;
            td.openTimer = td.open ? 999 : 0;
          } else {
            td.open = false;
            td.openTimer = 0;
          }
          this.audio.playPlungerLaunch(0.8);
          this.spawnSparks(td.x, td.y, `hsl(${td.hue}, 100%, 60%)`, 20);
          this.shockwaves.push({
            x: td.x,
            y: td.y,
            radius: 10,
            maxRadius: 95,
            color: `hsl(${td.hue}, 100%, 60%)`,
            life: 0.45,
            maxLife: 0.45
          });
        }
      }
      return false;
    }
    const physMod = this.getPhysicsModParams();
    if (b.activeRampId) {
      const ramp = this.ramps.find((r) => r.id === b.activeRampId);
      if (ramp) {
        const rampLen = this.getPolylineLength(ramp.points);
        const SUMMIT_T = 0.34;
        if (b.rampT < SUMMIT_T && !b.rampAwarded) {
          const uphillDecel = 920 * physMod.gravityMult;
          b.rampSpeed -= uphillDecel * dt;
        } else {
          if (!b.rampAwarded) {
            b.rampAwarded = true;
            b.rampSpeed = Math.max(b.rampSpeed, 460);
            this.completeRampShot(ramp, b);
          }
          b.rampSpeed = Math.min(980, b.rampSpeed + 680 * dt);
        }
        b.rampT += b.rampSpeed * dt / rampLen;
        if (b.rampT <= 0 && !b.rampAwarded) {
          const p0 = ramp.points[0];
          const p1 = ramp.points[1];
          const dx = p1.x - p0.x;
          const dy = p1.y - p0.y;
          const len = Math.max(1, Math.hypot(dx, dy));
          const backSpeed = Math.max(280, Math.abs(b.rampSpeed) * 0.92);
          b.x = p0.x - dx / len * 6;
          b.y = p0.y - dy / len * 6;
          b.vx = -(dx / len) * backSpeed + (Math.random() - 0.5) * 40;
          b.vy = -(dy / len) * backSpeed;
          b.elevation = 0;
          b.activeRampId = null;
          b.rampT = 0;
          b.rampSpeed = 0;
          b.rampAwarded = false;
          b.rampCooldown = 0.42;
          this.audio.playRailStrike(backSpeed, (p0.x - 270) / 270, false);
          this.spawnSparks(p0.x, p0.y, "#ff7b00", 8);
          this.popups.push({
            x: p0.x,
            y: p0.y - 18,
            text: "RAMP STALL!",
            color: "#ff7b00",
            life: 0.95,
            maxLife: 0.95,
            scale: 0.95
          });
        } else if (b.rampT >= 1) {
          const end = ramp.points[ramp.points.length - 1];
          b.x = end.x;
          b.y = end.y;
          b.vx = ramp.exitVelocity.x;
          b.vy = ramp.exitVelocity.y;
          b.elevation = 0;
          b.activeRampId = null;
          b.rampT = 0;
          b.rampAwarded = false;
          this.spawnSparks(end.x, end.y, `hsl(${ramp.hue}, 100%, 60%)`, 12);
        } else {
          const pos = this.samplePolyline(ramp.points, b.rampT);
          b.vx = (pos.x - b.x) / dt;
          b.vy = (pos.y - b.y) / dt;
          b.x = pos.x;
          b.y = pos.y;
        }
        return false;
      }
    }
    const multiballPace = this.balls.length >= 2 ? 1.12 : 1;
    const GRAVITY = 1165 * physMod.gravityMult * multiballPace;
    b.vy += GRAVITY * dt;
    const rollDrag = Math.pow(0.998, dt * 60);
    b.vx *= rollDrag;
    b.vy *= rollDrag;
    const maxV = this.balls.length >= 2 || this.telemetry.flipperPowerMult > 1.2 || this.activePhysicsModifier === "hyper_gravity" ? 1960 : 1780;
    const vMag = Math.hypot(b.vx, b.vy);
    if (vMag > maxV) {
      b.vx = b.vx / vMag * maxV;
      b.vy = b.vy / vMag * maxV;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (this.screen === "playing" && !b.inPlunger && b.hasBeenLaunched && b.x > PLUNGER_LEFT_WALL - 4 && b.y > 205) {
      if (b.vy > -140 && b.y > 240) {
        b.laneReentryTimer += dt;
        if (b.y > 795) {
          b.y = Math.min(b.y, 826);
          b.vy *= 0.85;
          b.vx *= 0.85;
        }
        if (b.laneReentryTimer >= 0.5) {
          b.laneReentryTimer = 0;
          b.x = PLUNGER_X;
          b.y = Math.min(b.y, 822);
          b.vy = -(1460 + Math.random() * 120);
          b.vx = -22 + (Math.random() - 0.5) * 14;
          this.telemetry.autoLaunchFlash = 1;
          this.audio.playAutoPlungerSolenoid();
          this.audio.playVoiceClip("auto_launch");
          this.spawnSparks(PLUNGER_X, 824, "#39ff14", 22);
          this.shockwaves.push({
            x: PLUNGER_X,
            y: 824,
            radius: 10,
            maxRadius: 72,
            color: "#39ff14",
            life: 0.35,
            maxLife: 0.35
          });
          this.popups.push({
            x: PLUNGER_X - 30,
            y: 790,
            text: "AUTO-LAUNCH!",
            color: "#39ff14",
            life: 1,
            maxLife: 1,
            scale: 1.05
          });
        }
      } else {
        b.laneReentryTimer = 0;
      }
    } else {
      b.laneReentryTimer = 0;
    }
    if (this.screen === "playing" && this.meteorStorm.active && this.meteorStorm.debris.length > 0) {
      const ms = this.meteorStorm;
      for (let i = ms.debris.length - 1; i >= 0; i--) {
        const m = ms.debris[i];
        const dx = b.x - m.x;
        const dy = b.y - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist < b.radius + m.radius) {
          if (dist > 1e-3) {
            const nx = dx / dist;
            const ny = dy / dist;
            b.vx += nx * 160;
            b.vy += ny * 160;
          }
          ms.stormCombo += 1;
          ms.debrisHits += 1;
          this.prismPulse = 1.25;
          this.shakeTimer = 0.14;
          this.shakeX = (Math.random() - 0.5) * 6;
          this.shakeY = -4;
          this.audio.playMeteorSmash(ms.stormCombo);
          const col = `hsl(${m.hue}, 100%, 62%)`;
          const pts = 2500 + ms.stormCombo * 1200;
          this.awardPoints(pts, m.x, m.y - 14, col, `\u2604\uFE0F METEOR x${ms.stormCombo}`, true);
          this.addPortalCharge(15);
          this.addPrismaticCharge(12);
          this.spawnSparks(m.x, m.y, col, 22);
          this.shockwaves.push({
            x: m.x,
            y: m.y,
            radius: 10,
            maxRadius: 96,
            color: col,
            life: 0.4,
            maxLife: 0.4
          });
          ms.debris.splice(i, 1);
        }
      }
    }
    for (const w of this.walls) {
      if (w.oneWay && b.x > PLUNGER_LEFT_WALL - 2 && b.vx < 0) {
        continue;
      }
      this.resolveBallSegment(
        b,
        w.x1,
        w.y1,
        w.x2,
        w.y2,
        w.restitution,
        dt,
        w.railSide ? (impactSpeed, cx, cy) => {
          if (impactSpeed < 135) return;
          const panX = cx / TABLE_W * 2 - 1;
          this.audio.playRailStrike(impactSpeed, panX, Boolean(w.isMitreCorner));
          const intensity = Math.min(1, (impactSpeed - 120) / 560);
          if (w.railSide === "left") {
            this.railFlashLeft = Math.max(this.railFlashLeft, 0.45 + intensity * 0.55);
          } else if (w.railSide === "right") {
            this.railFlashRight = Math.max(this.railFlashRight, 0.45 + intensity * 0.55);
          } else {
            this.railFlashLeft = Math.max(this.railFlashLeft, 0.35 + intensity * 0.4);
            this.railFlashRight = Math.max(this.railFlashRight, 0.35 + intensity * 0.4);
          }
          if (this.railImpacts.length >= 6) this.railImpacts.shift();
          this.railImpacts.push({
            x: cx,
            y: cy,
            side: w.railSide,
            intensity,
            life: 0.22,
            maxLife: 0.22
          });
          const sparkCount = w.isMitreCorner ? 6 : 4;
          this.spawnSparks(cx, cy, w.isMitreCorner ? "#e0f2fe" : "#cbd5e1", sparkCount);
        } : void 0
      );
    }
    for (const bp of this.bouncerPosts) {
      const dx = b.x - bp.x;
      const dy = b.y - bp.y;
      const dist = Math.hypot(dx, dy);
      const minDist = b.radius + bp.radius;
      if (dist < minDist) {
        let nx = dist > 1e-3 ? dx / dist : bp.biasX;
        let ny = dist > 1e-3 ? dy / dist : bp.biasY;
        const nLen = Math.hypot(nx, ny) || 1;
        nx /= nLen;
        ny /= nLen;
        b.x = bp.x + nx * (minDist + 0.4);
        b.y = bp.y + ny * (minDist + 0.4);
        let kx = nx + bp.biasX * 0.48;
        let ky = ny + bp.biasY * 0.48;
        const kLen = Math.hypot(kx, ky) || 1;
        kx /= kLen;
        ky /= kLen;
        const currentSpeed = Math.hypot(b.vx, b.vy);
        const kick = Math.max(bp.kickSpeed, Math.min(720, currentSpeed * 0.92 + 135));
        b.vx = kx * kick;
        b.vy = ky * kick;
        bp.hitFlash = 1;
        b.stuckTimer = 0;
        this.audio.playBouncerKick();
        this.spawnPrismaticBurst(bp.x + nx * bp.radius, bp.y + ny * bp.radius, 8, bp.hue);
      }
    }
    for (const [side, sp, spColor] of [
      ["left", this.spinner, "#00e5ff"],
      ["right", this.rightSpinner, "#ff2e93"]
    ]) {
      if (sp.hitCooldown <= 0 && Math.abs(b.x - sp.x) < 22 && Math.abs(b.y - sp.y) < 16) {
        const ballSpd = Math.hypot(b.vx, b.vy);
        if (ballSpd > 140) {
          sp.hitCooldown = 0.24;
          const dir = b.vy < 0 ? 1 : -1;
          const boost = this.activeModeId === "neon_overdrive" ? 1.5 : 1;
          sp.angularVel += dir * Math.min(58, ballSpd * 0.055 * boost);
          sp.flash = 1;
          this.spawnSparks(sp.x, sp.y, this.activeModeId === "neon_overdrive" ? "#ff7b00" : spColor, 10);
          if (this.lastSpinnerSide && this.lastSpinnerSide !== side && this.twinSpinnerTimer > 0) {
            this.shotMultiplier = Math.min(5, this.shotMultiplier + 1);
            this.shotMultTimer = 14;
            this.twinSpinnerTimer = 0;
            this.lastSpinnerSide = null;
            this.triggerBonusVfx("combo", sp.x, sp.y, 48);
            this.awardPoints(5e3 * this.shotMultiplier, sp.x, sp.y - 22, "#ffd400", `TWIN SPINNER ${this.shotMultiplier}X!`, true);
            this.triggerCallout("TWIN SPINNER RIP!", `SHOT MULTIPLIER ${this.shotMultiplier}X`, "#ffd400");
            this.spawnPrismaticBurst(sp.x, sp.y, 16, 48);
          } else {
            this.lastSpinnerSide = side;
            this.twinSpinnerTimer = 4.5;
          }
        }
      }
    }
    for (const sl of this.slingshots) {
      if (this.resolveBallSegment(b, sl.ax, sl.ay, sl.bx, sl.by, 0.96, dt)) {
        const kickPower = 665 * physMod.bumperMult;
        const tx = -sl.kickNy;
        const ty = sl.kickNx;
        const vt = b.vx * tx + b.vy * ty;
        b.vx = sl.kickNx * kickPower + tx * vt * 0.25 + (Math.random() - 0.5) * 28;
        b.vy = sl.kickNy * kickPower + ty * vt * 0.25;
        sl.flash = 1;
        this.audio.playSlingshot();
        this.triggerImpactFeel({
          shake: 3.4,
          duration: 0.13,
          dirX: sl.kickNx,
          dirY: sl.kickNy,
          recoilZ: -0.04,
          vibrate: 20,
          strongMag: 0.36,
          weakMag: 0.42
        });
        const mx = (sl.ax + sl.bx) * 0.5;
        const my = (sl.ay + sl.by) * 0.5;
        const p = this.activePlayer;
        p.slingshotHits += 1;
        const newTier = Math.min(4, Math.floor(p.slingshotHits / 5));
        const slingMult = 1 + newTier;
        const crossedTier = newTier > p.slingshotTier && p.slingshotHits % 5 === 0;
        p.slingshotTier = newTier;
        const hitPts = 450 * slingMult;
        const bankAdd = 350 * slingMult;
        p.slingshotBonusBank += bankAdd;
        const tierColors = ["#ff2e93", "#ff7b00", "#ffd400", "#00e5ff", "#39ff14"];
        const hitColor = tierColors[newTier] ?? "#ff2e93";
        const hitLabel = slingMult > 1 ? `SLING ${slingMult}X` : "SLINGSHOT";
        this.awardPoints(hitPts, mx, my, hitColor, hitLabel, true);
        this.advanceMissionProgress("switch", b.x, b.y);
        this.addPrismaticCharge(2);
        this.spawnPrismaticBurst(b.x, b.y, 10 + newTier * 2, 325);
        if (crossedTier) {
          const tierBonus = newTier * 2500;
          const multUp = newTier === 2 || newTier === 4;
          if (multUp) {
            p.multiplier = Math.min(8, p.multiplier + 1);
          }
          this.triggerBonusVfx(multUp ? "multiplier" : "combo", mx, my, 325);
          this.awardPoints(tierBonus, mx, my - 26, "#ffd400", `SLING TIER ${slingMult}X!`, true);
          this.shockwaves.push({
            x: mx,
            y: my,
            radius: 12,
            maxRadius: 88,
            color: hitColor,
            life: 0.36,
            maxLife: 0.36
          });
          this.triggerCallout(
            `SLINGSHOT ${slingMult}X TIER!`,
            multUp ? `BONUS ${p.multiplier}X \u2022 BANK +${p.slingshotBonusBank.toLocaleString()}` : `END-OF-BALL BANK +${p.slingshotBonusBank.toLocaleString()}`,
            hitColor
          );
        }
      }
    }
    {
      const cp = this.centerpiece;
      const dx = b.x - cp.x;
      const dy = b.y - cp.y;
      const dist = Math.hypot(dx, dy);
      const minDist = b.radius + cp.radius;
      if (cp.mouthOpen && cp.mouthChompTimer <= 0 && Math.abs(dx) < 25 && dy > -6 && dy < minDist + 14 && (b.vy < -40 || dist < minDist + 4)) {
        this.handleCreatureMouthCapture(b);
        return false;
      }
      if (dist < minDist && dist > 1e-3) {
        const nx = dx / dist;
        const ny = dy / dist;
        b.x = cp.x + nx * minDist;
        b.y = cp.y + ny * minDist;
        const tx = -ny;
        const ty = nx;
        const vt = b.vx * tx + b.vy * ty;
        const force = (580 + (this.telemetry.prismaticSourceActive ? 110 : 0)) * physMod.bumperMult;
        b.vx = nx * force + tx * vt * 0.22;
        b.vy = ny * force + ty * vt * 0.22;
        cp.hitFlash = 1;
        cp.hits += 1;
        this.prismPulse = 1.1;
        this.audio.playCrystalChime();
        this.recordBoardCollect("sculptureBashed", cp.x, cp.y);
        const cavernBonus = this.activeModeId === "crystal_cavern" ? 2.5 : 1;
        this.awardPoints(Math.round(1500 * cavernBonus), cp.x, cp.y - 24, "#00e5ff", "GUARDIAN", true);
        this.addPortalCharge(12);
        this.addPrismaticCharge(8);
        this.advanceMissionProgress("sculpture", cp.x, cp.y);
        this.advanceMissionProgress("switch", cp.x, cp.y);
        this.spawnPrismaticBurst(cp.x + nx * cp.radius, cp.y + ny * cp.radius, 14, 192);
        this.shockwaves.push({
          x: cp.x,
          y: cp.y,
          radius: cp.radius,
          maxRadius: cp.radius + 64,
          color: "#00e5ff",
          life: 0.34,
          maxLife: 0.34
        });
        if (!cp.mouthOpen && this.screen === "playing") {
          cp.mouthChargeHits += 1;
          const hitsNeeded = this.balls.length >= 2 || this.telemetry.wizardModeActive ? 1 : 2;
          if (cp.mouthChargeHits >= hitsNeeded) {
            this.openCreatureMouth(16, true);
          } else {
            this.popups.push({
              x: cp.x,
              y: cp.y - 40,
              text: "1 MORE HIT \u2192 OPEN MOUTH!",
              color: "#00e5ff",
              life: 1.1,
              maxLife: 1.1,
              scale: 1
            });
          }
        }
        if (this.screen === "playing" && cp.hits % 3 === 0) {
          cp.awakened = true;
          this.openTrapDoor("mirror_hideaway", this.activeModeId === "crystal_cavern" ? 65 : 45);
          if (!this.telemetry.prismaticSourceActive) {
            this.cycleGameMode();
          } else {
            this.triggerCallout(
              "GUARDIAN AWAKENED!",
              "GROTTO OPEN!",
              "#a855f7"
            );
          }
          if (cp.hits === 3) {
            this.uncoverNextClue(cp.x, cp.y);
          }
        }
      }
    }
    for (let i = 0; i < this.bumpers.length; i++) {
      const bm = this.bumpers[i];
      const dx = b.x - bm.x;
      const dy = b.y - bm.y;
      const dist = Math.hypot(dx, dy);
      const minDist = b.radius + bm.radius;
      if (dist < minDist && dist > 1e-3) {
        const nx = dx / dist;
        const ny = dy / dist;
        b.x = bm.x + nx * minDist;
        b.y = bm.y + ny * minDist;
        const tx = -ny;
        const ty = nx;
        const vt = b.vx * tx + b.vy * ty;
        const neonBoost = this.activeModeId === "neon_overdrive" ? 115 : 0;
        const force = (625 + this.upgrades.bumperOverdrive * 90 + neonBoost + (this.telemetry.prismaticSourceActive ? 105 : 0)) * physMod.bumperMult;
        b.vx = nx * force + tx * vt * 0.24;
        b.vy = ny * force + ty * vt * 0.24;
        bm.hitFlash = 1;
        this.prismPulse = 1;
        this.audio.playBumper(i);
        this.triggerImpactFeel({
          shake: 3.1,
          duration: 0.12,
          dirX: nx,
          dirY: ny,
          recoilZ: -0.035,
          vibrate: 16,
          strongMag: 0.34,
          weakMag: 0.38
        });
        const cityBonus = this.remix.cityId === "spectrum_sphere" ? 1.25 : 1;
        const modeBonus = this.activeModeId === "neon_overdrive" ? 3 : 1;
        const pts = Math.round((650 + this.upgrades.bumperOverdrive * 250) * cityBonus * modeBonus);
        this.awardPoints(pts, bm.x, bm.y - 18, `hsl(${bm.hue}, 100%, 62%)`, modeBonus > 1 ? "OVERDRIVE!" : bm.label);
        this.advanceMissionProgress("switch", bm.x, bm.y);
        this.addPortalCharge(9);
        this.addPrismaticCharge(3);
        this.spawnPrismaticBurst(bm.x + nx * bm.radius, bm.y + ny * bm.radius, 12, bm.hue);
        this.shockwaves.push({
          x: bm.x,
          y: bm.y,
          radius: bm.radius,
          maxRadius: bm.radius + 46,
          color: `hsl(${bm.hue}, 100%, 62%)`,
          life: 0.28,
          maxLife: 0.28
        });
        const bumperSci = [
          { kind: "prism", formula: "n=1.52 \u2022 \u03BB=589nm" },
          { kind: "wave", formula: "f=564THz \u2022 PULSE" },
          { kind: "refract", formula: "E=h\u03BD \u2022 +2.8eV" }
        ];
        const sci = bumperSci[i % bumperSci.length];
        this.pushScienceOverlay(sci.kind, bm.label, sci.formula, `hsl(${bm.hue}, 100%, 68%)`, 3.6);
      }
    }
    for (let i = 0; i < this.popTargets.length; i++) {
      const pt = this.popTargets[i];
      if (!pt.active) continue;
      const dx = b.x - pt.x;
      const dy = b.y - pt.y;
      const dist = Math.hypot(dx, dy);
      const minDist = b.radius + pt.radius;
      if (dist < minDist && dist > 1e-3) {
        const nx = dx / dist;
        const ny = dy / dist;
        b.x = pt.x + nx * minDist;
        b.y = pt.y + ny * minDist;
        this.resolvePopTargetHit(pt, i, b, nx, ny, physMod.bumperMult);
      }
    }
    for (const t of this.targets) {
      if (t.isDrop && t.dropped) continue;
      if (this.resolveBallSegment(b, t.x1, t.y1, t.x2, t.y2, 0.91, dt)) {
        t.hitFlash = 1;
        this.audio.playTarget(t.index, t.isDrop);
        const p = this.activePlayer;
        const cityBonus = this.remix.cityId === "prism_citadel" ? 1.25 : 1;
        const modeBonus = this.activeModeId === "crystal_cavern" ? 2.5 : this.activeModeId === "cyber_grid" ? 2 : 1;
        this.awardPoints(Math.round(800 * cityBonus * modeBonus), (t.x1 + t.x2) * 0.5, (t.y1 + t.y2) * 0.5, `hsl(${t.hue}, 100%, 65%)`, t.letter, true);
        this.advanceMissionProgress("switch", b.x, b.y);
        this.addPortalCharge(12);
        this.addPrismaticCharge(6);
        this.spawnPrismaticBurst(b.x, b.y, 12, t.hue);
        if (t.bank === "BALLS") {
          t.dropped = true;
          t.lit = true;
          p.ballsLit[t.index] = true;
          const count = p.ballsLit.filter(Boolean).length;
          if (this.telemetry.wizardModeActive) {
            this.telemetry.wizardJackpots += 1;
            this.triggerTopperShow("jackpot", 3);
            this.awardPoints(1e4, b.x, b.y, "#ff2e93", "WIZARD TARGET!", true);
          }
          if (count === 5) {
            this.triggerBonusVfx("major", 140, 460, 48);
            this.recordBoardCollect("ballsBank", 140, 460);
            this.awardPoints(Math.round(12e3 * modeBonus), 140, 460, "#ffd400", "DISPERSION BONUS!", true);
            this.openTrapDoor("mirror_hideaway", 55);
            p.ebBallsDone = true;
            this.checkExtraBallBankMilestone(140, 460);
            p.ballsLit = [false, false, false, false, false];
            for (const bt of this.targets) {
              if (bt.bank === "BALLS") {
                bt.dropped = false;
                bt.lit = false;
              }
            }
            this.markModeObjectiveComplete("BALLS BANK", 140, 460);
            this.discoverHiddenCave(0, 120, 460);
          }
        } else {
          t.lit = true;
          p.steelLit[t.index] = true;
          const count = p.steelLit.filter(Boolean).length;
          if (this.telemetry.wizardModeActive) {
            this.telemetry.wizardJackpots += 1;
            this.triggerTopperShow("jackpot", 3);
            this.awardPoints(1e4, b.x, b.y, "#00e5ff", "WIZARD TARGET!", true);
          }
          if (count === 2) {
            this.openTrapDoor("mirror_hideaway", 45);
          }
          if (count === 5) {
            this.triggerBonusVfx("major", 380, 460, 192);
            this.recordBoardCollect("steelBank", 380, 460);
            this.awardPoints(Math.round(15e3 * modeBonus), 380, 460, "#00e5ff", "REFLECTION BONUS!", true);
            this.addPortalCharge(100);
            this.openTrapDoor("mirror_hideaway", 55);
            p.ebSteelDone = true;
            this.checkExtraBallBankMilestone(380, 460);
            p.steelLit = [false, false, false, false, false];
            for (const st of this.targets) {
              if (st.bank === "STEEL") st.lit = false;
            }
            this.markModeObjectiveComplete("STEEL BANK", 380, 460);
            this.triggerCallout(
              "S-T-E-E-L REFLECTION BONUS!",
              "PORTALS CHARGED \u2022 GROTTO OPEN",
              "#00e5ff"
            );
          }
        }
      }
    }
    for (const ro of this.rollovers) {
      if (ro.cooldown > 0) continue;
      if (Math.hypot(b.x - ro.x, b.y - ro.y) < ro.radius + b.radius * 0.65) {
        ro.cooldown = 0.6;
        ro.flash = 1;
        this.audio.playRollover(ro.index);
        const p = this.activePlayer;
        p.evoLit[ro.index] = true;
        ro.lit = true;
        if (this.screen === "playing" && this.telemetry.skillShotActive && this.skillShotTimer > 0) {
          const isSuper = ro.index === this.telemetry.skillShotLane;
          const isPrecisionSuper = isSuper && this.lastLaunchPrecision;
          this.telemetry.skillShotActive = false;
          this.skillShotTimer = 0;
          p.skillShotStreak += 1;
          p.totalSkillShots += 1;
          if (isPrecisionSuper) {
            p.precisionSkillShots += 1;
          }
          this.audio.playSkillShotFanfare(isSuper);
          this.prismPulse = isPrecisionSuper ? 1.6 : 1.3;
          this.addPortalCharge(isPrecisionSuper ? 45 : isSuper ? 30 : 20);
          this.addPrismaticCharge(isPrecisionSuper ? 35 : isSuper ? 25 : 15);
          if (isSuper) {
            p.multiplier = Math.min(8, p.multiplier + 1);
          }
          const skillPts = isPrecisionSuper ? 3e4 : isSuper ? 2e4 : 1e4;
          const label = isPrecisionSuper ? "PRECISION SKILL SHOT!" : isSuper ? "SUPER SKILL SHOT!" : "SKILL SHOT!";
          this.awardPoints(skillPts, ro.x, ro.y + 18, isPrecisionSuper ? "#39ff14" : "#ffd400", label, true);
          this.spawnSparks(ro.x, ro.y, isPrecisionSuper ? "#39ff14" : "#ffd400", isPrecisionSuper ? 34 : 26);
          this.shockwaves.push({
            x: ro.x,
            y: ro.y,
            radius: 14,
            maxRadius: isPrecisionSuper ? 148 : 120,
            color: isPrecisionSuper ? "#39ff14" : "#ffd400",
            life: 0.48,
            maxLife: 0.48
          });
          const skillClip = isSuper ? "super_skill" : Math.random() < 0.5 ? "skill_shot" : "skill_shot_2";
          const streakSuffix = p.skillShotStreak >= 2 ? ` \u2022 ${p.skillShotStreak}x STREAK!` : "";
          this.triggerCallout(
            label,
            isPrecisionSuper ? `+30,000 \u2022 MULT ${p.multiplier}X${streakSuffix}` : isSuper ? `+20,000 \u2022 MULT ${p.multiplier}X${streakSuffix}` : `+10,000 LAUNCH BONUS${streakSuffix}`,
            isPrecisionSuper ? "#39ff14" : "#ffd400",
            isPrecisionSuper ? "Precision super skill shot! Dead center in the gold zone!" : isSuper ? "Super skill shot! What a launch!" : "Sweet launch! Nailed the skill shot right down the chute!",
            "hype",
            skillClip
          );
          if (isPrecisionSuper) {
            this.evaluateEasterEggs("precision_skill_shot", ro.x, ro.y);
          }
          this.evaluateEasterEggs("skill_shot", ro.x, ro.y);
        } else {
          this.awardPoints(750, ro.x, ro.y, "#39ff14", ro.letter);
        }
        this.advanceMissionProgress("switch", ro.x, ro.y);
        this.addPortalCharge(10);
        this.addPrismaticCharge(6);
        if (p.evoLit.every(Boolean)) {
          p.evoCompletions += 1;
          p.multiplier = Math.min(8, p.multiplier + 1);
          p.evoLit = [false, false, false];
          p.ebEvoDone = true;
          this.checkExtraBallBankMilestone(243, 145);
          this.syncTableStateToActivePlayer();
          this.recordBoardCollect("evoLanes", 243, 145);
          this.triggerBonusVfx("multiplier", 243, 145, 118);
          const bonus = this.remix.cityId === "nebula_vortex" ? 13e3 : 1e4;
          this.awardPoints(bonus, 243, 145, "#39ff14", `MULT ${p.multiplier}X!`, true);
          this.openTrapDoor("mirror_hideaway", 40);
          this.addPrismaticCharge(30);
          this.triggerCallout(
            `E-V-O REFRACTION BONUS \u2022 ${p.multiplier}X`,
            "GROTTO OPEN \u2022 +30% SOURCE",
            "#39ff14"
          );
        }
      }
    }
    for (const ramp of this.ramps) {
      if (b.rampCooldown > 0) continue;
      const d = Math.hypot(b.x - ramp.entry.x, b.y - ramp.entry.y);
      if (d < ramp.entryRadius && b.vy < ramp.minEntryVy) {
        const p0 = ramp.points[0];
        const p1 = ramp.points[1];
        const rdx = p1.x - p0.x;
        const rdy = p1.y - p0.y;
        const rLen = Math.max(1, Math.hypot(rdx, rdy));
        const dirX = rdx / rLen;
        const dirY = rdy / rLen;
        const vMag2 = Math.max(1, Math.hypot(b.vx, b.vy));
        const alongSpeed = b.vx * dirX + b.vy * dirY;
        const alignment = alongSpeed / vMag2;
        if (alignment >= 0.72 && alongSpeed >= 460) {
          b.activeRampId = ramp.id;
          b.elevation = 1;
          b.rampT = 0.02;
          b.rampSpeed = Math.min(1180, alongSpeed * 0.96);
          b.rampAwarded = false;
          ramp.flash = Math.max(ramp.flash, 0.45);
          this.audio.playRailStrike(alongSpeed * 0.7, (ramp.entry.x - 270) / 270, false);
          return false;
        }
      }
    }
    for (const td of this.trapDoors) {
      if (!td.open) continue;
      if (Math.hypot(b.x - td.x, b.y - td.y) < td.radius + b.radius * 0.45) {
        b.trappedDoorId = td.id;
        b.trapTimer = 0.72;
        b.x = td.x;
        b.y = td.y;
        b.vx = 0;
        b.vy = 0;
        td.flash = 1;
        const p = this.activePlayer;
        p.trapDoorsTriggered += 1;
        this.audio.playTrapDoorChime();
        const cityBonus = this.remix.cityId === "twilight_bay" ? 1.3 : 1;
        this.awardPoints(
          Math.round(5e3 * cityBonus),
          td.x,
          td.y - 16,
          `hsl(${td.hue}, 100%, 62%)`,
          td.name,
          true
        );
        this.addPortalCharge(25);
        if (td.id === "underground_vault") {
          if (this.telemetry.wizardModeReady && !this.telemetry.wizardModeActive) {
            this.activateRetroWizardMode(false);
          } else {
            this.advanceVaultLock(td.name, td.x, td.y);
          }
        } else {
          this.discoverHiddenCave(1, td.x, td.y);
          if (this.screen === "playing" && this.balls.length === 1 && p.trapDoorsTriggered % 4 === 0) {
            startVideoMode(this.videoMode, this.remix);
            this.triggerCallout(
              "VIDEO MODE!",
              "STEER WITH FLIPPERS",
              `hsl(${td.hue}, 100%, 65%)`,
              "Video mode engaged!",
              "hype",
              "video_mode"
            );
          }
        }
        return false;
      }
    }
    if (b.magneticHoldCooldown <= 0 && b.elevation === 0 && !b.inPlunger && !b.trappedDoorId && !b.activeRampId && this.magneticHold.capturedBallId === null && this.magneticHold.cooldown <= 0) {
      const mhd = this.magneticHold;
      const dx = mhd.x - b.x;
      const dy = mhd.y - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist < mhd.radius + b.radius * 0.25) {
        mhd.capturedBallId = b.id;
        mhd.holdTimer = 0;
        mhd.chargeRatio = 0;
        mhd.chargePoints = 1e3;
        mhd.captures += 1;
        mhd.pulse = 1;
        b.vx = 0;
        b.vy = 0;
        b.x = mhd.x;
        b.y = mhd.y;
        b.stuckTimer = 0;
        b.pocketTimer = 0;
        b.anchorX = mhd.x;
        b.anchorY = mhd.y;
        this.audio.playMagneticHoldCapture();
        this.triggerImpactFeel({
          shake: 3.4,
          duration: 0.16,
          rumble: 0.42,
          rumbleDur: 0.24,
          vibrate: [24, 14, 30],
          strongMag: 0.45,
          weakMag: 0.55
        });
        this.spawnSparks(mhd.x, mhd.y, "#00e5ff", 18);
        this.shockwaves.push({
          x: mhd.x,
          y: mhd.y,
          radius: mhd.fieldRadius,
          maxRadius: mhd.radius * 0.55,
          color: "#00e5ff",
          life: 0.24,
          maxLife: 0.24
        });
        this.pushScienceOverlay("refract", "LORENTZ FLUX TRAP", "F = q(v \xD7 B) \u2022 CHARGING", "#00e5ff", 2.4);
        this.triggerCallout("LORENTZ FLUX TRAP", "MAGNETIC HOLD CHARGING...", "#00e5ff");
        return false;
      } else if (dist < mhd.fieldRadius && dist > 0.01) {
        const pull = (1 - dist / mhd.fieldRadius) * 760;
        b.vx += dx / dist * pull * dt;
        b.vy += dy / dist * pull * dt;
      }
    }
    if (b.portalCooldown <= 0 && (this.activePlayer.portalCharge >= 100 || this.telemetry.prismaticSourceActive)) {
      for (let i = 0; i < 2; i++) {
        const src = this.portals[i];
        const dst = this.portals[1 - i];
        if (Math.hypot(b.x - src.x, b.y - src.y) < src.radius + b.radius * 0.5) {
          const outSpeed = 720 + this.upgrades.portalMult * 110;
          const exitOffset = dst.radius + b.radius * 0.35;
          let exitX = dst.x + Math.cos(dst.exitAngle) * exitOffset;
          let exitY = dst.y + Math.sin(dst.exitAngle) * exitOffset;
          exitX = Math.max(42, Math.min(PLUNGER_LEFT_WALL - 36, exitX));
          exitY = Math.max(64, Math.min(760, exitY));
          for (const other of this.balls) {
            if (other.id === b.id) continue;
            const odx = exitX - other.x;
            const ody = exitY - other.y;
            const od = Math.hypot(odx, ody);
            if (od < b.radius * 2.2) {
              const pushAng = od > 0.01 ? Math.atan2(ody, odx) : dst.exitAngle;
              exitX = Math.max(42, Math.min(PLUNGER_LEFT_WALL - 36, exitX + Math.cos(pushAng) * 18));
              exitY = Math.max(64, Math.min(760, exitY + Math.sin(pushAng) * 18));
            }
          }
          b.x = exitX;
          b.y = exitY;
          b.vx = Math.cos(dst.exitAngle) * outSpeed;
          b.vy = Math.sin(dst.exitAngle) * outSpeed;
          b.elevation = 0;
          b.inPlunger = false;
          b.activeRampId = null;
          b.trappedDoorId = null;
          b.rampT = 0;
          b.rampSpeed = 0;
          b.stuckTimer = 0;
          b.pocketTimer = 0;
          b.anchorX = b.x;
          b.anchorY = b.y;
          b.trail = [];
          b.portalCooldown = 1.45;
          src.flash = 1;
          dst.flash = 1;
          const p = this.activePlayer;
          if (!this.telemetry.prismaticSourceActive) {
            p.portalCharge = this.activeModeId === "cyber_grid" ? 40 : 15;
          }
          p.portalsUsed += 1;
          this.recordBoardCollect("portalWarped", dst.x, dst.y);
          this.advanceMissionProgress("portal", dst.x, dst.y);
          this.audio.playPortalWarp();
          this.triggerImpactFeel({
            shake: 4.8,
            duration: 0.22,
            rumble: 0.45,
            rumbleDur: 0.24,
            dirX: Math.cos(dst.exitAngle),
            dirY: Math.sin(dst.exitAngle),
            vibrate: [20, 16, 36],
            strongMag: 0.55,
            weakMag: 0.45
          });
          const cityBonus = this.remix.cityId === "prism_portal" ? 1.25 : 1;
          const gridBonus = this.activeModeId === "cyber_grid" ? 2.5 : 1;
          const pts = Math.round(4500 * (1 + this.upgrades.portalMult * 0.5) * cityBonus * gridBonus);
          this.awardPoints(pts, dst.x, dst.y - 18, `hsl(${dst.hue}, 100%, 62%)`, "PORTAL WARP!", true);
          this.addPrismaticCharge(14);
          this.spawnSparks(src.x, src.y, `hsl(${src.hue}, 100%, 62%)`, 18);
          this.spawnSparks(dst.x, dst.y, `hsl(${dst.hue}, 100%, 62%)`, 22);
          this.shockwaves.push({
            x: dst.x,
            y: dst.y,
            radius: 12,
            maxRadius: 110,
            color: `hsl(${dst.hue}, 100%, 62%)`,
            life: 0.45,
            maxLife: 0.45
          });
          if (this.activeModeId === "cyber_grid") {
            for (const bt of this.targets) {
              if (bt.bank === "BALLS") bt.dropped = false;
            }
          }
          const inSingleBall = this.balls.length === 1 && this.pendingBallLaunches.length === 0 && this.telemetry.multiballMode === "none";
          if (inSingleBall && p.prismaticCharge >= 100 && !this.telemetry.prismaticSourceActive) {
            this.activatePrismaticSource(false);
          } else if (inSingleBall && p.locksLit >= 2 && p.totalRampHits >= 18) {
            this.launchMultiball(4, "quad_4");
          } else if (inSingleBall && p.locksLit >= 2 && p.totalRampHits >= 12) {
            this.launchMultiball(2, "portal_2");
          } else {
            this.triggerCallout(
              "PORTAL WARP!",
              `${src.label} \u2192 ${dst.label}`,
              `hsl(${dst.hue}, 100%, 65%)`
            );
          }
          break;
        }
      }
    }
    const isMultiballNow = this.balls.length > 1 || this.pendingBallLaunches.length > 0 || this.telemetry.multiballMode !== "none";
    if (!isMultiballNow) {
      for (const post of this.sideLanePosts) {
        if (!post.active) continue;
        const dx = b.x - post.x;
        const dy = b.y - post.y;
        const dist = Math.hypot(dx, dy);
        const minDist = b.radius + post.radius;
        if (dist < minDist) {
          b.x = post.x + (post.side === "left" ? 10 : -10);
          b.y = post.y - minDist - 2;
          b.vx = post.side === "left" ? 235 : -235;
          b.vy = -790;
          post.active = false;
          post.hitFlash = 1;
          if (this.screen === "playing") {
            this.activePlayer.sideLaneSaves += 1;
            this.audio.playSideLaneSave();
            this.awardPoints(3500, post.x, post.y - 22, "#39ff14", "SIDE SAVE!", true);
            this.spawnSparks(post.x, post.y, "#39ff14", 22);
            this.shockwaves.push({
              x: post.x,
              y: post.y,
              radius: 10,
              maxRadius: 72,
              color: "#39ff14",
              life: 0.4,
              maxLife: 0.4
            });
            this.triggerCallout(
              "SIDE LANE SAVE!",
              `${post.side === "left" ? "LEFT" : "RIGHT"} POST KICKBACK`,
              "#39ff14"
            );
          }
        }
      }
    }
    for (const fl of this.flippers) {
      this.resolveBallFlipper(b, fl, dt);
    }
    if (!b.inPlunger && !b.trappedDoorId && !b.activeRampId && b.x < PLUNGER_LEFT_WALL - 8 && b.y < 845) {
      const leftCradled = this.flippers[0].pressed && !this.telemetry.tilted && b.x > 60 && b.x < 245 && b.y > 700 && b.y < 830;
      const rightCradled = this.flippers[1].pressed && !this.telemetry.tilted && b.x > 255 && b.x < 440 && b.y > 700 && b.y < 830;
      const isIntentionallyCradled = leftCradled || rightCradled;
      if (isIntentionallyCradled) {
        b.stuckTimer = 0;
        b.pocketTimer = 0;
        b.anchorX = b.x;
        b.anchorY = b.y;
      } else {
        const speed = Math.hypot(b.vx, b.vy);
        if (speed < 45) {
          b.stuckTimer += dt;
        } else {
          b.stuckTimer = Math.max(0, b.stuckTimer - dt * 2.5);
        }
        const dispFromAnchor = Math.hypot(b.x - b.anchorX, b.y - b.anchorY);
        if (dispFromAnchor < 15) {
          b.pocketTimer += dt;
        } else {
          b.anchorX = b.x;
          b.anchorY = b.y;
          b.pocketTimer = 0;
        }
        if (b.stuckTimer >= 0.6 || b.pocketTimer >= 1.15) {
          const targetX = 250 + (Math.random() - 0.5) * 60;
          const targetY = b.y > 680 ? 520 : b.y < 220 ? 340 : 440;
          let kx = targetX - b.x;
          let ky = targetY - b.y;
          const kLen = Math.hypot(kx, ky) || 1;
          kx /= kLen;
          ky /= kLen;
          const kickSpd = b.y > 700 ? 480 : 430;
          b.vx = kx * kickSpd;
          b.vy = ky * kickSpd;
          b.x += kx * 3;
          b.y += ky * 3;
          b.stuckTimer = 0;
          b.pocketTimer = 0;
          b.anchorX = b.x;
          b.anchorY = b.y;
          this.audio.playBouncerKick();
          this.spawnPrismaticBurst(b.x, b.y, 10, this.time * 240 % 360);
        }
      }
    }
    if (this.screen === "playing" && !isMultiballNow && b.y > 830 && b.y < 878 && b.x > 195 && b.x < 305 && b.vy > 0 && this.activePlayer.magnetCharges > 0) {
      this.activePlayer.magnetCharges -= 1;
      b.vy = -880;
      b.vx = (250 - b.x) * 3.5;
      this.magnetFlash = 1;
      this.audio.playPortalWarp();
      this.spawnSparks(250, 848, "#39ff14", 20);
      this.triggerCallout("MAGNET SAVE!", "COIL KICKBACK", "#39ff14", "Ball saved! Shoot again!", "hype", "ball_saved");
      return false;
    }
    return b.y > TABLE_H + 28;
  }
  completeRampShot(ramp, _b) {
    ramp.flash = 1;
    ramp.hits += 1;
    this.spawnPrismaticBurst(ramp.entry.x, ramp.entry.y, 14, ramp.hue);
    const p = this.activePlayer;
    p.rampCombos += 1;
    p.totalRampHits += 1;
    this.audio.playRampSweep(p.rampCombos);
    this.triggerImpactFeel({
      shake: this.telemetry.wizardModeActive ? 6.8 : 4.2,
      duration: this.telemetry.wizardModeActive ? 0.34 : 0.2,
      rumble: this.telemetry.wizardModeActive ? 0.78 : 0.4,
      rumbleDur: this.telemetry.wizardModeActive ? 0.45 : 0.24,
      recoilZ: -0.06,
      vibrate: this.telemetry.wizardModeActive ? [35, 25, 55, 25, 75] : [18, 22, 32],
      strongMag: this.telemetry.wizardModeActive ? 0.8 : 0.45,
      weakMag: 0.5
    });
    const cityBonus = this.remix.cityId === "summit_spectrum" ? 1.25 : 1;
    const rampUpgradeBonus = 1 + this.upgrades.rampOverdrive * 0.35;
    const rushBonus = (this.activeModeId === "prism_rush" ? 2.5 : 1) * rampUpgradeBonus;
    if (this.balls.length >= 2) {
      this.multiballBonusMult = Math.min(4, this.multiballBonusMult + 0.5);
    }
    if (this.screen === "playing" && p.ebEvoDone && p.ebBallsDone && p.ebSteelDone && !p.ebLit && p.extraBallsEarned < 2) {
      p.ebRampStreak += 1;
      const reqStreak = 3 + p.extraBallsEarned;
      if (p.ebRampStreak >= reqStreak) {
        this.lightExtraBallChallenge();
      } else {
        this.popups.push({
          x: ramp.entry.x,
          y: ramp.entry.y - 36,
          text: `\u2605 EB RAMP ${p.ebRampStreak}/${reqStreak}`,
          color: "#ffd400",
          life: 1.25,
          maxLife: 1.25,
          scale: 1.15
        });
      }
    }
    if (this.telemetry.wizardModeActive) {
      this.telemetry.wizardJackpots += 1;
      this.triggerTopperShow("jackpot", 3.4);
      this.awardPoints(
        Math.round(16e3 * cityBonus * this.shotMultiplier),
        ramp.entry.x,
        ramp.entry.y,
        "#ffd400",
        `\u26A1 DISPERSION SURGE #${this.telemetry.wizardJackpots}`,
        true
      );
      this.triggerCallout(
        `\u26A1 DISPERSION SURGE #${this.telemetry.wizardJackpots}!`,
        `${ramp.name} \u2022 5X SPECTRUM BONUS`,
        "#ffd400"
      );
    } else {
      const prevRamp = this.rampComboTimer > 0 ? this.lastRampId : null;
      this.rampsHitInCombo.add(ramp.id);
      this.rampComboTimer = 4.8;
      this.lastRampId = ramp.id;
      let comboBonusPts = 0;
      let comboLabel = `RAMP x${p.rampCombos}`;
      if (this.rampsHitInCombo.size >= 3) {
        this.shotMultiplier = Math.min(5, this.shotMultiplier + 2);
        this.shotMultTimer = 11;
        comboBonusPts = 15e3;
        comboLabel = `PERIMETER TRIFECTA ${this.shotMultiplier}X!`;
        this.triggerBonusVfx("major", ramp.entry.x, ramp.entry.y, 48);
        this.triggerCallout("FULL PERIMETER TRIFECTA!", `ALL 3 RAMPS \u2022 ${this.shotMultiplier}X SHOT MULT`, "#ffd400");
        this.rampsHitInCombo.clear();
        this.addPrismaticCharge(16);
      } else if (prevRamp && prevRamp !== ramp.id) {
        this.shotMultiplier = Math.min(5, this.shotMultiplier + 1);
        this.shotMultTimer = 9.5;
        const isCrossover = prevRamp === "left_prism_ramp" && ramp.id === "right_overdrive_ramp" || prevRamp === "right_overdrive_ramp" && ramp.id === "left_prism_ramp";
        comboBonusPts = isCrossover ? 4500 : 6e3;
        comboLabel = isCrossover ? `CROSSOVER COMBO ${this.shotMultiplier}X!` : `SPIRAL CHAIN ${this.shotMultiplier}X!`;
        this.triggerBonusVfx("combo", ramp.entry.x, ramp.entry.y, ramp.hue);
        this.triggerCallout(
          isCrossover ? "CROSSOVER RAMP COMBO!" : "SPECTRUM SPIRAL CHAIN!",
          `${ramp.name} \u2022 SHOT MULT ${this.shotMultiplier}X`,
          `hsl(${ramp.hue}, 100%, 62%)`
        );
      }
      this.awardPoints(
        Math.round((3e3 + p.rampCombos * 600 + comboBonusPts) * cityBonus * rushBonus * this.shotMultiplier),
        ramp.entry.x,
        ramp.entry.y,
        `hsl(${ramp.hue}, 100%, 62%)`,
        comboLabel,
        true
      );
    }
    this.addPortalCharge(20);
    this.addPrismaticCharge(8);
    if (ramp.id === "left_prism_ramp") this.recordBoardCollect("leftRamp", ramp.entry.x, ramp.entry.y);
    else if (ramp.id === "center_spectrum_ramp") this.recordBoardCollect("centerRamp", ramp.entry.x, ramp.entry.y);
    else if (ramp.id === "right_overdrive_ramp") this.recordBoardCollect("rightRamp", ramp.entry.x, ramp.entry.y);
    this.advanceMissionProgress(
      ramp.id === "center_spectrum_ramp" ? "center_ramp" : "ramp",
      ramp.entry.x,
      ramp.entry.y
    );
    if (p.rampCombos > 0 && p.rampCombos % 6 === 0) {
      this.markModeObjectiveComplete("RAMP COMBO", ramp.entry.x, ramp.entry.y);
    }
    if (ramp.id === "center_spectrum_ramp" && p.prismaticCharge >= 100 && this.balls.length === 1 && this.telemetry.multiballMode === "none" && !this.telemetry.prismaticSourceActive && !this.telemetry.wizardModeActive) {
      this.activatePrismaticSource(false);
      return;
    }
    if (p.rampCombos > 0 && p.rampCombos % 5 === 0 && !this.meteorStorm.active && !this.telemetry.wizardModeActive) {
      this.triggerMeteorStorm();
    }
    const unlockedBefore = this.easterEggs.getUnlockedIds().length;
    this.evaluateEasterEggs("ramp_milestone", ramp.entry.x, ramp.entry.y);
    const triggeredRampSecret = this.easterEggs.getUnlockedIds().length > unlockedBefore;
    if (!this.telemetry.wizardModeActive) {
      this.registerVaultRampProgress(ramp.entry.x, ramp.entry.y, ramp.name, triggeredRampSecret);
    }
  }
  openTrapDoor(id, duration = 32) {
    const td = this.trapDoors.find((d) => d.id === id);
    if (!td) return;
    td.open = true;
    td.openTimer = Math.max(td.openTimer, duration);
    td.flash = 1;
  }
  handleBallDrain(ballId) {
    if (this.screen === "title") {
      this.setupAttractBall();
      return;
    }
    const idx = this.balls.findIndex((b) => b.id === ballId);
    if (idx === -1) return;
    const isMultiballActive = this.balls.length > 1 || this.pendingBallLaunches.length > 0 || this.telemetry.multiballMode !== "none";
    if (isMultiballActive) {
      this.balls.splice(idx, 1);
      this.telemetry.ballSaverTimer = 0;
      this.telemetry.multiballBuildupTimer = 0;
      this.pendingBallLaunches = [];
      if (this.balls.length >= 1) {
        this.audio.playDrain("multiball");
        if (this.balls.length === 1) {
          this.telemetry.multiballMode = "none";
          this.multiballBonusMult = 0;
          this.telemetry.multiballMultiplier = 1;
          if (!this.telemetry.prismaticSourceActive && !this.telemetry.wizardModeActive) {
            this.activePhysicsModifier = "none";
            this.physicsModifierTimer = 0;
            this.activePlayer.vaultOpen = false;
            this.activePlayer.vaultRampHits = 0;
            this.trapDoors[0].open = false;
            this.trapDoors[0].openTimer = 0;
          }
          this.triggerCallout("MULTIBALL OVER", "HIT RAMPS \u2192 VAULT", "#ffd400");
        }
        this.refreshLockObjectiveText();
        return;
      }
    }
    if (!isMultiballActive && this.telemetry.ballSaverTimer > 0 && !this.telemetry.tilted) {
      const saved = this.createPlungerBall();
      saved.inPlunger = false;
      saved.hasBeenLaunched = true;
      saved.vy = -1280;
      saved.vx = -16;
      this.balls[idx] = saved;
      this.telemetry.ballSaverTimer = 0;
      this.ballSaveStartedForBall = true;
      this.telemetry.autoLaunchFlash = 1;
      this.audio.playAutoPlungerSolenoid();
      this.triggerCallout("BALL SAVED!", "AUTO-LAUNCH", "#00e5ff", "Ball saved! Shoot again!", "briefer", "ball_saved");
      return;
    }
    const drainingPlayer = this.activePlayer;
    let slingBonusPayout = 0;
    if (!this.telemetry.tilted && drainingPlayer.slingshotBonusBank > 0) {
      slingBonusPayout = drainingPlayer.slingshotBonusBank * Math.max(1, drainingPlayer.multiplier);
      drainingPlayer.score += slingBonusPayout;
      if (drainingPlayer.score > this.highScore) {
        this.highScore = drainingPlayer.score;
      }
      this.scoreFeed.unshift({
        id: this.nextScoreFeedId++,
        label: `SLINGSHOT BONUS (${drainingPlayer.multiplier}X)`,
        points: slingBonusPayout,
        color: "#ff2e93",
        age: 0
      });
      if (this.scoreFeed.length > 6) this.scoreFeed.pop();
    }
    drainingPlayer.slingshotHits = 0;
    drainingPlayer.slingshotTier = 0;
    drainingPlayer.slingshotBonusBank = 0;
    const completedBallNum = this.activePlayer.ball;
    const willFinishGame = this.playerCount === 2 ? this.activePlayerIndex === 1 && this.players[0].ball + 1 > this.players[0].maxBalls : this.activePlayer.ball + 1 > this.activePlayer.maxBalls;
    this.telemetry.tilted = false;
    this.telemetry.tiltWarnings = 0;
    this.telemetry.comboChain = 0;
    this.telemetry.comboTimer = 0;
    this.telemetry.multiballMode = "none";
    this.telemetry.multiballBuildupTimer = 0;
    this.multiballBonusMult = 0;
    this.telemetry.multiballMultiplier = 1;
    this.activePhysicsModifier = "none";
    this.physicsModifierTimer = 0;
    this.telemetry.prismaticSourceActive = false;
    this.telemetry.prismaticSourceTimer = 0;
    this.telemetry.wizardModeActive = false;
    this.telemetry.wizardModeTimer = 0;
    this.activeMission = null;
    this.pendingBallLaunches = [];
    this.balls = [];
    this.plungerPull = 0;
    this.plungerCharging = false;
    this.flippers[0].pressed = false;
    this.flippers[1].pressed = false;
    if (willFinishGame) {
      this.audio.playGameOver();
      this.gameOverDelayTimer = 2.6;
      this.triggerCallout(
        "FINAL BALL DRAINED",
        slingBonusPayout > 0 ? `SLING BONUS +${slingBonusPayout.toLocaleString()} \u2022 GAME OVER` : "GAME OVER",
        "#ff2e93"
      );
      return;
    }
    this.audio.playDrain("ball_end");
    this.pendingBallEndSlingPayout = slingBonusPayout;
    this.ballEndPauseTimer = 2.1;
    this.triggerCallout(
      `BALL ${completedBallNum} COMPLETE`,
      slingBonusPayout > 0 ? `SLING BONUS +${slingBonusPayout.toLocaleString()} \u2022 NEXT BALL LOADING\u2026` : "NEXT BALL LOADING\u2026",
      "#00e5ff"
    );
  }
  completeBallTransition() {
    const slingBonusPayout = this.pendingBallEndSlingPayout;
    this.pendingBallEndSlingPayout = 0;
    if (this.playerCount === 2) {
      const p0 = this.players[0];
      const p1 = this.players[1];
      if (this.activePlayerIndex === 0) {
        this.activePlayerIndex = 1;
      } else {
        p0.ball += 1;
        p1.ball += 1;
        this.activePlayerIndex = 0;
      }
      if (this.activePlayer.ball > this.activePlayer.maxBalls) {
        this.finishGame(false);
        return;
      }
    } else {
      this.activePlayer.ball += 1;
      if (this.activePlayer.ball > this.activePlayer.maxBalls) {
        this.finishGame(false);
        return;
      }
    }
    this.activePlayer.magnetCharges = this.upgrades.magnetSave;
    this.resetSideLanePosts();
    this.syncTableStateToActivePlayer();
    this.balls = [this.createPlungerBall()];
    this.plungerPull = 0;
    this.plungerOscDir = 1;
    this.plungerCharging = false;
    this.lastLaunchPrecision = false;
    this.plungerFlipperCode = "";
    this.telemetry.skillShotActive = true;
    this.skillShotTimer = SKILL_SHOT_WINDOW_SEC;
    this.ballSaveStartedForBall = false;
    this.telemetry.ballSaverTimer = 0;
    this.onProgressPersist();
    this.refreshLockObjectiveText();
    this.triggerCallout(
      `P${this.activePlayerIndex + 1} \u2022 BALL ${this.activePlayer.ball}/${this.activePlayer.maxBalls}`,
      slingBonusPayout > 0 ? `SLING BONUS +${slingBonusPayout.toLocaleString()} \u2022 AIM LIT LANE!` : "AIM LIT LANE \u2022 SPECTRUM SWEET SPOT!",
      "#ffd400"
    );
  }
  evaluateEasterEggs(trigger, x = 250, y = 320) {
    if (this.screen !== "playing") return;
    const p = this.activePlayer;
    const triggered = this.easterEggs.evaluate(
      trigger,
      {
        skillShotStreak: p.skillShotStreak,
        precisionSkillShots: p.precisionSkillShots,
        totalSkillShots: p.totalSkillShots,
        totalRampHits: p.totalRampHits,
        comboChain: this.telemetry.comboChain,
        flipperSequence: this.plungerFlipperCode,
        wireframeArtId: this.remix.wireframeArtId,
        activeModeId: this.activeModeId,
        ballsInPlay: this.balls.length,
        score: p.score
      },
      this.time
    );
    for (const def of triggered) {
      this.applyEasterEggReward(def, x, y);
    }
  }
  applyEasterEggReward(def, x, y) {
    const p = this.activePlayer;
    this.prismPulse = 1.65;
    this.triggerTopperShow("easter_egg", 4.2);
    this.spawnSparks(x, y, def.accentColor, 32);
    this.shockwaves.push({
      x,
      y,
      radius: 16,
      maxRadius: 165,
      color: def.accentColor,
      life: 0.55,
      maxLife: 0.55
    });
    if (def.id === "precision_launch") {
      if (!p.vaultOpen) {
        this.registerVaultRampProgress(x, y, "PRECISION VAULT BOOST");
      } else {
        this.openTrapDoor("mirror_hideaway", 45);
      }
      return;
    }
    if (def.id === "vault_surge") {
      this.audio.playLockChime(3);
      this.openVaultDoor(136, 472, false);
      this.setPhysicsModifier("turbo_flippers", 20, false);
      this.awardPoints(25e3, x, y, def.accentColor, "SECRET: VAULT SURGE!", true);
      this.triggerCallout(
        `\u2605 ${def.name} \u2605`,
        def.rewardSummary,
        def.accentColor,
        "Secret feature unlocked! Vault Surge engaged!",
        "hype",
        "vault_open"
      );
      return;
    }
    if (def.id === "prism_overclock") {
      this.audio.playPrismaticSource();
      p.portalCharge = 100;
      this.addPrismaticCharge(40);
      this.resetSideLanePosts();
      this.awardPoints(35e3, x, y, def.accentColor, "SECRET: PRISM OVERCLOCK!", true);
      if (this.balls.length < 2 && this.pendingBallLaunches.length === 0) {
        this.pendingBallLaunches.push({ delay: MULTIBALL_BUILDUP_SEC, fromPortal: true });
        this.telemetry.ballSaverTimer = 0;
        this.telemetry.multiballBuildupTimer = MULTIBALL_BUILDUP_SEC;
        if (this.telemetry.multiballMode === "none") {
          this.telemetry.multiballMode = "portal_2";
        }
      }
      this.triggerCallout(
        "\u2605 OVERCLOCK MULTIBALL! \u2605",
        "GET READY \u2022 EXTRA BALL IN 2s!",
        def.accentColor,
        "Multiball! Prism Overclock unlocked!",
        "hype",
        "multiball"
      );
      return;
    }
    if (def.id === "chrome_resonance") {
      this.audio.playCrystalChime();
      this.awardPoints(15e3, x, y, def.accentColor, "EASTER EGG!", true);
      this.uncoverNextClue(x, y);
      this.triggerCallout(
        `\u2726 ${def.name} \u2726`,
        def.rewardSummary,
        def.accentColor
      );
      return;
    }
    if (def.id === "ramp_secret_5") {
      this.audio.playCrystalChime();
      this.openTrapDoor("mirror_hideaway", 45);
      this.awardPoints(2e4, x, y, def.accentColor, "5-RAMP SECRET!", true);
      this.uncoverNextClue(x, y);
      this.triggerCallout(
        `\u2726 ${def.name} \u2726`,
        def.rewardSummary,
        def.accentColor,
        "Five ramps looped! You just unlocked a hidden prism secret!",
        "oracle",
        "ramp_easter_5"
      );
      return;
    }
    if (def.id === "ramp_secret_10") {
      this.audio.playPrismaticSource();
      this.openCreatureMouth(16, false);
      p.portalCharge = 100;
      this.resetSideLanePosts();
      this.setPhysicsModifier("super_elastic", 15, false);
      this.awardPoints(4e4, x, y, def.accentColor, "10-RAMP SECRET!", true);
      this.triggerCallout(
        `\u2726 ${def.name} \u2726`,
        def.rewardSummary,
        def.accentColor,
        "Ten ramp loops! Secret prism overdrive chamber unlocked!",
        "hype",
        "ramp_easter_10"
      );
      return;
    }
    if (def.id === "ramp_secret_15") {
      this.audio.playWizardModeFanfare();
      p.multiplier = Math.min(10, p.multiplier + 1);
      this.openVaultDoor(136, 472, false);
      this.awardPoints(75e3, x, y, def.accentColor, "15-RAMP MASTER SECRET!", true);
      this.triggerCallout(
        `\u2605 ${def.name} \u2605`,
        def.rewardSummary,
        def.accentColor,
        "Fifteen ramps! You uncovered the secret master ramp vault!",
        "hype",
        "ramp_easter_15"
      );
      return;
    }
    this.audio.playCrystalChime();
    this.awardPoints(15e3, x, y, def.accentColor, def.name, true);
    this.triggerCallout(`\u2726 ${def.name} \u2726`, def.rewardSummary, def.accentColor);
  }
  finishGame(audioAlreadyPlayed = false) {
    this.screen = "gameover";
    this.gameOverDelayTimer = 0;
    this.ballEndPauseTimer = 0;
    this.resetRunEconomy();
    if (!audioAlreadyPlayed) {
      this.audio.playGameOver();
    }
    this.onProgressPersist();
    const winner = this.playerCount === 2 ? this.players[0].score >= this.players[1].score ? "P1 WINS!" : "P2 WINS!" : `SCORE ${this.players[0].score.toLocaleString()}`;
    this.triggerCallout("GAME OVER", winner, "#ff2e93", "Great run on Prismatic! Step right up for another game.", "hype", "game_over");
  }
  resolveBallSegment(b, x1, y1, x2, y2, restitution, dt, onImpact) {
    const abx = x2 - x1;
    const aby = y2 - y1;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-4) return false;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * abx + (b.y - y1) * aby) / lenSq));
    const cx = x1 + t * abx;
    const cy = y1 + t * aby;
    const dx = b.x - cx;
    const dy = b.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < b.radius && dist > 1e-4) {
      const nx = dx / dist;
      const ny = dy / dist;
      b.x = cx + nx * b.radius;
      b.y = cy + ny * b.radius;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const impactSpeed = -vn;
        const effectiveRest = Math.abs(vn) < 48 ? restitution * 0.45 : restitution;
        b.vx -= (1 + effectiveRest) * vn * nx;
        b.vy -= (1 + effectiveRest) * vn * ny;
        const tx = -ny;
        const ty = nx;
        const vt = b.vx * tx + b.vy * ty;
        const wallDrag = Math.min(0.06, 2.2 * dt);
        b.vx -= vt * wallDrag * tx;
        b.vy -= vt * wallDrag * ty;
        if (onImpact) {
          onImpact(impactSpeed, cx, cy, nx, ny);
        }
      }
      return true;
    }
    return false;
  }
  resolveBallFlipper(b, fl, dt) {
    const tipX = fl.pivot.x + Math.cos(fl.angle) * fl.length;
    const tipY = fl.pivot.y + Math.sin(fl.angle) * fl.length;
    const abx = tipX - fl.pivot.x;
    const aby = tipY - fl.pivot.y;
    const lenSq = abx * abx + aby * aby;
    const t = Math.max(0, Math.min(1, ((b.x - fl.pivot.x) * abx + (b.y - fl.pivot.y) * aby) / lenSq));
    const cx = fl.pivot.x + t * abx;
    const cy = fl.pivot.y + t * aby;
    const flRadius = fl.baseRadius + (fl.tipRadius - fl.baseRadius) * t;
    const dx = b.x - cx;
    const dy = b.y - cy;
    const dist = Math.hypot(dx, dy);
    const minDist = b.radius + flRadius;
    if (dist < minDist) {
      const nx = dist > 1e-4 ? dx / dist : fl.side === "left" ? 0.35 : -0.35;
      const ny = dist > 1e-4 ? dy / dist : -0.94;
      b.x = cx + nx * (minDist + 0.05);
      b.y = cy + ny * (minDist + 0.05);
      const rx = cx - fl.pivot.x;
      const ry = cy - fl.pivot.y;
      const surfVx = -fl.angularVelocity * ry;
      const surfVy = fl.angularVelocity * rx;
      const relVx = b.vx - surfVx;
      const relVy = b.vy - surfVy;
      const vn = relVx * nx + relVy * ny;
      const activeFlip = Math.abs(fl.angularVelocity) > 2.2;
      if (vn < 0) {
        const powerMult = this.telemetry.flipperPowerMult;
        const restitution = activeFlip ? Math.min(0.94, 0.76 * (0.92 + powerMult * 0.1)) : 0.18;
        b.vx -= (1 + restitution) * vn * nx;
        b.vy -= (1 + restitution) * vn * ny;
        const tx = -ny;
        const ty = nx;
        const relVt = relVx * tx + relVy * ty;
        const gripRate = activeFlip ? 4.5 : fl.pressed ? 8.5 : 1.6;
        const grip = Math.min(0.14, gripRate * dt);
        b.vx -= relVt * grip * tx;
        b.vy -= relVt * grip * ty;
        if (Math.abs(fl.angularVelocity) > 4) {
          const lever = 0.58 + t * 0.78;
          b.vx += surfVx * 0.37 * lever * powerMult;
          b.vy += surfVy * 0.42 * lever * powerMult;
          const sparkColor = this.telemetry.flipperPowerMode === "PRISMATIC" ? `hsl(${this.time * 320 % 360}, 100%, 65%)` : this.telemetry.flipperPowerMode === "OVERDRIVE" ? "#ff2e93" : this.telemetry.flipperPowerMode === "COMBO" ? "#ffd400" : "#00e5ff";
          this.spawnSparks(cx, cy, sparkColor, this.telemetry.flipperPowerMode === "PRISMATIC" ? 10 : 6);
        }
      }
      if (!fl.pressed && Math.abs(fl.angularVelocity) < 1.2 && ny < -0.2) {
        const dirX = Math.cos(fl.angle);
        const dirY = Math.sin(fl.angle);
        const vDown = b.vx * dirX + b.vy * dirY;
        if (vDown < 110) {
          const assist = (t < 0.22 ? 680 : 420) * dt;
          b.vx += dirX * assist;
          b.vy += dirY * assist;
        }
      }
    }
  }
  getPolylineLength(pts) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return Math.max(1, total);
  }
  samplePolyline(pts, t) {
    const total = this.getPolylineLength(pts);
    const targetDist = Math.max(0, Math.min(1, t)) * total;
    let accum = 0;
    for (let i = 1; i < pts.length; i++) {
      const segLen = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (accum + segLen >= targetDist && segLen > 1e-3) {
        const localT = (targetDist - accum) / segLen;
        return {
          x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * localT,
          y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * localT
        };
      }
      accum += segLen;
    }
    return pts[pts.length - 1];
  }
  spawnSparks(x, y, color, count) {
    const maxParticles = 96;
    if (this.particles.length > maxParticles - count) {
      this.particles.splice(0, Math.min(this.particles.length, this.particles.length - (maxParticles - count)));
    }
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 95 + Math.random() * 240;
      const life = 0.18 + Math.random() * 0.22;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 1.8 + Math.random() * 1.8,
        color
      });
    }
  }
  /** Crisp, fast-fading full-spectrum prismatic particle burst that clears the ball quickly */
  spawnPrismaticBurst(x, y, count, baseHue = 0) {
    const maxParticles = 96;
    if (this.particles.length > maxParticles - count) {
      this.particles.splice(0, Math.min(this.particles.length, this.particles.length - (maxParticles - count)));
    }
    for (let i = 0; i < count; i++) {
      const a = i / Math.max(1, count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const spd = 140 + Math.random() * 220;
      const life = 0.16 + Math.random() * 0.18;
      const hue = (baseHue + i / Math.max(1, count) * 360) % 360;
      this.particles.push({
        x: x + Math.cos(a) * 6,
        y: y + Math.sin(a) * 6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 1.6 + Math.random() * 1.6,
        color: `hsl(${Math.round(hue)}, 100%, 64%)`
      });
    }
  }
};

// tables-src/prismatic/src/platform.ts
var SAVE_KEY = "prismatic_pinball_save_v1";
var LEADERBOARD_KEY = "prismatic_pinball_leaderboard_v1";
var MAX_LEADERBOARD_ENTRIES = 8;
var memoryFallback = /* @__PURE__ */ new Map();
var DEFAULT_LEADERBOARD = [
  { id: "seed_1", initials: "EVO", score: 5e4, timestamp: 1700000001e3 },
  { id: "seed_2", initials: "LUX", score: 25e3, timestamp: 1700000002e3 },
  { id: "seed_3", initials: "ARC", score: 1e4, timestamp: 1700000003e3 }
];
var DEFAULT_SAVE = {
  schemaVersion: 1,
  highScore: 5e4,
  lifetimeCredits: 0,
  unlockedArtTier: 0,
  upgrades: { ...DEFAULT_UPGRADES },
  remix: { ...DEFAULT_REMIX },
  leaderboard: DEFAULT_LEADERBOARD.map((e) => ({ ...e }))
};
function sanitizeInitials(raw) {
  const cleaned = typeof raw === "string" ? raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3) : "";
  return cleaned.padEnd(3, "A");
}
function sanitizeLeaderboard(raw) {
  if (!Array.isArray(raw)) {
    return DEFAULT_LEADERBOARD.map((e) => ({ ...e }));
  }
  const list = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const obj = item;
    const score = typeof obj.score === "number" && Number.isFinite(obj.score) ? Math.max(0, Math.floor(obj.score)) : null;
    if (score === null) continue;
    const id = typeof obj.id === "string" && obj.id.length > 0 ? obj.id : `lb_${i}_${score}`;
    const initials = sanitizeInitials(obj.initials);
    const timestamp = typeof obj.timestamp === "number" && Number.isFinite(obj.timestamp) ? obj.timestamp : Date.now() - i;
    list.push({ id, initials, score, timestamp });
  }
  if (list.length === 0) {
    return DEFAULT_LEADERBOARD.map((e) => ({ ...e }));
  }
  return list.sort((a, b) => b.score !== a.score ? b.score - a.score : b.timestamp - a.timestamp).slice(0, MAX_LEADERBOARD_ENTRIES);
}
function sanitizeSave(raw, fallbackLeaderboard) {
  if (!raw || typeof raw !== "object") {
    const lb = sanitizeLeaderboard(fallbackLeaderboard);
    return {
      schemaVersion: 1,
      highScore: Math.max(DEFAULT_SAVE.highScore, lb[0]?.score ?? 0),
      lifetimeCredits: DEFAULT_SAVE.lifetimeCredits,
      unlockedArtTier: 0,
      upgrades: { ...DEFAULT_UPGRADES },
      remix: { ...DEFAULT_REMIX },
      leaderboard: lb
    };
  }
  const obj = raw;
  const rawRemix = obj.remix && typeof obj.remix === "object" ? obj.remix : {};
  const validArt = (id, fallback) => typeof id === "string" && EVO_ART_CATALOG.some((a) => a.id === id) ? id : fallback;
  const validArtStyle = (id, fallback) => typeof id === "string" && ART_STYLE_FILTERS.some((s) => s.id === id) ? id : fallback;
  const validWireframeArt = (id, fallback) => typeof id === "string" && WIREFRAME_ART_CATALOG.some((w) => w.id === id) ? id : fallback;
  const validDecal = (id, fallback) => typeof id === "string" && BACKGLASS_DECAL_CATALOG.some((d) => d.id === id) ? id : fallback;
  const validFrontArt = (id, fallback) => typeof id === "string" && FRONT_CABINET_ART_CATALOG.some((f) => f.id === id) ? id : fallback;
  const validPreset = (id, fallback) => typeof id === "string" && VIDEO_MODE_PRESETS.some((p) => p.id === id) ? id : fallback;
  const leaderboard = sanitizeLeaderboard(obj.leaderboard ?? fallbackLeaderboard);
  const topLbScore = leaderboard[0]?.score ?? 0;
  const savedHigh = typeof obj.highScore === "number" && Number.isFinite(obj.highScore) ? Math.max(0, Math.floor(obj.highScore)) : 0;
  const unlockedArtTier = typeof obj.unlockedArtTier === "number" && Number.isFinite(obj.unlockedArtTier) ? Math.max(0, Math.min(3, Math.floor(obj.unlockedArtTier))) : 0;
  return {
    schemaVersion: 1,
    highScore: Math.max(savedHigh, topLbScore),
    lifetimeCredits: 0,
    unlockedArtTier,
    upgrades: { ...DEFAULT_UPGRADES },
    remix: {
      backglassId: validArt(rawRemix.backglassId, DEFAULT_REMIX.backglassId),
      cityId: validArt(rawRemix.cityId, DEFAULT_REMIX.cityId),
      artStyleId: validArtStyle(rawRemix.artStyleId, DEFAULT_REMIX.artStyleId),
      wireframeArtId: validWireframeArt(rawRemix.wireframeArtId, DEFAULT_REMIX.wireframeArtId),
      backglassDecalId: validDecal(rawRemix.backglassDecalId, DEFAULT_REMIX.backglassDecalId),
      frontCabinetArtId: validFrontArt(rawRemix.frontCabinetArtId, DEFAULT_REMIX.frontCabinetArtId),
      videoPresetId: validPreset(rawRemix.videoPresetId, DEFAULT_REMIX.videoPresetId),
      customPrompt: typeof rawRemix.customPrompt === "string" ? rawRemix.customPrompt.slice(0, 120) : "",
      wireframeGrid: typeof rawRemix.wireframeGrid === "boolean" ? rawRemix.wireframeGrid : true,
      voiceoversEnabled: typeof rawRemix.voiceoversEnabled === "boolean" ? rawRemix.voiceoversEnabled : true,
      bgmEnabled: typeof rawRemix.bgmEnabled === "boolean" ? rawRemix.bgmEnabled : true,
      sfxEnabled: typeof rawRemix.sfxEnabled === "boolean" ? rawRemix.sfxEnabled : true
    },
    leaderboard
  };
}
async function loadSavedData() {
  const storage = window.pillowfort?.storage;
  if (storage) {
    try {
      const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 800));
      const loaded = await Promise.race([storage.get(SAVE_KEY, null), timeout]);
      const loadedLb = await Promise.race([storage.get(LEADERBOARD_KEY, null), timeout]);
      return sanitizeSave(loaded, loadedLb);
    } catch {
      return sanitizeSave(null);
    }
  }
  try {
    const rawStr = window.localStorage.getItem(SAVE_KEY);
    const rawLbStr = window.localStorage.getItem(LEADERBOARD_KEY);
    const parsed = rawStr ? JSON.parse(rawStr) : null;
    const parsedLb = rawLbStr ? JSON.parse(rawLbStr) : void 0;
    return sanitizeSave(parsed, parsedLb);
  } catch {
    const mem = memoryFallback.get(SAVE_KEY);
    const memLb = memoryFallback.get(LEADERBOARD_KEY);
    return sanitizeSave(mem, memLb);
  }
}
function persistSavedData(data) {
  const storage = window.pillowfort?.storage;
  if (storage) {
    storage.set(SAVE_KEY, data).catch(() => {
    });
    storage.set(LEADERBOARD_KEY, data.leaderboard).catch(() => {
    });
    return;
  }
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(data.leaderboard));
  } catch {
    memoryFallback.set(SAVE_KEY, data);
    memoryFallback.set(LEADERBOARD_KEY, data.leaderboard);
  }
}
function registerAutoSave(getSnapshot) {
  const storage = window.pillowfort?.storage;
  if (storage?.onAutoSave) {
    return storage.onAutoSave(
      () => {
        const snap = getSnapshot();
        return {
          [SAVE_KEY]: snap,
          [LEADERBOARD_KEY]: snap.leaderboard
        };
      },
      { intervalMs: 12e3 }
    );
  }
  return () => {
  };
}

// tables-src/prismatic/src/renderer3d.ts
import * as THREE2 from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// tables-src/prismatic/src/sculpture3d.ts
import * as THREE from "three";
function buildLetterMesh(ch, frontMat, sideMat, height, depth) {
  const g = new THREE.Group();
  const t = height * 0.17;
  const w = height * 0.68;
  const hw = w * 0.5;
  const hh = height * 0.5;
  const addBar = (x1, y1, x2, y2, thick = t) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) return;
    const shape = new THREE.Shape();
    const hl = len * 0.5 + thick * 0.36;
    const ht = thick * 0.5;
    shape.moveTo(-hl, -ht);
    shape.lineTo(hl, -ht);
    shape.lineTo(hl, ht);
    shape.lineTo(-hl, ht);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.14,
      bevelSize: thick * 0.1,
      bevelSegments: 2
    });
    const mesh = new THREE.Mesh(geo, [frontMat, sideMat]);
    mesh.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, -depth * 0.5);
    mesh.rotation.z = Math.atan2(dy, dx);
    g.add(mesh);
  };
  switch (ch) {
    case "P":
      addBar(-hw, -hh, -hw, hh);
      addBar(-hw, hh, hw * 0.65, hh);
      addBar(hw * 0.65, hh, hw, hh * 0.55);
      addBar(hw, hh * 0.55, hw, hh * 0.12);
      addBar(hw, hh * 0.12, hw * 0.65, 0);
      addBar(hw * 0.65, 0, -hw, 0);
      break;
    case "R":
      addBar(-hw, -hh, -hw, hh);
      addBar(-hw, hh, hw * 0.65, hh);
      addBar(hw * 0.65, hh, hw, hh * 0.55);
      addBar(hw, hh * 0.55, hw, hh * 0.12);
      addBar(hw, hh * 0.12, hw * 0.65, 0);
      addBar(hw * 0.65, 0, -hw, 0);
      addBar(0, 0, hw, -hh);
      break;
    case "I":
      addBar(0, -hh, 0, hh);
      addBar(-hw * 0.58, hh, hw * 0.58, hh);
      addBar(-hw * 0.58, -hh, hw * 0.58, -hh);
      break;
    case "S":
      addBar(hw, hh, -hw * 0.65, hh);
      addBar(-hw * 0.65, hh, -hw, hh * 0.55);
      addBar(-hw, hh * 0.55, -hw * 0.65, 0);
      addBar(-hw * 0.65, 0, hw * 0.65, 0);
      addBar(hw * 0.65, 0, hw, -hh * 0.55);
      addBar(hw, -hh * 0.55, hw * 0.65, -hh);
      addBar(hw * 0.65, -hh, -hw, -hh);
      break;
    case "M":
      addBar(-hw, -hh, -hw, hh);
      addBar(-hw, hh, 0, -hh * 0.15);
      addBar(0, -hh * 0.15, hw, hh);
      addBar(hw, hh, hw, -hh);
      break;
    case "A":
      addBar(-hw, -hh, 0, hh);
      addBar(0, hh, hw, -hh);
      addBar(-hw * 0.56, -hh * 0.2, hw * 0.56, -hh * 0.2);
      break;
    case "T":
      addBar(-hw, hh, hw, hh);
      addBar(0, hh, 0, -hh);
      break;
    case "C":
      addBar(hw, hh, -hw * 0.55, hh);
      addBar(-hw * 0.55, hh, -hw, hh * 0.55);
      addBar(-hw, hh * 0.55, -hw, -hh * 0.55);
      addBar(-hw, -hh * 0.55, -hw * 0.55, -hh);
      addBar(-hw * 0.55, -hh, hw, -hh);
      break;
    default:
      break;
  }
  return g;
}
function buildPrismaticTopper(headZ, headTopY, chromeMat) {
  const group = new THREE.Group();
  group.position.set(0, headTopY + 0.12, headZ - 0.15);
  const darkObsidian = new THREE.MeshStandardMaterial({
    color: 725024,
    metalness: 0.78,
    roughness: 0.24
  });
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.24, 1.05), chromeMat);
  basePlate.position.set(0, 0.12, 0);
  group.add(basePlate);
  const crestShape = new THREE.Shape();
  crestShape.moveTo(-5.15, 0);
  crestShape.lineTo(-4.65, 1.55);
  crestShape.lineTo(0, 1.98);
  crestShape.lineTo(4.65, 1.55);
  crestShape.lineTo(5.15, 0);
  crestShape.closePath();
  const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2
  });
  const crestMesh = new THREE.Mesh(crestGeo, darkObsidian);
  crestMesh.position.set(0, 0.22, -0.32);
  group.add(crestMesh);
  const archPts = [
    new THREE.Vector3(-5.1, 0.25, -0.04),
    new THREE.Vector3(-4.62, 1.78, -0.04),
    new THREE.Vector3(0, 2.2, -0.04),
    new THREE.Vector3(4.62, 1.78, -0.04),
    new THREE.Vector3(5.1, 0.25, -0.04)
  ];
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archMesh = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 40, 0.09, 10, false), chromeMat);
  group.add(archMesh);
  const archTrimMat = new THREE.MeshStandardMaterial({
    color: 58879,
    emissive: 58879,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.4
  });
  const innerArchPts = archPts.map((p) => new THREE.Vector3(p.x * 0.96, p.y - 0.14, 0.04));
  const innerCurve = new THREE.CatmullRomCurve3(innerArchPts);
  const innerArch = new THREE.Mesh(new THREE.TubeGeometry(innerCurve, 36, 0.045, 8, false), archTrimMat);
  group.add(innerArch);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), chromeMat);
    fin.scale.set(0.55, 2.05, 0.45);
    fin.position.set(side * 5.28, 0.96, -0.06);
    fin.rotation.z = side * -0.22;
    group.add(fin);
    for (let r = 0; r < 3; r++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1 - r * 0.22, 0.055, 0.08), archTrimMat);
      bar.position.set(side * (5.65 + r * 0.14), 0.55 + r * 0.32, -0.02);
      bar.rotation.z = side * 0.18;
      group.add(bar);
    }
  }
  const visorCrown = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), chromeMat);
  visorCrown.scale.set(1.65, 0.65, 0.55);
  visorCrown.position.set(0, 2.28, 0.02);
  group.add(visorCrown);
  const visorBand = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.11, 0.28), archTrimMat);
  visorBand.position.set(0, 2.26, 0.18);
  group.add(visorBand);
  const word = "PRISMATIC";
  const letterH = 1.02;
  const letterDepth = 0.24;
  const spacing = 0.96;
  const startX = -((word.length - 1) * spacing) * 0.5;
  const letterMats = [];
  for (let i = 0; i < word.length; i++) {
    const hue = i / word.length * 0.82;
    const col = new THREE.Color().setHSL(hue, 0.95, 0.56);
    const frontMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.25
    });
    const letterGroup = buildLetterMesh(word[i], frontMat, chromeMat, letterH, letterDepth);
    letterGroup.position.set(startX + i * spacing, 0.98, 0.16);
    group.add(letterGroup);
    letterMats.push(frontMat);
  }
  const backglowLight = new THREE.PointLight(58879, 3.8, 12, 1.6);
  backglowLight.position.set(0, 1.2, 1.2);
  group.add(backglowLight);
  const eventLightLeft = new THREE.PointLight(16765952, 0, 16, 1.5);
  eventLightLeft.position.set(-4.2, 1.8, 1.35);
  group.add(eventLightLeft);
  const eventLightRight = new THREE.PointLight(16723603, 0, 16, 1.5);
  eventLightRight.position.set(4.2, 1.8, 1.35);
  group.add(eventLightRight);
  const beamCanvas = document.createElement("canvas");
  beamCanvas.width = 128;
  beamCanvas.height = 256;
  const bctx = beamCanvas.getContext("2d");
  const vGrad = bctx.createLinearGradient(0, 256, 0, 0);
  vGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  vGrad.addColorStop(0.28, "rgba(255, 255, 255, 0.55)");
  vGrad.addColorStop(0.75, "rgba(255, 255, 255, 0.14)");
  vGrad.addColorStop(1, "rgba(255, 255, 255, 0.0)");
  bctx.fillStyle = vGrad;
  bctx.fillRect(0, 0, 128, 256);
  bctx.globalCompositeOperation = "destination-in";
  const hGrad = bctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, "rgba(255, 255, 255, 0.0)");
  hGrad.addColorStop(0.32, "rgba(255, 255, 255, 0.78)");
  hGrad.addColorStop(0.5, "rgba(255, 255, 255, 1.0)");
  hGrad.addColorStop(0.68, "rgba(255, 255, 255, 0.78)");
  hGrad.addColorStop(1, "rgba(255, 255, 255, 0.0)");
  bctx.fillStyle = hGrad;
  bctx.fillRect(0, 0, 128, 256);
  const beamTex = new THREE.CanvasTexture(beamCanvas);
  beamTex.colorSpace = THREE.SRGBColorSpace;
  const eventBeamGroup = new THREE.Group();
  eventBeamGroup.position.set(0, 1.85, -0.35);
  eventBeamGroup.visible = false;
  const eventBeams = [];
  const beamAngles = [-1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05];
  const beamGeo = new THREE.PlaneGeometry(1.85, 7.6);
  beamGeo.translate(0, 3.8, 0);
  for (let i = 0; i < beamAngles.length; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: 16765952,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(beamGeo, mat);
    mesh.position.set(beamAngles[i] * 2.1, -0.35 + (1 - Math.abs(beamAngles[i])) * 0.45, -0.08);
    mesh.rotation.z = -beamAngles[i] * 0.72;
    eventBeamGroup.add(mesh);
    eventBeams.push({ mesh, mat, baseAngle: -beamAngles[i] * 0.72 });
  }
  const haloCanvas = document.createElement("canvas");
  haloCanvas.width = 256;
  haloCanvas.height = 256;
  const hctx = haloCanvas.getContext("2d");
  const rGrad = hctx.createRadialGradient(128, 128, 8, 128, 128, 124);
  rGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  rGrad.addColorStop(0.35, "rgba(255, 255, 255, 0.48)");
  rGrad.addColorStop(0.75, "rgba(255, 255, 255, 0.12)");
  rGrad.addColorStop(1, "rgba(255, 255, 255, 0.0)");
  hctx.fillStyle = rGrad;
  hctx.fillRect(0, 0, 256, 256);
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  const eventCrownHaloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    color: 16765952,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 4.4), eventCrownHaloMat);
  haloMesh.position.set(0, 0.1, -0.18);
  eventBeamGroup.add(haloMesh);
  group.add(eventBeamGroup);
  return {
    group,
    letterMats,
    archTrimMat,
    backglowLight,
    eventLightLeft,
    eventLightRight,
    eventBeamGroup,
    eventBeams,
    eventCrownHaloMat
  };
}
function buildBackglassTitleLetters(headZ, chromeMat) {
  const group = new THREE.Group();
  group.position.set(0, 6.92, headZ + 0.34);
  const word = "PRISMATIC";
  const letterH = 0.78;
  const letterDepth = 0.16;
  const spacing = 0.72;
  const startX = -((word.length - 1) * spacing) * 0.5;
  const letterMats = [];
  for (let i = 0; i < word.length; i++) {
    const hue = (0.92 + i / word.length * 0.76) % 1;
    const col = new THREE.Color().setHSL(hue, 0.96, 0.58);
    const frontMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.72,
      roughness: 0.16,
      metalness: 0.25
    });
    const letterGroup = buildLetterMesh(word[i], frontMat, chromeMat, letterH, letterDepth);
    letterGroup.position.set(startX + i * spacing, 0, 0);
    group.add(letterGroup);
    letterMats.push(frontMat);
  }
  return { group, letterMats };
}
function buildCenterpieceSculpture(worldX, worldZ, chromeMat) {
  const group = new THREE.Group();
  group.position.set(worldX, 0, worldZ);
  group.scale.setScalar(1.32);
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 1120040,
    metalness: 0.82,
    roughness: 0.22
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 0.12, 8), obsidianMat);
  base.position.set(0, 0.06, -0.06);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);
  const auraMat = new THREE.MeshStandardMaterial({
    color: 58879,
    emissive: 58879,
    emissiveIntensity: 0.72,
    roughness: 0.2
  });
  const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.032, 8, 24), auraMat);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.035;
  group.add(auraRing);
  const rearBody = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.96, 7), obsidianMat);
  rearBody.position.set(0, 0.56, -0.18);
  rearBody.castShadow = true;
  group.add(rearBody);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.74, 0.56), obsidianMat);
    cheek.position.set(side * 0.42, 0.44, 0.08);
    cheek.rotation.y = side * -0.18;
    cheek.castShadow = true;
    group.add(cheek);
    const cheekFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.22), chromeMat);
    cheekFin.position.set(side * 0.5, 0.48, 0.14);
    cheekFin.rotation.y = side * -0.28;
    cheekFin.rotation.z = side * -0.14;
    cheekFin.castShadow = true;
    group.add(cheekFin);
  }
  const mawMat = new THREE.MeshStandardMaterial({
    color: 529446,
    emissive: 58879,
    emissiveIntensity: 0.25,
    roughness: 0.25,
    metalness: 0.3
  });
  const mawBack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.54, 12, 1, false, -Math.PI * 0.6, Math.PI * 1.2), mawMat);
  mawBack.position.set(0, 0.34, 0.02);
  group.add(mawBack);
  const mawCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mawMat);
  mawCore.scale.set(1.25, 0.9, 0.7);
  mawCore.position.set(0, 0.34, 0.08);
  group.add(mawCore);
  const mawLight = new THREE.PointLight(58879, 0, 4.8, 1.8);
  mawLight.position.set(0, 0.38, 0.42);
  group.add(mawLight);
  const upperHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), obsidianMat);
  upperHead.scale.set(1.18, 0.82, 1.08);
  upperHead.position.set(0, 0.92, 0.1);
  upperHead.castShadow = true;
  group.add(upperHead);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.36), chromeMat);
  brow.position.set(0, 1.06, 0.36);
  brow.rotation.x = 0.22;
  brow.castShadow = true;
  group.add(brow);
  const upperLip = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 0.32), chromeMat);
  upperLip.position.set(0, 0.62, 0.36);
  group.add(upperLip);
  const fangMats = [];
  const makeFangMat = () => {
    const fm = new THREE.MeshStandardMaterial({
      color: 15398655,
      emissive: 58879,
      emissiveIntensity: 0.45,
      roughness: 0.14,
      metalness: 0.45
    });
    fangMats.push(fm);
    return fm;
  };
  const upperFangXs = [-0.26, -0.1, 0.1, 0.26];
  for (let i = 0; i < upperFangXs.length; i++) {
    const isOuter = i === 0 || i === 3;
    const fang = new THREE.Mesh(
      new THREE.ConeGeometry(isOuter ? 0.055 : 0.042, isOuter ? 0.2 : 0.14, 4),
      makeFangMat()
    );
    fang.rotation.x = Math.PI;
    fang.position.set(upperFangXs[i], 0.54 - (isOuter ? 0.03 : 0), 0.44);
    group.add(fang);
  }
  const eyeMats = [];
  for (const side of [-1, 1]) {
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 16777215,
      emissive: 58879,
      emissiveIntensity: 1.15,
      roughness: 0.12
    });
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.105, 0), eyeMat);
    eye.scale.set(1.35, 0.68, 0.65);
    eye.position.set(side * 0.22, 0.92, 0.48);
    eye.rotation.z = side * -0.22;
    group.add(eye);
    eyeMats.push(eyeMat);
  }
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.12, 0.32);
  const jawChin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.16), obsidianMat);
  jawChin.position.set(0, 0.2, 0.06);
  jawChin.castShadow = true;
  jawPivot.add(jawChin);
  const chinTrim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.09, 0.2), chromeMat);
  chinTrim.position.set(0, 0.36, 0.08);
  jawPivot.add(chinTrim);
  for (const side of [-1, 1]) {
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10), chromeMat);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(side * 0.4, 0.02, 0);
    jawPivot.add(hinge);
  }
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 58879,
    emissive: 58879,
    emissiveIntensity: 0.6,
    roughness: 0.18,
    metalness: 0.35
  });
  const tonguePlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.3, 0.05), tongueMat);
  tonguePlate.position.set(0, 0.18, -0.02);
  jawPivot.add(tonguePlate);
  const lowerFangXs = [-0.22, -0.08, 0.08, 0.22];
  for (let i = 0; i < lowerFangXs.length; i++) {
    const isOuter = i === 0 || i === 3;
    const fang = new THREE.Mesh(
      new THREE.ConeGeometry(isOuter ? 0.048 : 0.036, isOuter ? 0.15 : 0.11, 4),
      makeFangMat()
    );
    fang.position.set(lowerFangXs[i], 0.44, 0.08);
    jawPivot.add(fang);
  }
  group.add(jawPivot);
  for (const side of [-1, 1]) {
    const hornPts = [
      new THREE.Vector3(side * 0.24, 1.14, 0.04),
      new THREE.Vector3(side * 0.56, 1.56, -0.08),
      new THREE.Vector3(side * 0.72, 1.98, 0.02)
    ];
    const hornCurve = new THREE.CatmullRomCurve3(hornPts);
    const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 14, 0.055, 7, false), chromeMat);
    horn.castShadow = true;
    group.add(horn);
  }
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 1.52, -0.08);
  const crystalMats = [];
  const shardHues = [0.53, 0.88, 0.12, 0.34, 0.76, 0.05];
  for (let i = 0; i < 6; i++) {
    const angle = i / 6 * Math.PI * 2;
    const hue = shardHues[i % shardHues.length];
    const col = new THREE.Color().setHSL(hue, 0.92, 0.56);
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.78, 6), chromeMat);
    branch.position.set(Math.cos(angle) * 0.38, 0.18, Math.sin(angle) * 0.38);
    branch.rotation.z = -Math.cos(angle) * 0.85;
    branch.rotation.x = Math.sin(angle) * 0.85;
    canopyGroup.add(branch);
    const cMat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.62,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.9
    });
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), cMat);
    shard.scale.set(0.65, 1.48, 0.65);
    shard.position.set(Math.cos(angle) * 0.72, 0.42 + i % 2 * 0.14, Math.sin(angle) * 0.72);
    shard.rotation.y = angle;
    shard.rotation.z = -Math.cos(angle) * 0.45;
    shard.castShadow = true;
    canopyGroup.add(shard);
    crystalMats.push(cMat);
  }
  group.add(canopyGroup);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 16777215,
    emissive: 16765952,
    emissiveIntensity: 0.95,
    roughness: 0.1,
    metalness: 0.25
  });
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), coreMat);
  coreMesh.position.set(0, 2.24, -0.05);
  group.add(coreMesh);
  const light = new THREE.PointLight(58879, 4.5, 9, 1.7);
  light.position.set(0, 1.9, 0.7);
  group.add(light);
  return {
    group,
    coreMesh,
    coreMat,
    eyeMats,
    crystalMats,
    canopyGroup,
    auraRing,
    auraMat,
    light,
    jawPivot,
    mawMat,
    mawLight,
    fangMats,
    tongueMat
  };
}

// tables-src/prismatic/src/renderer3d.ts
var S = 0.02;
var BOARD_W = TABLE_W * S;
var BOARD_H = TABLE_H * S;
var RAMP_PEAK_HEIGHTS = [1.55, 2.05, 2.45];
function wx(px) {
  return (px - TABLE_W * 0.5) * S;
}
function wz(py) {
  return (py - TABLE_H * 0.5) * S;
}
function rampElevation(t, peakHeight) {
  const clamped = Math.max(0, Math.min(1, t));
  return 0.09 + Math.sin(Math.pow(clamped, 0.72) * Math.PI) * peakHeight;
}
function makeTextTexture(text, opts = {}) {
  const size = opts.size ?? 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, size, size);
  if (opts.circular) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
    ctx.fillStyle = opts.bg ?? "#101426";
    ctx.fill();
    if (opts.border) {
      ctx.lineWidth = size * 0.05;
      ctx.strokeStyle = opts.border;
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = opts.bg ?? "#101426";
    ctx.fillRect(0, 0, size, size);
    if (opts.border) {
      ctx.lineWidth = size * 0.06;
      ctx.strokeStyle = opts.border;
      ctx.strokeRect(size * 0.04, size * 0.04, size * 0.92, size * 0.92);
    }
  }
  ctx.fillStyle = opts.fg ?? "#ffffff";
  ctx.font = `bold ${opts.fontSize ?? Math.round(size * 0.42)}px Audiowide, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, size / 2, opts.subtext ? size * 0.44 : size * 0.52);
  if (opts.subtext) {
    ctx.font = `bold ${Math.round(size * 0.14)}px ChakraPetch, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.fillText(opts.subtext, size / 2, size * 0.72);
  }
  const tex = new THREE2.CanvasTexture(c);
  tex.colorSpace = THREE2.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
function makePrismaticBumperArtTexture(label, accentHex, diagramKind) {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const cx = size / 2;
  const cy = size / 2;
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.48);
  bg.addColorStop(0, "#1e2c52");
  bg.addColorStop(0.55, "#0b1228");
  bg.addColorStop(1, "#050814");
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.47, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.41, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2;
    const r0 = i % 6 === 0 ? size * 0.35 : size * 0.38;
    const r1 = size * 0.425;
    ctx.strokeStyle = i % 6 === 0 ? accentHex : "rgba(255,255,255,0.34)";
    ctx.lineWidth = i % 6 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  const spec = ["#ff1744", "#ffd400", "#39ff14", "#00e5ff", "#d500f9"];
  if (diagramKind === "prism") {
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(30, cy + 28);
    ctx.lineTo(cx - 26, cy + 2);
    ctx.stroke();
    spec.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + 22, cy - 8 + i * 5);
      ctx.lineTo(size - 24, cy - 42 + i * 22);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(cx, cy - 58);
    ctx.lineTo(cx + 50, cy + 36);
    ctx.lineTo(cx - 50, cy + 36);
    ctx.closePath();
    ctx.fillStyle = "rgba(0, 229, 255, 0.22)";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (diagramKind === "wave") {
    spec.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 24 + i * 16, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 36; x <= size - 36; x += 4) {
      const y = cy + Math.sin((x - 36) / (size - 72) * Math.PI * 4) * 26;
      if (x === 36) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else {
    spec.forEach((col, i) => {
      const a = i / spec.length * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(cx, cy - 56);
    ctx.lineTo(cx + 52, cy);
    ctx.lineTo(cx, cy + 56);
    ctx.lineTo(cx - 52, cy);
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 46, 147, 0.24)";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  const ringGrad = ctx.createLinearGradient(0, 0, size, size);
  ringGrad.addColorStop(0, "#ff1744");
  ringGrad.addColorStop(0.25, "#ffd400");
  ringGrad.addColorStop(0.5, "#39ff14");
  ringGrad.addColorStop(0.75, "#00e5ff");
  ringGrad.addColorStop(1, "#d500f9");
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.455, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = "bold 36px Audiowide, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(4, 6, 16, 0.85)";
  ctx.strokeText(label, cx, cy + 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(label, cx, cy + 1);
  const tex = new THREE2.CanvasTexture(c);
  tex.colorSpace = THREE2.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
function makePrismaticSlingshotArtTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, "#140b2e");
  bg.addColorStop(0.5, "#1d1042");
  bg.addColorStop(1, "#091832");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  const cols = ["#ff1744", "#ff7b00", "#ffd400", "#39ff14", "#00e5ff", "#7c4dff", "#ff2e93"];
  cols.forEach((col, i) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 12;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(-40 + i * 44, size + 20);
    ctx.lineTo(140 + i * 44, -20);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.5;
  for (let g = 32; g < size; g += 32) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, size);
    ctx.moveTo(0, g);
    ctx.lineTo(size, g);
    ctx.stroke();
  }
  const tex = new THREE2.CanvasTexture(c);
  tex.colorSpace = THREE2.SRGBColorSpace;
  tex.wrapS = THREE2.RepeatWrapping;
  tex.wrapT = THREE2.RepeatWrapping;
  tex.repeat.set(0.65, 0.65);
  tex.needsUpdate = true;
  return tex;
}
var PrismaticTableRenderer3D = class {
  constructor(canvas, hudCanvas, engine) {
    /** the WebXR kit, when the table runs in a headset (see tables-src/xrkit) */
    this.xr = null;
    /** the cabinet legs (VR stances stretch them to the room floor) */
    this.cabinetLegs = [];
    this.viewW = 800;
    this.viewH = 700;
    this.cameraMode = "arcade";
    // Loaded Artwork Textures
    this.artTextures = /* @__PURE__ */ new Map();
    this.playfieldTextures = /* @__PURE__ */ new Map();
    this.artBladeTextures = /* @__PURE__ */ new Map();
    this.loadedArtImages = /* @__PURE__ */ new Map();
    this.currentBackglassId = "";
    this.currentCityId = "";
    this.currentArtStyleId = "";
    // Dynamic materials & scene refs
    this.tableGroup = new THREE2.Group();
    this.apronStripMats = [];
    this.floatingMetaPrisms = [];
    this.clearTableArtMeshes = [];
    this.clearTableShellMeshes = [];
    this.lastOverlayGrid = true;
    this.lastOverlayCity = "";
    this.lastOverlayMult = -1;
    this.lastOverlayMag = -1;
    this.lastOverlaySaver = false;
    this.lastOverlayLocks = -1;
    this.lastOverlayVaultRamps = -1;
    this.lastOverlayVaultOpen = false;
    this.lastOverlayMulti = "";
    this.lastOverlayPrismatic = false;
    this.lastOverlayWizard = false;
    this.lastOverlayPrismWin = false;
    this.lastOverlaySkillShot = false;
    this.lastOverlaySkillLane = -1;
    this.lastOverlayMode = "";
    this.lastOverlayMouthOpen = false;
    this.lastOverlayEbLit = false;
    this.lastOverlayMbMult = -1;
    this.lastOverlayPhysMod = "";
    this.lastOverlayExtraKey = "";
    // Dynamic 3D entities (4-ball multiball pool!)
    this.ballRigs = [];
    this.ballTrailMeshes = [];
    this.sideLanePostVisuals = [];
    this.flipperGroups = [];
    this.flipperBodyMats = [];
    this.flipperStripeMats = [];
    this.lockGemMats = [];
    this.lockRingMats = [];
    this.bumperVisuals = [];
    this.popTargetVisuals = [];
    this.targetVisuals = [];
    this.rolloverVisuals = [];
    this.skillShotBeacons = [];
    this.evoBackglassBulbs = [];
    this.backglassLockPipMats = [];
    this.lastBgIndicatorKey = "";
    this.backglassLedCount = 0;
    this.topperLedCount = 0;
    this.railLedCount = 0;
    this.dynamicLightingLevel = 0;
    this.bouncerPostVisuals = [];
    this.trapDoorVisuals = [];
    this.portalVisuals = [];
    this.magneticHoldVisual = null;
    this.rampVisuals = [];
    this.slingshotVisuals = [];
    this.plungerGaugeMats = [];
    this.cornerCrystalMats = [];
    this.prismEdgeMats = [];
    this.prismSpectrumRays = [];
    this.prismCausticRays = [];
    // Pools for 3D shockwaves, sparks & cosmic meteor debris
    this.shockwavePool = [];
    this.sparkPool = [];
    this.auroraTexture = null;
    this.lastAuroraActive = false;
    this.meteorPool = [];
    this.contextLost = false;
    this.projVec = new THREE2.Vector3();
    this.tmpColor = new THREE2.Color();
    this.arrivalIntroStartTime = -1;
    this.hudCanvas = hudCanvas;
    const hctx = hudCanvas.getContext("2d");
    if (!hctx) throw new Error("2D HUD overlay context unavailable");
    this.hudCtx = hctx;
    this.renderer = new THREE2.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE2.SRGBColorSpace;
    this.renderer.toneMapping = THREE2.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE2.PCFShadowMap;
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.contextLost = false;
    });
    this.scene = new THREE2.Scene();
    this.scene.background = new THREE2.Color(329486);
    this.scene.fog = new THREE2.FogExp2(395542, 85e-4);
    const pmrem = new THREE2.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.78;
    pmrem.dispose();
    this.camera = new THREE2.PerspectiveCamera(46, 1, 0.1, 140);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE2.Vector2(800, 700), 0.08, 0.2, 1.45);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.overlayCanvas = document.createElement("canvas");
    this.overlayCanvas.width = 540;
    this.overlayCanvas.height = 900;
    this.overlayCtx = this.overlayCanvas.getContext("2d");
    this.overlayTex = new THREE2.CanvasTexture(this.overlayCanvas);
    this.overlayTex.colorSpace = THREE2.SRGBColorSpace;
    this.overlayTex.anisotropy = 4;
    this.scene.add(this.tableGroup);
    this.buildLights();
    this.buildArcadeEnvironment();
    this.buildCabinetAndBackglass();
    this.buildWallsAndGuides(engine);
    this.buildBouncerPosts(engine);
    this.buildPlunger();
    this.buildCentralPrism();
    this.buildLockIndicators();
    this.buildRollovers(engine);
    this.buildSpinner(engine);
    this.buildBumpers(engine);
    this.buildPopTargets(engine);
    this.sculptureRig = buildCenterpieceSculpture(
      wx(engine.centerpiece.x),
      wz(engine.centerpiece.y),
      this.cabinetChromeMat
    );
    this.tableGroup.add(this.sculptureRig.group);
    this.buildSlingshots(engine);
    this.buildSideLanePosts(engine);
    this.buildTargets(engine);
    this.buildTrapDoors(engine);
    this.buildPortals(engine);
    this.buildMagneticHold(engine);
    this.buildRamps(engine);
    this.buildFlippers(engine);
    this.buildBallAndEffects();
    this.loadEvoTextures();
    this.syncArtworkTextures(engine);
  }
  loadEvoTextures() {
    for (const art of EVO_ART_CATALOG) {
      this.registerArtTexture(art);
    }
  }
  forEachLoadedArtImage(cb) {
    for (const [id, img] of this.loadedArtImages.entries()) {
      cb(id, img);
    }
  }
  registerArtTexture(art) {
    const loader = new THREE2.TextureLoader();
    const pfTex = new THREE2.Texture();
    pfTex.colorSpace = THREE2.SRGBColorSpace;
    pfTex.anisotropy = 8;
    pfTex.wrapS = THREE2.ClampToEdgeWrapping;
    pfTex.wrapT = THREE2.ClampToEdgeWrapping;
    const defaultRepX = 0.6 / (16 / 9);
    pfTex.repeat.set(defaultRepX, 1);
    pfTex.offset.set((1 - defaultRepX) * 0.5, 0);
    this.playfieldTextures.set(art.id, pfTex);
    const bladeTex = new THREE2.Texture();
    bladeTex.colorSpace = THREE2.SRGBColorSpace;
    bladeTex.anisotropy = 8;
    bladeTex.wrapS = THREE2.MirroredRepeatWrapping;
    bladeTex.wrapT = THREE2.ClampToEdgeWrapping;
    bladeTex.repeat.set(3, 0.52);
    bladeTex.offset.set(0, 0.24);
    this.artBladeTextures.set(art.id, bladeTex);
    const tex = loader.load(art.src, (loaded) => {
      loaded.colorSpace = THREE2.SRGBColorSpace;
      loaded.anisotropy = 8;
      loaded.needsUpdate = true;
      const img = loaded.image;
      if (img && img.width > 0 && img.height > 0) {
        this.loadedArtImages.set(art.id, img);
        this.onArtImageLoaded?.(art.id, img);
        pfTex.image = img;
        const imgAspect = img.width / img.height;
        const boardAspect = BOARD_W / BOARD_H;
        if (imgAspect > boardAspect) {
          const repX = boardAspect / imgAspect;
          pfTex.repeat.set(repX, 1);
          pfTex.offset.set((1 - repX) * 0.5, 0);
        } else {
          const repY = imgAspect / boardAspect;
          pfTex.repeat.set(1, repY);
          pfTex.offset.set(0, (1 - repY) * 0.5);
        }
        pfTex.needsUpdate = true;
        bladeTex.image = img;
        const wallAspect = BOARD_H / (1.65 - 0.18);
        const tilesX = imgAspect < 1.25 ? 6 : 4;
        const tileAspect = wallAspect / tilesX;
        const bladeRepY = Math.min(1, imgAspect / tileAspect);
        bladeTex.repeat.set(tilesX, bladeRepY);
        bladeTex.offset.set(0, (1 - bladeRepY) * 0.5);
        bladeTex.needsUpdate = true;
      }
      this.applyArtIdToMaterialsIfActive(art.id);
    });
    tex.colorSpace = THREE2.SRGBColorSpace;
    tex.anisotropy = 8;
    this.artTextures.set(art.id, tex);
  }
  applyArtIdToMaterialsIfActive(artId) {
    if (artId === this.currentBackglassId) {
      const bgTex = this.artTextures.get(artId);
      if (bgTex) {
        this.backglassMat.map = bgTex;
        this.backglassMat.emissiveMap = bgTex;
        this.backglassMat.needsUpdate = true;
      }
    }
    if (artId === this.currentCityId) {
      const pfTex = this.playfieldTextures.get(artId);
      const bladeTex = this.artBladeTextures.get(artId);
      const rawCityTex = this.artTextures.get(artId);
      if (pfTex && pfTex.image) {
        this.playfieldFloorMat.map = pfTex;
        this.playfieldFloorMat.emissiveMap = pfTex;
        this.playfieldFloorMat.needsUpdate = true;
      } else if (rawCityTex) {
        this.playfieldFloorMat.map = rawCityTex;
        this.playfieldFloorMat.emissiveMap = rawCityTex;
        this.playfieldFloorMat.needsUpdate = true;
      }
      const activeBladeTex = bladeTex && bladeTex.image ? bladeTex : rawCityTex;
      if (activeBladeTex) {
        this.artBladeLeftMat.map = activeBladeTex;
        this.artBladeLeftMat.emissiveMap = activeBladeTex;
        this.artBladeLeftMat.needsUpdate = true;
        this.artBladeRightMat.map = activeBladeTex;
        this.artBladeRightMat.emissiveMap = activeBladeTex;
        this.artBladeRightMat.needsUpdate = true;
      }
      if (rawCityTex) {
        this.backdropMat.map = rawCityTex;
        this.backdropMat.needsUpdate = true;
      }
    }
  }
  buildLights() {
    const hemi = new THREE2.HemisphereLight(14872319, 1450552, 0.92);
    this.scene.add(hemi);
    const dir = new THREE2.DirectionalLight(16777215, 1.42);
    dir.position.set(4.5, 24, 11);
    dir.castShadow = true;
    dir.shadow.mapSize.set(2048, 2048);
    dir.shadow.camera.near = 6;
    dir.shadow.camera.far = 48;
    dir.shadow.camera.left = -12;
    dir.shadow.camera.right = 12;
    dir.shadow.camera.top = 14;
    dir.shadow.camera.bottom = -14;
    dir.shadow.bias = -6e-4;
    this.scene.add(dir);
    this.accentOverheadLight = new THREE2.PointLight(58879, 8.5, 32, 1.6);
    this.accentOverheadLight.position.set(0, 9.5, -2.5);
    this.scene.add(this.accentOverheadLight);
    this.frontRimLight = new THREE2.PointLight(16723603, 5.5, 26, 1.6);
    this.frontRimLight.position.set(-4.5, 5.5, 11.5);
    this.scene.add(this.frontRimLight);
    this.leftCabinetLight = new THREE2.PointLight(58879, 6.2, 20, 1.6);
    this.leftCabinetLight.position.set(-8.2, 3.2, 1.5);
    this.scene.add(this.leftCabinetLight);
    this.rightCabinetLight = new THREE2.PointLight(16723603, 6.2, 20, 1.6);
    this.rightCabinetLight.position.set(8.2, 3.2, 1.5);
    this.scene.add(this.rightCabinetLight);
    this.underglowLeft = new THREE2.PointLight(58879, 10.5, 22, 1.6);
    this.underglowLeft.position.set(-4.8, -1.8, 3.5);
    this.scene.add(this.underglowLeft);
    this.underglowRight = new THREE2.PointLight(16765952, 10.5, 22, 1.6);
    this.underglowRight.position.set(4.8, -1.8, -1.5);
    this.scene.add(this.underglowRight);
    this.ballLight = new THREE2.PointLight(10219263, 3.2, 5.6, 1.8);
    this.ballLight.position.set(0, 1, 0);
    this.tableGroup.add(this.ballLight);
  }
  buildArcadeEnvironment() {
    const cylGeo = new THREE2.CylinderGeometry(28, 28, 24, 36, 1, true, Math.PI * 0.68, Math.PI * 0.64);
    this.backdropMat = new THREE2.MeshBasicMaterial({
      color: 8820408,
      side: THREE2.BackSide,
      fog: false,
      transparent: true,
      opacity: 1
    });
    const backdrop = new THREE2.Mesh(cylGeo, this.backdropMat);
    backdrop.position.set(0, 5.5, -4);
    this.backdropMesh = backdrop;
    this.scene.add(backdrop);
    const loader = new THREE2.TextureLoader();
    const auroraTex = loader.load("assets/art/aurora_sky.jpg");
    auroraTex.colorSpace = THREE2.SRGBColorSpace;
    auroraTex.anisotropy = 8;
    this.auroraTexture = auroraTex;
    const labColor = loader.load("assets/art/labradorite_floor.png");
    labColor.colorSpace = THREE2.SRGBColorSpace;
    labColor.wrapS = THREE2.RepeatWrapping;
    labColor.wrapT = THREE2.RepeatWrapping;
    labColor.repeat.set(4.5, 4.5);
    labColor.anisotropy = 8;
    const labNormal = loader.load("assets/art/labradorite_floor_normal.png");
    labNormal.wrapS = THREE2.RepeatWrapping;
    labNormal.wrapT = THREE2.RepeatWrapping;
    labNormal.repeat.set(4.5, 4.5);
    const labRough = loader.load("assets/art/labradorite_floor_roughness.png");
    labRough.wrapS = THREE2.RepeatWrapping;
    labRough.wrapT = THREE2.RepeatWrapping;
    labRough.repeat.set(4.5, 4.5);
    this.labradoriteMat = new THREE2.MeshPhysicalMaterial({
      map: labColor,
      normalMap: labNormal,
      normalScale: new THREE2.Vector2(0.65, 0.65),
      roughnessMap: labRough,
      color: 9480386,
      emissive: new THREE2.Color(398368),
      emissiveIntensity: 0.14,
      roughness: 0.28,
      metalness: 0.26,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      iridescence: 0.88,
      iridescenceIOR: 1.54,
      iridescenceThicknessRange: [180, 520]
    });
    const labFloor = new THREE2.Mesh(new THREE2.PlaneGeometry(88, 88), this.labradoriteMat);
    labFloor.rotation.x = -Math.PI / 2;
    labFloor.position.set(0, -3.65, 2);
    labFloor.receiveShadow = true;
    this.scene.add(labFloor);
    this.buildWireframeMetaElements();
  }
  buildWireframeMetaElements() {
    const floorY = -3.61;
    this.wireframeMetaGridMat = new THREE2.LineBasicMaterial({
      color: 58879,
      transparent: true,
      opacity: 0.28,
      blending: THREE2.AdditiveBlending,
      depthWrite: false
    });
    const gridPts = [];
    const pushSeg = (ax, ay, az, bx, by, bz) => {
      gridPts.push(ax, ay, az, bx, by, bz);
    };
    for (let x = -22; x <= 22; x += 2.2) {
      if (Math.abs(x) < 6.2) {
        pushSeg(x, floorY, -18, x, floorY, -10.2);
        pushSeg(x, floorY, 10.2, x, floorY, 16);
      } else {
        pushSeg(x, floorY, -18, x, floorY, 16);
      }
    }
    for (let z = -18; z <= 16; z += 2.2) {
      if (z > -10 && z < 10) {
        pushSeg(-22, floorY, z, -6.3, floorY, z);
        pushSeg(6.3, floorY, z, 22, floorY, z);
      } else {
        pushSeg(-22, floorY, z, 22, floorY, z);
      }
    }
    const rayAngles = [-2.6, -2.2, -1.8, -1.35, -0.95, -0.55, 0.55, 0.95, 1.35, 1.8, 2.2, 2.6];
    for (const a of rayAngles) {
      const ix = Math.sin(a) * 7.8;
      const iz = Math.cos(a) * 10.8;
      const ox = Math.sin(a) * 23;
      const oz = Math.cos(a) * 22;
      pushSeg(ix, floorY + 0.02, iz, ox, floorY + 0.02, oz);
    }
    const gridGeo = new THREE2.BufferGeometry();
    gridGeo.setAttribute("position", new THREE2.Float32BufferAttribute(gridPts, 3));
    this.wireframeGridLines = new THREE2.LineSegments(gridGeo, this.wireframeMetaGridMat);
    this.scene.add(this.wireframeGridLines);
    this.wireframeMetaArchMat = new THREE2.LineBasicMaterial({
      color: 16723603,
      transparent: true,
      opacity: 0.42,
      blending: THREE2.AdditiveBlending,
      depthWrite: false
    });
    this.wireframeMetaAccentMat = new THREE2.LineBasicMaterial({
      color: 16765952,
      transparent: true,
      opacity: 0.36,
      blending: THREE2.AdditiveBlending,
      depthWrite: false
    });
    const archPts = [];
    const accentPts = [];
    const addSeg = (arr, ax, ay, az, bx, by, bz) => {
      arr.push(ax, ay, az, bx, by, bz);
    };
    const frameRects = [
      { hw: 6.45, hz: 9.85, y: floorY + 0.03, arr: accentPts },
      { hw: 8.1, hz: 11.4, y: floorY + 0.03, arr: archPts },
      { hw: 10.4, hz: 13.4, y: floorY + 0.03, arr: accentPts }
    ];
    for (const fr of frameRects) {
      addSeg(fr.arr, -fr.hw, fr.y, -fr.hz, fr.hw, fr.y, -fr.hz);
      addSeg(fr.arr, fr.hw, fr.y, -fr.hz, fr.hw, fr.y, fr.hz);
      addSeg(fr.arr, fr.hw, fr.y, fr.hz, -fr.hw, fr.y, fr.hz);
      addSeg(fr.arr, -fr.hw, fr.y, fr.hz, -fr.hw, fr.y, -fr.hz);
    }
    const archZs = [-7.8, -3, 1.8, 6.2];
    for (const z of archZs) {
      const hPeak = z < 0 ? 7.6 : 5.4;
      for (const side of [-1, 1]) {
        const xInner = side * 7.5;
        const xOuter = side * 12.6;
        const xMid = side * 9.8;
        addSeg(archPts, xInner, floorY, z, xMid, hPeak * 0.65, z - 0.8);
        addSeg(archPts, xMid, hPeak * 0.65, z - 0.8, xOuter, floorY, z + 0.6);
        addSeg(accentPts, xInner + side * 0.8, floorY, z, xMid + side * 0.6, hPeak * 0.42, z - 0.4);
        addSeg(accentPts, xMid + side * 0.6, hPeak * 0.42, z - 0.4, xOuter - side * 0.6, floorY, z + 0.3);
      }
    }
    for (const side of [-1, 1]) {
      addSeg(accentPts, side * 9.8, 7.6 * 0.65, -8.6, side * 9.8, 5.4 * 0.65, 5.4);
      addSeg(archPts, side * 12.6, floorY + 0.05, -7.2, side * 12.6, floorY + 0.05, 6.8);
    }
    const rearZ = -11.6;
    const rearPts = [
      [-13.5, floorY],
      [-10.2, 5.8],
      [-5.6, 10.8],
      [0, 12.4],
      [5.6, 10.8],
      [10.2, 5.8],
      [13.5, floorY]
    ];
    for (let i = 0; i < rearPts.length - 1; i++) {
      addSeg(archPts, rearPts[i][0], rearPts[i][1], rearZ, rearPts[i + 1][0], rearPts[i + 1][1], rearZ);
      addSeg(
        accentPts,
        rearPts[i][0] * 0.86,
        rearPts[i][1] * 0.88 + 0.35,
        rearZ + 0.6,
        rearPts[i + 1][0] * 0.86,
        rearPts[i + 1][1] * 0.88 + 0.35,
        rearZ + 0.6
      );
    }
    const archGeo = new THREE2.BufferGeometry();
    archGeo.setAttribute("position", new THREE2.Float32BufferAttribute(archPts, 3));
    this.wireframeArchLines = new THREE2.LineSegments(archGeo, this.wireframeMetaArchMat);
    this.scene.add(this.wireframeArchLines);
    const accentGeo = new THREE2.BufferGeometry();
    accentGeo.setAttribute("position", new THREE2.Float32BufferAttribute(accentPts, 3));
    this.wireframeAccentLines = new THREE2.LineSegments(accentGeo, this.wireframeMetaAccentMat);
    this.scene.add(this.wireframeAccentLines);
    this.floatingMetaPrisms = [];
    const prismSpecs = [
      { x: -9.8, y: 4.8, z: -6.2, kind: "octa", size: 1.05, phase: 0.2, spin: 0.35 },
      { x: 9.8, y: 4.8, z: -6.2, kind: "octa", size: 1.05, phase: 1.8, spin: -0.35 },
      { x: -11.2, y: 2.3, z: -0.8, kind: "tri", size: 0.95, phase: 3.1, spin: 0.28 },
      { x: 11.2, y: 2.3, z: -0.8, kind: "tri", size: 0.95, phase: 4.4, spin: -0.28 },
      { x: -10.2, y: 1.2, z: 4.6, kind: "octa", size: 0.78, phase: 2.2, spin: 0.42 },
      { x: 10.2, y: 1.2, z: 4.6, kind: "octa", size: 0.78, phase: 5.1, spin: -0.42 }
    ];
    for (const sp of prismSpecs) {
      const group = new THREE2.Group();
      group.position.set(sp.x, sp.y, sp.z);
      const baseGeo = sp.kind === "octa" ? new THREE2.OctahedronGeometry(sp.size, 0) : new THREE2.CylinderGeometry(sp.size * 0.75, sp.size * 0.75, sp.size * 1.5, 3, 1);
      const edgeMat = new THREE2.LineBasicMaterial({
        color: 58879,
        transparent: true,
        opacity: 0.62,
        blending: THREE2.AdditiveBlending,
        depthWrite: false
      });
      const edges = new THREE2.LineSegments(new THREE2.EdgesGeometry(baseGeo), edgeMat);
      group.add(edges);
      const innerMat = new THREE2.MeshBasicMaterial({
        color: 16723603,
        transparent: true,
        opacity: 0.08,
        blending: THREE2.AdditiveBlending,
        side: THREE2.DoubleSide,
        depthWrite: false
      });
      const inner = new THREE2.Mesh(baseGeo, innerMat);
      inner.scale.setScalar(0.92);
      group.add(inner);
      this.scene.add(group);
      this.floatingMetaPrisms.push({
        group,
        edgeMat,
        innerMat,
        baseY: sp.y,
        phase: sp.phase,
        spinSpeed: sp.spin
      });
    }
  }
  createRidgedChromeMaps() {
    const size = 256;
    const normCanvas = document.createElement("canvas");
    normCanvas.width = size;
    normCanvas.height = size;
    const nctx = normCanvas.getContext("2d");
    const nImg = nctx.createImageData(size, size);
    const roughCanvas = document.createElement("canvas");
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rctx = roughCanvas.getContext("2d");
    const rImg = rctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      const groovePhase = y / size * Math.PI * 2 * 16;
      const dySlope = Math.cos(groovePhase) * 0.72;
      const ridgeCrest = 0.5 + 0.5 * Math.sin(groovePhase);
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const brushNoise = Math.sin(x * 0.65 + y * 3.1) * 0.08;
        const nx = Math.max(-1, Math.min(1, brushNoise));
        const ny = Math.max(-1, Math.min(1, dySlope));
        const nz = Math.sqrt(Math.max(0.1, 1 - nx * nx - ny * ny));
        nImg.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        nImg.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        nImg.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        nImg.data[idx + 3] = 255;
        const roughVal = Math.round((0.12 + (1 - ridgeCrest) * 0.24 + Math.abs(brushNoise) * 0.15) * 255);
        rImg.data[idx] = roughVal;
        rImg.data[idx + 1] = roughVal;
        rImg.data[idx + 2] = roughVal;
        rImg.data[idx + 3] = 255;
      }
    }
    nctx.putImageData(nImg, 0, 0);
    rctx.putImageData(rImg, 0, 0);
    const normalMap = new THREE2.CanvasTexture(normCanvas);
    normalMap.wrapS = THREE2.RepeatWrapping;
    normalMap.wrapT = THREE2.RepeatWrapping;
    normalMap.repeat.set(1, 6);
    normalMap.needsUpdate = true;
    const roughnessMap = new THREE2.CanvasTexture(roughCanvas);
    roughnessMap.wrapS = THREE2.RepeatWrapping;
    roughnessMap.wrapT = THREE2.RepeatWrapping;
    roughnessMap.repeat.set(1, 6);
    roughnessMap.needsUpdate = true;
    return { normalMap, roughnessMap };
  }
  buildCabinetAndBackglass() {
    const darkMetal = new THREE2.MeshStandardMaterial({
      color: 1054246,
      roughness: 0.34,
      metalness: 0.82,
      envMapIntensity: 1.15,
      transparent: true,
      opacity: 1
    });
    this.cabinetDarkMetalMat = darkMetal;
    this.cabinetChromeMat = new THREE2.MeshStandardMaterial({
      color: 14082800,
      roughness: 0.12,
      metalness: 0.95,
      envMapIntensity: 1.25
    });
    const chromeMaps = this.createRidgedChromeMaps();
    this.ridgedChromeMat = new THREE2.MeshStandardMaterial({
      color: 14411765,
      roughness: 0.16,
      metalness: 0.96,
      normalMap: chromeMaps.normalMap,
      normalScale: new THREE2.Vector2(0.95, 0.95),
      roughnessMap: chromeMaps.roughnessMap,
      envMapIntensity: 1.38
    });
    const chromeMat = this.cabinetChromeMat;
    const ridgedChrome = this.ridgedChromeMat;
    const pfGeo = new THREE2.PlaneGeometry(BOARD_W, BOARD_H);
    this.playfieldFloorMat = new THREE2.MeshStandardMaterial({
      color: 14476528,
      emissive: 16777215,
      emissiveIntensity: 0.26,
      roughness: 0.36,
      metalness: 0.06,
      transparent: true,
      opacity: 1
    });
    const pfMesh = new THREE2.Mesh(pfGeo, this.playfieldFloorMat);
    pfMesh.rotation.x = -Math.PI / 2;
    pfMesh.receiveShadow = true;
    this.tableGroup.add(pfMesh);
    this.clearTableArtMeshes.push(pfMesh);
    const ovGeo = new THREE2.PlaneGeometry(BOARD_W, BOARD_H);
    const ovMat = new THREE2.MeshBasicMaterial({
      map: this.overlayTex,
      transparent: true,
      opacity: 1,
      depthWrite: false
    });
    this.playfieldOverlayMat = ovMat;
    const ovMesh = new THREE2.Mesh(ovGeo, ovMat);
    ovMesh.rotation.x = -Math.PI / 2;
    ovMesh.position.y = 0.015;
    this.tableGroup.add(ovMesh);
    const cabBase = new THREE2.Mesh(new THREE2.BoxGeometry(BOARD_W + 1.2, 2.215, BOARD_H + 1.47), darkMetal);
    cabBase.position.set(0, -1.1125, 0.085);
    cabBase.castShadow = true;
    cabBase.receiveShadow = true;
    this.tableGroup.add(cabBase);
    this.clearTableShellMeshes.push(cabBase);
    const legGeo = new THREE2.BoxGeometry(0.44, 1.9, 0.44);
    const legCoords = [
      [-BOARD_W / 2 - 0.42, BOARD_H / 2 + 0.55],
      [BOARD_W / 2 + 0.42, BOARD_H / 2 + 0.55],
      [-BOARD_W / 2 - 0.42, -BOARD_H / 2 - 0.35],
      [BOARD_W / 2 + 0.42, -BOARD_H / 2 - 0.35]
    ];
    for (const [lx, lz] of legCoords) {
      const leg = new THREE2.Mesh(legGeo, ridgedChrome);
      leg.position.set(lx, -2.75, lz);
      leg.castShadow = true;
      this.tableGroup.add(leg);
      this.cabinetLegs.push(leg);
    }
    const wallH = 1.65;
    const wallThick = 0.6;
    const leftWall = new THREE2.Mesh(new THREE2.BoxGeometry(wallThick, wallH + 0.06, BOARD_H + 1.47), darkMetal);
    leftWall.position.set(-BOARD_W / 2 - wallThick / 2, wallH / 2 - 0.09, 0.085);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.tableGroup.add(leftWall);
    this.clearTableShellMeshes.push(leftWall);
    const rightWall = new THREE2.Mesh(new THREE2.BoxGeometry(wallThick, wallH + 0.06, BOARD_H + 1.47), darkMetal);
    rightWall.position.set(BOARD_W / 2 + wallThick / 2, wallH / 2 - 0.09, 0.085);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    this.tableGroup.add(rightWall);
    this.clearTableShellMeshes.push(rightWall);
    const railW = wallThick + 0.14;
    const xIn = BOARD_W / 2 - 0.02;
    const xOut = xIn + railW;
    const zFrontIn = BOARD_H / 2 + 0.02;
    const zFrontOut = zFrontIn + railW;
    const zBackIn = -BOARD_H / 2 - 0.14;
    const zBackOut = zBackIn - railW;
    const railH = 0.24;
    const railBaseY = wallH - 0.11;
    const makeMitredPrismGeo = (ptsXZ, height, bevel = 0.025) => {
      const sh = new THREE2.Shape();
      sh.moveTo(ptsXZ[0][0], -ptsXZ[0][1]);
      for (let i = 1; i < ptsXZ.length; i++) {
        sh.lineTo(ptsXZ[i][0], -ptsXZ[i][1]);
      }
      sh.closePath();
      const geo = new THREE2.ExtrudeGeometry(sh, {
        depth: height,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2
      });
      geo.rotateX(-Math.PI / 2);
      return geo;
    };
    const crossRibGeo = new THREE2.BoxGeometry(0.09, 0.12, 0.18);
    const boltGeo = new THREE2.CylinderGeometry(0.045, 0.045, 0.06, 6);
    const seamMat = new THREE2.MeshStandardMaterial({
      color: 1120038,
      metalness: 0.75,
      roughness: 0.35
    });
    const fluteFracs = [0.22, 0.5, 0.78];
    const fluteHalfW = 0.032;
    for (const side of [-1, 1]) {
      const sxIn = side * xIn;
      const sxOut = side * xOut;
      const sidePts = side === 1 ? [
        [sxIn, zFrontIn],
        [sxOut, zFrontOut],
        [sxOut, zBackOut],
        [sxIn, zBackIn]
      ] : [
        [sxOut, zFrontOut],
        [sxIn, zFrontIn],
        [sxIn, zBackIn],
        [sxOut, zBackOut]
      ];
      const railMesh = new THREE2.Mesh(makeMitredPrismGeo(sidePts, railH, 0.024), ridgedChrome);
      railMesh.position.y = railBaseY;
      railMesh.castShadow = true;
      railMesh.receiveShadow = true;
      this.tableGroup.add(railMesh);
      for (const f of fluteFracs) {
        const fx = side * (xIn + f * railW);
        const fzFront = zFrontIn + f * railW;
        const fzBack = zBackIn - f * railW;
        const fLen = fzFront - fzBack;
        const flute = new THREE2.Mesh(new THREE2.BoxGeometry(fluteHalfW * 2, 0.055, fLen), chromeMat);
        flute.position.set(fx, railBaseY + railH + 0.032, (fzFront + fzBack) * 0.5);
        this.tableGroup.add(flute);
      }
      const diagLen = Math.hypot(railW, railW) + 0.02;
      const frontSeam = new THREE2.Mesh(new THREE2.BoxGeometry(diagLen, 0.065, 0.026), seamMat);
      frontSeam.position.set(side * (xIn + railW * 0.5), railBaseY + railH + 0.034, zFrontIn + railW * 0.5);
      frontSeam.rotation.y = side === 1 ? -Math.PI / 4 : Math.PI / 4;
      this.tableGroup.add(frontSeam);
      const rearSeam = new THREE2.Mesh(new THREE2.BoxGeometry(diagLen, 0.065, 0.026), seamMat);
      rearSeam.position.set(side * (xIn + railW * 0.5), railBaseY + railH + 0.034, zBackIn - railW * 0.5);
      rearSeam.rotation.y = side === 1 ? Math.PI / 4 : -Math.PI / 4;
      this.tableGroup.add(rearSeam);
      const outerEdgeX = side * (xOut + 0.02);
      const numRibs = 26;
      for (let r = 0; r < numRibs; r++) {
        const rz = zBackIn + 0.35 + r / (numRibs - 1) * (zFrontIn - zBackIn - 0.7);
        const rib = new THREE2.Mesh(crossRibGeo, chromeMat);
        rib.position.set(outerEdgeX, wallH - 0.02, rz);
        this.tableGroup.add(rib);
      }
      const railMidX = side * (xIn + railW * 0.5);
      for (const bz of [zBackIn + 0.35, zFrontIn - 0.42]) {
        const bolt = new THREE2.Mesh(boltGeo, chromeMat);
        bolt.position.set(railMidX, railBaseY + railH + 0.045, bz);
        this.tableGroup.add(bolt);
      }
    }
    const trimGeo = new THREE2.BoxGeometry(0.11, 0.24, BOARD_H + 1.5);
    const trimBeadGeo = new THREE2.BoxGeometry(0.05, 0.05, BOARD_H + 1.54);
    for (const side of [-1, 1]) {
      const tx = side * (BOARD_W / 2 + wallThick + 0.02);
      const trim = new THREE2.Mesh(trimGeo, ridgedChrome);
      trim.position.set(tx, -0.08, 0.1);
      this.tableGroup.add(trim);
      for (const by of [-0.17, 0.01]) {
        const bead = new THREE2.Mesh(trimBeadGeo, chromeMat);
        bead.position.set(tx + side * 0.05, by, 0.1);
        this.tableGroup.add(bead);
      }
    }
    this.leftRailNeonMat = new THREE2.MeshStandardMaterial({
      color: 58879,
      emissive: 58879,
      emissiveIntensity: 0.72,
      roughness: 0.22
    });
    const leftNeonBar = new THREE2.Mesh(new THREE2.BoxGeometry(0.09, 0.06, BOARD_H + 1.36), this.leftRailNeonMat);
    leftNeonBar.position.set(-BOARD_W / 2 - wallThick - 0.02, wallH - 0.24, 0.1);
    this.tableGroup.add(leftNeonBar);
    this.rightRailNeonMat = new THREE2.MeshStandardMaterial({
      color: 16723603,
      emissive: 16723603,
      emissiveIntensity: 0.72,
      roughness: 0.22
    });
    const rightNeonBar = new THREE2.Mesh(new THREE2.BoxGeometry(0.09, 0.06, BOARD_H + 1.36), this.rightRailNeonMat);
    rightNeonBar.position.set(BOARD_W / 2 + wallThick + 0.02, wallH - 0.24, 0.1);
    this.tableGroup.add(rightNeonBar);
    const bladeGeo = new THREE2.PlaneGeometry(BOARD_H, wallH - 0.18);
    this.artBladeLeftMat = new THREE2.MeshStandardMaterial({
      color: 15134460,
      emissive: 16777215,
      emissiveIntensity: 0.42,
      roughness: 0.36,
      transparent: true,
      opacity: 1
    });
    const leftBlade = new THREE2.Mesh(bladeGeo, this.artBladeLeftMat);
    leftBlade.rotation.y = Math.PI / 2;
    leftBlade.position.set(-BOARD_W / 2 + 0.015, (wallH - 0.18) / 2, 0);
    this.tableGroup.add(leftBlade);
    this.clearTableArtMeshes.push(leftBlade);
    this.artBladeRightMat = new THREE2.MeshStandardMaterial({
      color: 15134460,
      emissive: 16777215,
      emissiveIntensity: 0.42,
      roughness: 0.36,
      transparent: true,
      opacity: 1
    });
    const rightBlade = new THREE2.Mesh(bladeGeo, this.artBladeRightMat);
    rightBlade.rotation.y = -Math.PI / 2;
    rightBlade.position.set(BOARD_W / 2 - 0.015, (wallH - 0.18) / 2, 0);
    this.tableGroup.add(rightBlade);
    this.clearTableArtMeshes.push(rightBlade);
    const frontWall = new THREE2.Mesh(new THREE2.BoxGeometry(BOARD_W + 1.24, 3.58, 0.84), darkMetal);
    frontWall.position.set(0, -0.43, BOARD_H / 2 + 0.42);
    frontWall.castShadow = true;
    frontWall.receiveShadow = true;
    this.tableGroup.add(frontWall);
    this.clearTableShellMeshes.push(frontWall);
    const frontPts = [
      [-xOut, zFrontOut],
      [xOut, zFrontOut],
      [xIn, zFrontIn],
      [-xIn, zFrontIn]
    ];
    const lockbar = new THREE2.Mesh(makeMitredPrismGeo(frontPts, railH, 0.024), ridgedChrome);
    lockbar.position.y = railBaseY;
    lockbar.castShadow = true;
    lockbar.receiveShadow = true;
    this.tableGroup.add(lockbar);
    for (const f of fluteFracs) {
      const fz = zFrontIn + f * railW;
      const fHalfLen = xIn + f * railW + fluteHalfW;
      const flute = new THREE2.Mesh(new THREE2.BoxGeometry(fHalfLen * 2, 0.055, fluteHalfW * 2), chromeMat);
      flute.position.set(0, railBaseY + railH + 0.032, fz);
      this.tableGroup.add(flute);
    }
    const frontLipRidge = new THREE2.Mesh(new THREE2.BoxGeometry(xOut * 2 + 0.02, 0.08, 0.07), chromeMat);
    frontLipRidge.position.set(0, railBaseY + railH * 0.5, zFrontOut + 0.02);
    this.tableGroup.add(frontLipRidge);
    const frontLowerTrim = new THREE2.Mesh(new THREE2.BoxGeometry(BOARD_W + 1.32, 0.16, 0.1), ridgedChrome);
    frontLowerTrim.position.set(0, -2.14, BOARD_H / 2 + 0.85);
    this.tableGroup.add(frontLowerTrim);
    this.apronStripMats = [];
    const spectrumColors = [16717636, 16743168, 16765952, 3800852, 58879, 8146431, 16723603];
    const segW = BOARD_W / spectrumColors.length;
    spectrumColors.forEach((hex, idx) => {
      const mat = new THREE2.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.65,
        roughness: 0.25
      });
      const strip = new THREE2.Mesh(new THREE2.BoxGeometry(segW - 0.04, 0.06, 0.08), mat);
      strip.position.set(-BOARD_W / 2 + segW * (idx + 0.5), 1.67, BOARD_H / 2 + 0.06);
      this.tableGroup.add(strip);
      this.apronStripMats.push(mat);
    });
    this.buildFrontAttributionPlaque(chromeMat);
    const headZ = -BOARD_H / 2 - 0.85;
    const headW = BOARD_W + 1.5;
    const headH = 7.7;
    const rearBulkhead = new THREE2.Mesh(new THREE2.BoxGeometry(BOARD_W + 1.24, 3.92, 0.72), darkMetal);
    rearBulkhead.position.set(0, -0.26, -BOARD_H / 2 - 0.34);
    rearBulkhead.castShadow = true;
    rearBulkhead.receiveShadow = true;
    this.tableGroup.add(rearBulkhead);
    this.clearTableShellMeshes.push(rearBulkhead);
    const headPlinth = new THREE2.Mesh(new THREE2.BoxGeometry(headW - 0.14, 2.7, 1.76), darkMetal);
    headPlinth.position.set(0, -0.87, headZ - 0.65);
    headPlinth.castShadow = true;
    headPlinth.receiveShadow = true;
    this.tableGroup.add(headPlinth);
    this.clearTableShellMeshes.push(headPlinth);
    const headBox = new THREE2.Mesh(new THREE2.BoxGeometry(headW, headH, 1.7), darkMetal);
    headBox.position.set(0, headH / 2 + 0.25, headZ - 0.65);
    headBox.castShadow = true;
    this.tableGroup.add(headBox);
    this.clearTableShellMeshes.push(headBox);
    const frameThick = 0.26;
    const topTrim = new THREE2.Mesh(new THREE2.BoxGeometry(headW + 0.22, frameThick, 1.88), ridgedChrome);
    topTrim.position.set(0, headH + 0.28, headZ - 0.62);
    this.tableGroup.add(topTrim);
    const bottomHeadSill = new THREE2.Mesh(new THREE2.BoxGeometry(headW + 0.22, 0.24, 1.92), ridgedChrome);
    bottomHeadSill.position.set(0, 0.26, headZ - 0.6);
    this.tableGroup.add(bottomHeadSill);
    const leftHeadTrim = new THREE2.Mesh(new THREE2.BoxGeometry(frameThick, headH + 0.24, 1.88), ridgedChrome);
    leftHeadTrim.position.set(-headW / 2 - 0.05, headH / 2 + 0.25, headZ - 0.62);
    this.tableGroup.add(leftHeadTrim);
    const rightHeadTrim = new THREE2.Mesh(new THREE2.BoxGeometry(frameThick, headH + 0.24, 1.88), ridgedChrome);
    rightHeadTrim.position.set(headW / 2 + 0.05, headH / 2 + 0.25, headZ - 0.62);
    this.tableGroup.add(rightHeadTrim);
    for (const side of [-1, 1]) {
      const headBead = new THREE2.Mesh(new THREE2.BoxGeometry(0.06, headH + 0.26, 0.07), chromeMat);
      headBead.position.set(side * (headW / 2 + 0.16), headH / 2 + 0.25, headZ + 0.28);
      this.tableGroup.add(headBead);
      const rearGusset = new THREE2.Mesh(new THREE2.BoxGeometry(0.74, 0.28, 0.72), ridgedChrome);
      rearGusset.position.set(side * (BOARD_W / 2 + 0.34), wallH - 0.02, -BOARD_H / 2 - 0.52);
      this.tableGroup.add(rearGusset);
    }
    const transliteW = 11.3;
    const transliteH = 6.25;
    this.backglassMat = new THREE2.MeshStandardMaterial({
      color: 2238004,
      emissive: 16777215,
      emissiveIntensity: 0.9,
      roughness: 0.72,
      metalness: 0,
      transparent: true,
      opacity: 1
    });
    const backglassMesh = new THREE2.Mesh(new THREE2.PlaneGeometry(transliteW, transliteH), this.backglassMat);
    backglassMesh.position.set(0, 4.68, headZ + 0.22);
    this.tableGroup.add(backglassMesh);
    this.clearTableArtMeshes.push(backglassMesh);
    this.backglassTitleRig = buildBackglassTitleLetters(headZ, chromeMat);
    this.tableGroup.add(this.backglassTitleRig.group);
    this.clearTableArtMeshes.push(this.backglassTitleRig.group);
    this.topperRig = buildPrismaticTopper(headZ, headH + 0.35, chromeMat);
    this.tableGroup.add(this.topperRig.group);
    this.clearTableArtMeshes.push(this.topperRig.group);
    this.topNeonMat = new THREE2.MeshStandardMaterial({ color: 58879, emissive: 58879, emissiveIntensity: 0.72 });
    this.midNeonMat = new THREE2.MeshStandardMaterial({ color: 16723603, emissive: 16723603, emissiveIntensity: 0.72 });
    const topNeon = new THREE2.Mesh(new THREE2.BoxGeometry(transliteW + 0.3, 0.08, 0.08), this.topNeonMat);
    topNeon.position.set(0, 7.84, headZ + 0.25);
    this.tableGroup.add(topNeon);
    const midNeon = new THREE2.Mesh(new THREE2.BoxGeometry(transliteW + 0.3, 0.08, 0.08), this.midNeonMat);
    midNeon.position.set(0, 1.52, headZ + 0.25);
    this.tableGroup.add(midNeon);
    const speakerPanel = new THREE2.Mesh(new THREE2.BoxGeometry(transliteW, 1.15, 0.18), darkMetal);
    speakerPanel.position.set(0, 0.9, headZ + 0.18);
    this.tableGroup.add(speakerPanel);
    this.clearTableShellMeshes.push(speakerPanel);
    this.cabinetWireframeGroup = new THREE2.Group();
    this.cabinetWireframeMat = new THREE2.LineBasicMaterial({
      color: 3729663,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.playfieldWireGridMat = new THREE2.LineBasicMaterial({
      color: 58879,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const addWireBox = (w, h, d, x, y, z) => {
      const edges = new THREE2.EdgesGeometry(new THREE2.BoxGeometry(w, h, d));
      const lines = new THREE2.LineSegments(edges, this.cabinetWireframeMat);
      lines.position.set(x, y, z);
      this.cabinetWireframeGroup.add(lines);
    };
    addWireBox(BOARD_W + 1.2, 2.215, BOARD_H + 1.47, 0, -1.1125, 0.085);
    addWireBox(wallThick, wallH + 0.06, BOARD_H + 1.47, -BOARD_W / 2 - wallThick / 2, wallH / 2 - 0.09, 0.085);
    addWireBox(wallThick, wallH + 0.06, BOARD_H + 1.47, BOARD_W / 2 + wallThick / 2, wallH / 2 - 0.09, 0.085);
    addWireBox(BOARD_W + 1.24, 3.58, 0.84, 0, -0.43, BOARD_H / 2 + 0.42);
    addWireBox(headW, headH, 1.7, 0, headH / 2 + 0.25, headZ - 0.65);
    addWireBox(transliteW, transliteH, 0.08, 0, 4.68, headZ + 0.22);
    for (const [lx, lz] of legCoords) {
      addWireBox(0.44, 1.9, 0.44, lx, -2.75, lz);
    }
    const pfGridVerts = [];
    const cols = 10;
    const rows = 16;
    for (let i = 0; i <= cols; i++) {
      const gx = -BOARD_W / 2 + i / cols * BOARD_W;
      pfGridVerts.push(gx, 8e-3, -BOARD_H / 2, gx, 8e-3, BOARD_H / 2);
    }
    for (let j = 0; j <= rows; j++) {
      const gz = -BOARD_H / 2 + j / rows * BOARD_H;
      pfGridVerts.push(-BOARD_W / 2, 8e-3, gz, BOARD_W / 2, 8e-3, gz);
    }
    const pfGridGeo = new THREE2.BufferGeometry();
    pfGridGeo.setAttribute("position", new THREE2.Float32BufferAttribute(pfGridVerts, 3));
    const pfGridLines = new THREE2.LineSegments(pfGridGeo, this.playfieldWireGridMat);
    this.cabinetWireframeGroup.add(pfGridLines);
    this.cabinetWireframeGroup.visible = false;
    this.tableGroup.add(this.cabinetWireframeGroup);
    const spkRingGeo = new THREE2.TorusGeometry(0.42, 0.06, 12, 24);
    for (const sx of [-4.4, 4.4]) {
      const ring = new THREE2.Mesh(spkRingGeo, chromeMat);
      ring.position.set(sx, 0.9, headZ + 0.28);
      this.tableGroup.add(ring);
      const cone = new THREE2.Mesh(
        new THREE2.CircleGeometry(0.39, 24),
        new THREE2.MeshStandardMaterial({ color: 526866, roughness: 0.85, metalness: 0.3 })
      );
      cone.position.set(sx, 0.9, headZ + 0.27);
      this.tableGroup.add(cone);
    }
    const evoLetters = ["E", "V", "O"];
    this.evoBackglassBulbs = [];
    for (let i = 0; i < 3; i++) {
      const tex = makeTextTexture(evoLetters[i], {
        size: 128,
        bg: "#0d1526",
        fg: "#ffffff",
        border: "#39ff14",
        fontSize: 76
      });
      const mat = new THREE2.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE2.Color(3800852),
        emissiveIntensity: 0.18,
        roughness: 0.25
      });
      const bulb = new THREE2.Mesh(new THREE2.BoxGeometry(0.76, 0.72, 0.16), mat);
      bulb.position.set((i - 1) * 1.05, 0.9, headZ + 0.29);
      this.tableGroup.add(bulb);
      this.evoBackglassBulbs.push(mat);
    }
    this.buildBackglassIndicatorsAndLeds(headZ, headH, transliteW, chromeMat, darkMetal);
    this.buildBackCornerIridescentCrystals(headZ);
  }
  buildBackCornerIridescentCrystals(headZ) {
    this.cornerCrystalMats = [];
    const buildCrystalSpire = (radius, shaftH, tipH, mat) => {
      const spire = new THREE2.Group();
      const shaft = new THREE2.Mesh(new THREE2.CylinderGeometry(radius * 0.86, radius, shaftH, 6), mat);
      shaft.position.y = shaftH * 0.5;
      shaft.castShadow = true;
      spire.add(shaft);
      const tip = new THREE2.Mesh(new THREE2.ConeGeometry(radius * 0.86, tipH, 6), mat);
      tip.position.y = shaftH + tipH * 0.5;
      tip.castShadow = true;
      spire.add(tip);
      return spire;
    };
    const rockBaseMat = new THREE2.MeshStandardMaterial({
      color: 1119522,
      roughness: 0.72,
      metalness: 0.35,
      flatShading: true
    });
    const corners = [
      { side: -1, x: -4.62, z: headZ + 0.65, baseHue: 0.54 },
      { side: 1, x: 4.62, z: headZ + 0.65, baseHue: 0.84 }
    ];
    for (const c of corners) {
      const cluster = new THREE2.Group();
      cluster.position.set(c.x, 0.08, c.z);
      cluster.scale.setScalar(1.28);
      const rock = new THREE2.Mesh(new THREE2.DodecahedronGeometry(0.56, 0), rockBaseMat);
      rock.scale.set(1.15, 0.45, 0.95);
      rock.position.y = 0.14;
      cluster.add(rock);
      const crystalMat = new THREE2.MeshPhysicalMaterial({
        color: new THREE2.Color().setHSL(c.baseHue, 0.68, 0.76),
        emissive: new THREE2.Color().setHSL(c.baseHue, 0.95, 0.52),
        emissiveIntensity: 0.58,
        roughness: 0.07,
        metalness: 0.24,
        iridescence: 1,
        iridescenceIOR: 1.88,
        iridescenceThicknessRange: [180, 620],
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        flatShading: true
      });
      this.cornerCrystalMats.push(crystalMat);
      const accentMat = new THREE2.MeshPhysicalMaterial({
        color: new THREE2.Color().setHSL((c.baseHue + 0.16) % 1, 0.68, 0.74),
        emissive: new THREE2.Color().setHSL((c.baseHue + 0.18) % 1, 0.95, 0.5),
        emissiveIntensity: 0.48,
        roughness: 0.07,
        metalness: 0.28,
        iridescence: 1,
        iridescenceIOR: 1.95,
        iridescenceThicknessRange: [220, 640],
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        flatShading: true
      });
      this.cornerCrystalMats.push(accentMat);
      const hero = buildCrystalSpire(0.28, 1.08, 0.56, crystalMat);
      hero.position.set(0, 0.12, 0);
      hero.rotation.set(0.14, c.side * 0.3, -c.side * 0.18);
      cluster.add(hero);
      const shardA = buildCrystalSpire(0.19, 0.74, 0.42, accentMat);
      shardA.position.set(-c.side * 0.28, 0.1, 0.16);
      shardA.rotation.set(0.24, 0.5, -c.side * 0.36);
      cluster.add(shardA);
      const shardB = buildCrystalSpire(0.17, 0.64, 0.36, crystalMat);
      shardB.position.set(c.side * 0.24, 0.1, 0.2);
      shardB.rotation.set(0.28, -0.4, c.side * 0.28);
      cluster.add(shardB);
      const shardC = buildCrystalSpire(0.13, 0.46, 0.28, accentMat);
      shardC.position.set(-c.side * 0.08, 0.08, 0.34);
      shardC.rotation.set(0.42, 0.2, -c.side * 0.14);
      cluster.add(shardC);
      this.tableGroup.add(cluster);
    }
  }
  buildBackglassIndicatorsAndLeds(headZ, headH, transliteW, chromeMat, darkMetal) {
    const panelW = 3.32;
    const panelH = 1.06;
    const panelY = 2.16;
    const panelZ = headZ + 0.34;
    this.backglassDisplayTrimMat = new THREE2.MeshStandardMaterial({
      color: 58879,
      emissive: 58879,
      emissiveIntensity: 0.95,
      roughness: 0.2
    });
    const createDisplayHousing = (cx) => {
      const grp = new THREE2.Group();
      grp.position.set(cx, panelY, panelZ);
      this.tableGroup.add(grp);
      return grp;
    };
    const ballGroup = createDisplayHousing(-3.68);
    this.backglassBallCanvas = document.createElement("canvas");
    this.backglassBallCanvas.width = 512;
    this.backglassBallCanvas.height = 176;
    this.backglassBallCtx = this.backglassBallCanvas.getContext("2d");
    this.backglassBallTex = new THREE2.CanvasTexture(this.backglassBallCanvas);
    this.backglassBallTex.colorSpace = THREE2.SRGBColorSpace;
    this.backglassBallTex.anisotropy = 4;
    this.backglassBallMat = new THREE2.MeshStandardMaterial({
      map: this.backglassBallTex,
      emissiveMap: this.backglassBallTex,
      emissive: new THREE2.Color(16777215),
      emissiveIntensity: 0.95,
      transparent: true,
      depthWrite: false,
      roughness: 0.22,
      metalness: 0.1
    });
    const ballFace = new THREE2.Mesh(new THREE2.PlaneGeometry(panelW, panelH), this.backglassBallMat);
    ballFace.position.set(0, 0, 0.02);
    ballGroup.add(ballFace);
    const lockGroup = createDisplayHousing(3.68);
    this.backglassLockCanvas = document.createElement("canvas");
    this.backglassLockCanvas.width = 512;
    this.backglassLockCanvas.height = 176;
    this.backglassLockCtx = this.backglassLockCanvas.getContext("2d");
    this.backglassLockTex = new THREE2.CanvasTexture(this.backglassLockCanvas);
    this.backglassLockTex.colorSpace = THREE2.SRGBColorSpace;
    this.backglassLockTex.anisotropy = 4;
    this.backglassLockMat = new THREE2.MeshStandardMaterial({
      map: this.backglassLockTex,
      emissiveMap: this.backglassLockTex,
      emissive: new THREE2.Color(16777215),
      emissiveIntensity: 0.95,
      transparent: true,
      depthWrite: false,
      roughness: 0.22,
      metalness: 0.1
    });
    const lockFace = new THREE2.Mesh(new THREE2.PlaneGeometry(panelW, panelH), this.backglassLockMat);
    lockFace.position.set(0, 0, 0.02);
    lockGroup.add(lockFace);
    this.backglassLockPipMats = [];
    const pipColors = [58879, 16765952, 16723603];
    const pipGeo = new THREE2.OctahedronGeometry(0.11, 0);
    const pipSocketGeo = new THREE2.CylinderGeometry(0.13, 0.14, 0.06, 12);
    for (let i = 0; i < 3; i++) {
      const px = (i - 1) * 0.72;
      const py = -panelH * 0.5 - 0.12;
      const socket = new THREE2.Mesh(pipSocketGeo, chromeMat);
      socket.rotation.x = Math.PI / 2;
      socket.position.set(px, py, 0.06);
      lockGroup.add(socket);
      const pipMat = new THREE2.MeshStandardMaterial({
        color: pipColors[i],
        emissive: pipColors[i],
        emissiveIntensity: 0.16,
        roughness: 0.15,
        metalness: 0.2
      });
      const pip = new THREE2.Mesh(pipGeo, pipMat);
      pip.position.set(px, py, 0.12);
      lockGroup.add(pip);
      this.backglassLockPipMats.push(pipMat);
    }
    const bulbPositions = [];
    const ledZ = headZ + 0.3;
    const halfW = transliteW * 0.5 + 0.2;
    const yTop = 7.86;
    const yBot = 1.52;
    const topCols = 14;
    for (let i = 0; i < topCols; i++) {
      const u = i / (topCols - 1);
      bulbPositions.push(new THREE2.Vector3(-halfW + u * (halfW * 2), yTop, ledZ));
    }
    const sideRows = 9;
    for (let i = 1; i < sideRows - 1; i++) {
      const v = i / (sideRows - 1);
      bulbPositions.push(new THREE2.Vector3(halfW, yTop - v * (yTop - yBot), ledZ));
    }
    for (let i = topCols - 1; i >= 0; i--) {
      const u = i / (topCols - 1);
      bulbPositions.push(new THREE2.Vector3(-halfW + u * (halfW * 2), yBot, ledZ));
    }
    for (let i = sideRows - 2; i >= 1; i--) {
      const v = i / (sideRows - 1);
      bulbPositions.push(new THREE2.Vector3(-halfW, yTop - v * (yTop - yBot), ledZ));
    }
    this.backglassLedCount = bulbPositions.length;
    const ledBulbGeo = new THREE2.SphereGeometry(0.088, 8, 8);
    const ledBulbMat = new THREE2.MeshBasicMaterial({ color: 16777215 });
    this.backglassLedMesh = new THREE2.InstancedMesh(ledBulbGeo, ledBulbMat, this.backglassLedCount);
    const dummy = new THREE2.Object3D();
    const initColor = new THREE2.Color();
    for (let i = 0; i < this.backglassLedCount; i++) {
      dummy.position.copy(bulbPositions[i]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.backglassLedMesh.setMatrixAt(i, dummy.matrix);
      initColor.setHSL(i / this.backglassLedCount, 0.95, 0.6);
      this.backglassLedMesh.setColorAt(i, initColor);
    }
    this.backglassLedMesh.instanceMatrix.needsUpdate = true;
    if (this.backglassLedMesh.instanceColor) this.backglassLedMesh.instanceColor.needsUpdate = true;
    this.tableGroup.add(this.backglassLedMesh);
    const topperArchCurve = new THREE2.CatmullRomCurve3([
      new THREE2.Vector3(-5.02, headH + 0.7, headZ - 0.04),
      new THREE2.Vector3(-4.52, headH + 2.18, headZ - 0.04),
      new THREE2.Vector3(0, headH + 2.58, headZ - 0.04),
      new THREE2.Vector3(4.52, headH + 2.18, headZ - 0.04),
      new THREE2.Vector3(5.02, headH + 0.7, headZ - 0.04)
    ]);
    this.topperLedCount = 15;
    const topperLedGeo = new THREE2.SphereGeometry(0.095, 8, 8);
    const topperLedMat = new THREE2.MeshBasicMaterial({ color: 16777215 });
    this.topperLedMesh = new THREE2.InstancedMesh(topperLedGeo, topperLedMat, this.topperLedCount);
    for (let i = 0; i < this.topperLedCount; i++) {
      const pt = topperArchCurve.getPoint(i / (this.topperLedCount - 1));
      dummy.position.copy(pt);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.topperLedMesh.setMatrixAt(i, dummy.matrix);
      initColor.setHSL(i / this.topperLedCount, 0.96, 0.62);
      this.topperLedMesh.setColorAt(i, initColor);
    }
    this.topperLedMesh.instanceMatrix.needsUpdate = true;
    if (this.topperLedMesh.instanceColor) this.topperLedMesh.instanceColor.needsUpdate = true;
    this.tableGroup.add(this.topperLedMesh);
    const railPts = [];
    const ledsPerRail = 24;
    const railX = BOARD_W / 2 + 0.34;
    const railY = 0.72;
    for (let side = 0; side < 2; side++) {
      const sx = side === 0 ? -railX : railX;
      for (let i = 0; i < ledsPerRail; i++) {
        const u = i / (ledsPerRail - 1);
        const rz = -BOARD_H / 2 + 0.65 + u * (BOARD_H - 1.3);
        railPts.push(new THREE2.Vector3(sx, railY, rz));
      }
    }
    this.railLedCount = railPts.length;
    const railLedGeo = new THREE2.BoxGeometry(0.08, 0.08, 0.42);
    const railLedMat = new THREE2.MeshBasicMaterial({ color: 16777215 });
    this.railLedMesh = new THREE2.InstancedMesh(railLedGeo, railLedMat, this.railLedCount);
    for (let i = 0; i < this.railLedCount; i++) {
      dummy.position.copy(railPts[i]);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      this.railLedMesh.setMatrixAt(i, dummy.matrix);
      initColor.setHSL(0.55, 0.7, 0.16);
      this.railLedMesh.setColorAt(i, initColor);
    }
    this.railLedMesh.instanceMatrix.needsUpdate = true;
    if (this.railLedMesh.instanceColor) this.railLedMesh.instanceColor.needsUpdate = true;
    this.tableGroup.add(this.railLedMesh);
  }
  buildFrontAttributionPlaque(chromeMat) {
    const plaqueGroup = new THREE2.Group();
    plaqueGroup.position.set(0, 0.06, BOARD_H / 2 + 0.86);
    const plaqueW = 5.6;
    const plaqueH = 1.92;
    this.frontPlaqueBorderMat = new THREE2.MeshPhysicalMaterial({
      color: 14215423,
      emissive: new THREE2.Color(2642048),
      emissiveIntensity: 0.42,
      metalness: 0.94,
      roughness: 0.14,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      iridescence: 1,
      iridescenceIOR: 1.52,
      iridescenceThicknessRange: [180, 620]
    });
    const outerBezel = new THREE2.Mesh(
      new THREE2.BoxGeometry(plaqueW + 0.26, plaqueH + 0.24, 0.14),
      this.frontPlaqueBorderMat
    );
    outerBezel.position.set(0, 0, 0);
    outerBezel.castShadow = true;
    plaqueGroup.add(outerBezel);
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 384;
    const ctx = canvas.getContext("2d");
    const bgGrad = ctx.createLinearGradient(0, 0, 1024, 384);
    bgGrad.addColorStop(0, "#0e162a");
    bgGrad.addColorStop(0.28, "#17223d");
    bgGrad.addColorStop(0.52, "#1d1c3c");
    bgGrad.addColorStop(0.76, "#13283d");
    bgGrad.addColorStop(1, "#0c1526");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 384);
    const sheenGrad = ctx.createLinearGradient(120, 0, 900, 384);
    sheenGrad.addColorStop(0, "rgba(255, 46, 147, 0.14)");
    sheenGrad.addColorStop(0.25, "rgba(255, 212, 0, 0.14)");
    sheenGrad.addColorStop(0.5, "rgba(57, 255, 20, 0.12)");
    sheenGrad.addColorStop(0.75, "rgba(0, 229, 255, 0.18)");
    sheenGrad.addColorStop(1, "rgba(168, 85, 247, 0.16)");
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(0, 0, 1024, 384);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
    ctx.lineWidth = 1;
    for (let y = 6; y < 384; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1024, y);
      ctx.stroke();
    }
    const borderGrad = ctx.createLinearGradient(0, 0, 1024, 0);
    borderGrad.addColorStop(0, "#ff2e93");
    borderGrad.addColorStop(0.25, "#ffd400");
    borderGrad.addColorStop(0.5, "#39ff14");
    borderGrad.addColorStop(0.75, "#00e5ff");
    borderGrad.addColorStop(1, "#a855f7");
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, 988, 348);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(30, 30, 964, 324);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 92px Audiowide, sans-serif";
    ctx.fillStyle = "rgba(4, 6, 14, 0.85)";
    ctx.fillText("PRISMATIC", 515, 118);
    ctx.fillStyle = borderGrad;
    ctx.fillText("PRISMATIC", 512, 114);
    ctx.font = "700 42px ChakraPetch, sans-serif";
    ctx.fillStyle = "#e2f1ff";
    ctx.fillText("Art & Design by Evo", 512, 206);
    ctx.font = "700 32px SpaceMono, monospace";
    ctx.fillStyle = "#ffd400";
    ctx.fillText("Creative Commons: CC:BY", 512, 286);
    const plaqueTex = new THREE2.CanvasTexture(canvas);
    plaqueTex.colorSpace = THREE2.SRGBColorSpace;
    plaqueTex.anisotropy = 8;
    plaqueTex.needsUpdate = true;
    this.frontPlaqueFaceMat = new THREE2.MeshPhysicalMaterial({
      map: plaqueTex,
      emissiveMap: plaqueTex,
      emissive: new THREE2.Color(16777215),
      emissiveIntensity: 0.48,
      metalness: 0.72,
      roughness: 0.2,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
      iridescence: 0.95,
      iridescenceIOR: 1.44,
      iridescenceThicknessRange: [200, 560]
    });
    const faceMesh = new THREE2.Mesh(new THREE2.PlaneGeometry(plaqueW, plaqueH), this.frontPlaqueFaceMat);
    faceMesh.position.set(0, 0, 0.075);
    plaqueGroup.add(faceMesh);
    const rivetGeo = new THREE2.CylinderGeometry(0.065, 0.065, 0.08, 6);
    const rivetOffsets = [
      [-plaqueW / 2 + 0.18, plaqueH / 2 - 0.18],
      [plaqueW / 2 - 0.18, plaqueH / 2 - 0.18],
      [-plaqueW / 2 + 0.18, -plaqueH / 2 + 0.18],
      [plaqueW / 2 - 0.18, -plaqueH / 2 + 0.18]
    ];
    for (const [rx, ry] of rivetOffsets) {
      const rivet = new THREE2.Mesh(rivetGeo, chromeMat);
      rivet.rotation.x = Math.PI / 2;
      rivet.position.set(rx, ry, 0.085);
      plaqueGroup.add(rivet);
    }
    this.tableGroup.add(plaqueGroup);
  }
  buildWallsAndGuides(engine) {
    const railMat = new THREE2.MeshStandardMaterial({
      color: 14412542,
      roughness: 0.16,
      metalness: 0.88,
      emissive: 662582,
      emissiveIntensity: 0.4
    });
    const oneWayMat = new THREE2.MeshStandardMaterial({
      color: 16765952,
      emissive: 16765952,
      emissiveIntensity: 1.2,
      transparent: true,
      opacity: 0.65,
      roughness: 0.2
    });
    for (const w of engine.walls) {
      const x1 = wx(w.x1);
      const z1 = wz(w.y1);
      const x2 = wx(w.x2);
      const z2 = wz(w.y2);
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const h = w.oneWay ? 0.48 : 0.42;
      const thick = w.oneWay ? 0.06 : 0.12;
      const mesh = new THREE2.Mesh(new THREE2.BoxGeometry(len + thick * 0.5, h, thick), w.oneWay ? oneWayMat : railMat);
      mesh.position.set((x1 + x2) * 0.5, h * 0.5, (z1 + z2) * 0.5);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.tableGroup.add(mesh);
    }
  }
  buildBouncerPosts(engine) {
    this.bouncerPostVisuals = [];
    const postGeo = new THREE2.CylinderGeometry(0.08, 0.1, 0.36, 12);
    const capGeo = new THREE2.SphereGeometry(0.095, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
    for (const bp of engine.bouncerPosts) {
      const px = wx(bp.x);
      const pz = wz(bp.y);
      const r = Math.max(0.11, bp.radius * S);
      const col = new THREE2.Color().setHSL(bp.hue / 360, 0.95, 0.56);
      const post = new THREE2.Mesh(postGeo, this.cabinetChromeMat);
      post.position.set(px, 0.18, pz);
      post.castShadow = true;
      this.tableGroup.add(post);
      const ringMat = new THREE2.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.2
      });
      const rubberRing = new THREE2.Mesh(new THREE2.TorusGeometry(r * 0.85, 0.048, 8, 16), ringMat);
      rubberRing.rotation.x = Math.PI / 2;
      rubberRing.position.set(px, 0.21, pz);
      this.tableGroup.add(rubberRing);
      const capMat = new THREE2.MeshStandardMaterial({
        color: 16777215,
        emissive: col,
        emissiveIntensity: 0.72,
        roughness: 0.18,
        metalness: 0.35
      });
      const cap = new THREE2.Mesh(capGeo, capMat);
      cap.position.set(px, 0.36, pz);
      this.tableGroup.add(cap);
      this.bouncerPostVisuals.push({ ringMat, capMat });
    }
  }
  buildPlunger() {
    const px = wx(PLUNGER_X);
    const laneTrackMat = new THREE2.MeshStandardMaterial({
      color: 990003,
      emissive: 58879,
      emissiveIntensity: 0.25,
      roughness: 0.25,
      metalness: 0.6
    });
    const laneTrack = new THREE2.Mesh(new THREE2.BoxGeometry(0.68, 0.03, 3.6), laneTrackMat);
    laneTrack.position.set(px, 0.02, wz(810));
    this.tableGroup.add(laneTrack);
    const escutcheon = new THREE2.Mesh(
      new THREE2.BoxGeometry(1.02, 1.02, 0.14),
      this.ridgedChromeMat
    );
    escutcheon.position.set(px, 0.42, BOARD_H / 2 + 0.84);
    this.tableGroup.add(escutcheon);
    const housing = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.28, 0.34, 0.34, 18),
      this.cabinetChromeMat
    );
    housing.rotation.x = Math.PI / 2;
    housing.position.set(px, 0.42, BOARD_H / 2 + 0.94);
    this.tableGroup.add(housing);
    const springPts = [];
    const turns = 8;
    const steps = 80;
    const baseLen = 1.25;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * turns * Math.PI * 2;
      springPts.push(new THREE2.Vector3(Math.cos(a) * 0.21, 0.42 + Math.sin(a) * 0.21, -t * baseLen));
    }
    const curve = new THREE2.CatmullRomCurve3(springPts);
    const springGeo = new THREE2.TubeGeometry(curve, 76, 0.046, 8, false);
    const springMat = new THREE2.MeshStandardMaterial({
      color: 16758528,
      emissive: 16739072,
      emissiveIntensity: 0.95,
      metalness: 0.8,
      roughness: 0.2
    });
    this.plungerSpringMesh = new THREE2.Mesh(springGeo, springMat);
    this.plungerSpringMesh.position.set(px, 0, wz(896));
    this.tableGroup.add(this.plungerSpringMesh);
    this.plungerRodGroup = new THREE2.Group();
    const rod = new THREE2.Mesh(
      new THREE2.CylinderGeometry(0.085, 0.085, 2.35, 14),
      new THREE2.MeshStandardMaterial({ color: 16317180, metalness: 0.95, roughness: 0.1 })
    );
    rod.rotation.x = Math.PI / 2;
    rod.position.set(0, 0.42, 1.15);
    this.plungerRodGroup.add(rod);
    this.plungerTipMat = new THREE2.MeshStandardMaterial({
      color: 16777215,
      emissive: 58879,
      emissiveIntensity: 1.15,
      roughness: 0.2
    });
    const tip = new THREE2.Mesh(new THREE2.CylinderGeometry(0.24, 0.24, 0.18, 18), this.plungerTipMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0.42, 0);
    this.plungerRodGroup.add(tip);
    const knob = new THREE2.Mesh(
      new THREE2.SphereGeometry(0.32, 18, 18),
      new THREE2.MeshStandardMaterial({
        color: 16743168,
        emissive: 16723603,
        emissiveIntensity: 0.9,
        metalness: 0.35,
        roughness: 0.18
      })
    );
    knob.position.set(0, 0.42, 2.38);
    this.plungerRodGroup.add(knob);
    const knobRing = new THREE2.Mesh(new THREE2.TorusGeometry(0.33, 0.045, 10, 20), this.cabinetChromeMat);
    knobRing.position.set(0, 0.42, 2.38);
    this.plungerRodGroup.add(knobRing);
    this.plungerRodGroup.position.set(px, 0, wz(838));
    this.tableGroup.add(this.plungerRodGroup);
    const gaugeX = wx(PLUNGER_LEFT_WALL - 10);
    const gaugeStartY = 866;
    const gaugeSpanY = 152;
    const numSegs = 16;
    const housingLen = gaugeSpanY * S + 0.34;
    const gaugeBacking = new THREE2.Mesh(
      new THREE2.BoxGeometry(0.36, 0.16, housingLen),
      new THREE2.MeshStandardMaterial({ color: 461592, metalness: 0.72, roughness: 0.28 })
    );
    gaugeBacking.position.set(gaugeX, 0.44, wz(gaugeStartY - gaugeSpanY * 0.5));
    this.tableGroup.add(gaugeBacking);
    this.plungerGaugeMats = [];
    for (let i = 0; i < numSegs; i++) {
      const frac = (i + 0.5) / numSegs;
      const hue = (1 - frac) * 275 / 360;
      const col = new THREE2.Color().setHSL(hue, 1, 0.56);
      const isSweetSpot = frac >= SKILL_SHOT_SWEET_MIN && frac <= SKILL_SHOT_SWEET_MAX;
      const mat = new THREE2.MeshStandardMaterial({
        color: col,
        emissive: col.clone(),
        emissiveIntensity: isSweetSpot ? 1.15 : 0.38,
        roughness: 0.18
      });
      const segLen = gaugeSpanY / numSegs * S * 0.84;
      const bar = new THREE2.Mesh(new THREE2.BoxGeometry(isSweetSpot ? 0.28 : 0.22, 0.18, segLen), mat);
      bar.position.set(gaugeX, 0.55, wz(gaugeStartY - frac * gaugeSpanY));
      this.tableGroup.add(bar);
      this.plungerGaugeMats.push(mat);
    }
    const sweetMid = (SKILL_SHOT_SWEET_MIN + SKILL_SHOT_SWEET_MAX) * 0.5;
    const sweetZMin = wz(gaugeStartY - SKILL_SHOT_SWEET_MAX * gaugeSpanY);
    const sweetZMax = wz(gaugeStartY - SKILL_SHOT_SWEET_MIN * gaugeSpanY);
    const sweetZMid = wz(gaugeStartY - sweetMid * gaugeSpanY);
    this.plungerSweetBracketMat = new THREE2.MeshStandardMaterial({
      color: 16777215,
      emissive: 16765952,
      emissiveIntensity: 1.5,
      roughness: 0.12,
      metalness: 0.3
    });
    const bracketTop = new THREE2.Mesh(new THREE2.BoxGeometry(0.46, 0.12, 0.06), this.plungerSweetBracketMat);
    bracketTop.position.set(gaugeX, 0.62, sweetZMin);
    this.tableGroup.add(bracketTop);
    const bracketBot = new THREE2.Mesh(new THREE2.BoxGeometry(0.46, 0.12, 0.06), this.plungerSweetBracketMat);
    bracketBot.position.set(gaugeX, 0.62, sweetZMax);
    this.tableGroup.add(bracketBot);
    const bracketLeft = new THREE2.Mesh(
      new THREE2.BoxGeometry(0.06, 0.12, Math.abs(sweetZMax - sweetZMin) + 0.06),
      this.plungerSweetBracketMat
    );
    bracketLeft.position.set(gaugeX - 0.21, 0.62, sweetZMid);
    this.tableGroup.add(bracketLeft);
    const bracketRight = new THREE2.Mesh(
      new THREE2.BoxGeometry(0.06, 0.12, Math.abs(sweetZMax - sweetZMin) + 0.06),
      this.plungerSweetBracketMat
    );
    bracketRight.position.set(gaugeX + 0.21, 0.62, sweetZMid);
    this.tableGroup.add(bracketRight);
    this.plungerNeedleGroup = new THREE2.Group();
    this.plungerNeedleMat = new THREE2.MeshStandardMaterial({
      color: 16777215,
      emissive: 16777215,
      emissiveIntensity: 1.8,
      roughness: 0.1
    });
    const needleBar = new THREE2.Mesh(new THREE2.BoxGeometry(0.56, 0.16, 0.08), this.plungerNeedleMat);
    this.plungerNeedleGroup.add(needleBar);
    this.plungerNeedleGroup.position.set(gaugeX, 0.68, wz(gaugeStartY));
    this.tableGroup.add(this.plungerNeedleGroup);
  }
  buildCentralPrism() {
    this.prismGroup = new THREE2.Group();
    this.prismGroup.position.set(wx(250), 0.02, wz(530));
    const triShape = new THREE2.Shape();
    triShape.moveTo(0, 1.56);
    triShape.lineTo(1.48, -1.04);
    triShape.lineTo(-1.48, -1.04);
    triShape.closePath();
    const extrudeGeo = new THREE2.ExtrudeGeometry(triShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.04,
      bevelSegments: 2
    });
    extrudeGeo.rotateX(-Math.PI / 2);
    this.prismGlassMat = new THREE2.MeshStandardMaterial({
      color: 1450304,
      emissive: new THREE2.Color(662584),
      emissiveIntensity: 0.14,
      transparent: true,
      opacity: 0.7,
      roughness: 0.12,
      metalness: 0.35
    });
    const baseTri = new THREE2.Mesh(extrudeGeo, this.prismGlassMat);
    this.prismGroup.add(baseTri);
    const coreCanvas = document.createElement("canvas");
    coreCanvas.width = 256;
    coreCanvas.height = 256;
    const cctx = coreCanvas.getContext("2d");
    const coreGrad = cctx.createLinearGradient(20, 20, 236, 236);
    coreGrad.addColorStop(0, "rgba(255, 23, 68, 0.92)");
    coreGrad.addColorStop(0.18, "rgba(255, 123, 0, 0.92)");
    coreGrad.addColorStop(0.36, "rgba(255, 212, 0, 0.92)");
    coreGrad.addColorStop(0.54, "rgba(57, 255, 20, 0.90)");
    coreGrad.addColorStop(0.72, "rgba(0, 229, 255, 0.92)");
    coreGrad.addColorStop(0.88, "rgba(61, 90, 254, 0.92)");
    coreGrad.addColorStop(1, "rgba(213, 0, 249, 0.94)");
    cctx.fillStyle = coreGrad;
    cctx.fillRect(0, 0, 256, 256);
    cctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    cctx.lineWidth = 3;
    cctx.beginPath();
    cctx.moveTo(128, 12);
    cctx.lineTo(128, 244);
    cctx.moveTo(28, 210);
    cctx.lineTo(228, 95);
    cctx.moveTo(228, 210);
    cctx.lineTo(28, 95);
    cctx.stroke();
    const coreTex = new THREE2.CanvasTexture(coreCanvas);
    coreTex.colorSpace = THREE2.SRGBColorSpace;
    const innerTriShape = new THREE2.Shape();
    innerTriShape.moveTo(0, 1.34);
    innerTriShape.lineTo(1.26, -0.88);
    innerTriShape.lineTo(-1.26, -0.88);
    innerTriShape.closePath();
    const innerTriGeo = new THREE2.ShapeGeometry(innerTriShape);
    innerTriGeo.rotateX(-Math.PI / 2);
    this.prismCoreMat = new THREE2.MeshBasicMaterial({
      map: coreTex,
      color: 16777215,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE2.DoubleSide
    });
    this.prismCoreMesh = new THREE2.Mesh(innerTriGeo, this.prismCoreMat);
    this.prismCoreMesh.position.y = 0.088;
    this.prismCoreMesh.visible = false;
    this.prismGroup.add(this.prismCoreMesh);
    const pts = [
      new THREE2.Vector3(0, 0.09, -1.56),
      new THREE2.Vector3(1.48, 0.09, 1.04),
      new THREE2.Vector3(-1.48, 0.09, 1.04),
      new THREE2.Vector3(0, 0.09, -1.56)
    ];
    this.prismEdgeMats = [];
    for (let i = 0; i < 3; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = a.distanceTo(b);
      const edgeMat = new THREE2.MeshStandardMaterial({
        color: 16777215,
        emissive: 58879,
        emissiveIntensity: 1.4,
        roughness: 0.14
      });
      const bar = new THREE2.Mesh(new THREE2.BoxGeometry(len, 0.05, 0.065), edgeMat);
      bar.position.copy(a).add(b).multiplyScalar(0.5);
      bar.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      this.prismGroup.add(bar);
      this.prismEdgeMats.push(edgeMat);
    }
    this.prismLightGroup = new THREE2.Group();
    this.prismLightGroup.visible = false;
    const rayCanvas = document.createElement("canvas");
    rayCanvas.width = 256;
    rayCanvas.height = 64;
    const rctx = rayCanvas.getContext("2d");
    const rxGrad = rctx.createLinearGradient(0, 0, 256, 0);
    rxGrad.addColorStop(0, "rgba(255, 255, 255, 0.0)");
    rxGrad.addColorStop(0.05, "rgba(255, 255, 255, 1.0)");
    rxGrad.addColorStop(0.55, "rgba(255, 255, 255, 0.82)");
    rxGrad.addColorStop(0.9, "rgba(255, 255, 255, 0.25)");
    rxGrad.addColorStop(1, "rgba(255, 255, 255, 0.0)");
    rctx.fillStyle = rxGrad;
    rctx.fillRect(0, 0, 256, 64);
    rctx.globalCompositeOperation = "destination-in";
    const ryGrad = rctx.createLinearGradient(0, 0, 0, 64);
    ryGrad.addColorStop(0, "rgba(255, 255, 255, 0.0)");
    ryGrad.addColorStop(0.24, "rgba(255, 255, 255, 0.88)");
    ryGrad.addColorStop(0.5, "rgba(255, 255, 255, 1.0)");
    ryGrad.addColorStop(0.76, "rgba(255, 255, 255, 0.88)");
    ryGrad.addColorStop(1, "rgba(255, 255, 255, 0.0)");
    rctx.fillStyle = ryGrad;
    rctx.fillRect(0, 0, 256, 64);
    const rayTex = new THREE2.CanvasTexture(rayCanvas);
    rayTex.colorSpace = THREE2.SRGBColorSpace;
    const haloCanvas = document.createElement("canvas");
    haloCanvas.width = 256;
    haloCanvas.height = 256;
    const hctx = haloCanvas.getContext("2d");
    const hGrad = hctx.createRadialGradient(128, 128, 14, 128, 128, 124);
    hGrad.addColorStop(0, "rgba(0, 229, 255, 0.72)");
    hGrad.addColorStop(0.45, "rgba(255, 46, 147, 0.44)");
    hGrad.addColorStop(0.78, "rgba(124, 77, 255, 0.18)");
    hGrad.addColorStop(1, "rgba(124, 77, 255, 0.0)");
    hctx.fillStyle = hGrad;
    hctx.fillRect(0, 0, 256, 256);
    const haloTex = new THREE2.CanvasTexture(haloCanvas);
    haloTex.colorSpace = THREE2.SRGBColorSpace;
    this.prismHaloMat = new THREE2.MeshBasicMaterial({
      map: haloTex,
      color: 16777215,
      transparent: true,
      opacity: 0,
      blending: THREE2.AdditiveBlending,
      depthWrite: false
    });
    const haloMesh = new THREE2.Mesh(new THREE2.PlaneGeometry(4.6, 4.6), this.prismHaloMat);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.set(0, 0.042, 0.06);
    this.prismLightGroup.add(haloMesh);
    this.prismInBeamMat = new THREE2.MeshBasicMaterial({
      map: rayTex,
      color: 16777215,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE2.DoubleSide
    });
    const inLen = 4.45;
    const inGeo = new THREE2.PlaneGeometry(inLen, 0.34);
    inGeo.rotateX(-Math.PI / 2);
    inGeo.translate(inLen * 0.5, 0, 0);
    const inBeam = new THREE2.Mesh(inGeo, this.prismInBeamMat);
    inBeam.position.set(-0.56, 0.064, -0.02);
    inBeam.rotation.y = Math.PI + 0.19;
    this.prismLightGroup.add(inBeam);
    this.prismSpectrumRays = [];
    const spectrumDefs = [
      { hex: 16717636, hue: 0.98, angle: 0.52 },
      { hex: 16743168, hue: 0.08, angle: 0.35 },
      { hex: 16765952, hue: 0.14, angle: 0.18 },
      { hex: 3800852, hue: 0.33, angle: 0.01 },
      { hex: 58879, hue: 0.52, angle: -0.16 },
      { hex: 2718207, hue: 0.61, angle: -0.33 },
      { hex: 13959417, hue: 0.82, angle: -0.5 }
    ];
    for (let i = 0; i < spectrumDefs.length; i++) {
      const def = spectrumDefs[i];
      const rayLen = 4.75;
      const rayGeo = new THREE2.PlaneGeometry(rayLen, 0.36);
      rayGeo.rotateX(-Math.PI / 2);
      rayGeo.translate(rayLen * 0.5, 0, 0);
      const mat = new THREE2.MeshBasicMaterial({
        map: rayTex,
        color: def.hex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE2.DoubleSide
      });
      const mesh = new THREE2.Mesh(rayGeo, mat);
      mesh.position.set(0.46, 0.058 + i * 1e-3, -0.22 + i * 0.075);
      mesh.rotation.y = def.angle;
      this.prismLightGroup.add(mesh);
      this.prismSpectrumRays.push({ mesh, mat, baseHue: def.hue, idx: i });
    }
    this.prismCausticRays = [];
    for (let i = 0; i < 6; i++) {
      const baseAngle = i / 6 * Math.PI * 2;
      const cLen = 3;
      const cGeo = new THREE2.PlaneGeometry(cLen, 0.24);
      cGeo.rotateX(-Math.PI / 2);
      cGeo.translate(cLen * 0.5, 0, 0);
      const mat = new THREE2.MeshBasicMaterial({
        map: rayTex,
        color: new THREE2.Color().setHSL(i / 6, 0.98, 0.56),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE2.DoubleSide
      });
      const mesh = new THREE2.Mesh(cGeo, mat);
      mesh.position.set(0, 0.052, 0.02);
      mesh.rotation.y = baseAngle;
      this.prismLightGroup.add(mesh);
      this.prismCausticRays.push({ mesh, mat, baseAngle, idx: i });
    }
    this.prismGroup.add(this.prismLightGroup);
    this.prismPointLight = new THREE2.PointLight(16777215, 0, 11.5, 1.55);
    this.prismPointLight.position.set(0, 0.85, 0);
    this.prismGroup.add(this.prismPointLight);
    this.prismMultCanvas = document.createElement("canvas");
    this.prismMultCanvas.width = 256;
    this.prismMultCanvas.height = 160;
    this.prismMultCtx = this.prismMultCanvas.getContext("2d");
    this.prismMultTex = new THREE2.CanvasTexture(this.prismMultCanvas);
    this.prismMultTex.colorSpace = THREE2.SRGBColorSpace;
    const badge = new THREE2.Mesh(
      new THREE2.PlaneGeometry(1.7, 1.05),
      new THREE2.MeshBasicMaterial({ map: this.prismMultTex, transparent: true, depthWrite: false })
    );
    badge.rotation.x = -Math.PI / 2;
    badge.position.set(0, 0.12, 0.18);
    this.prismGroup.add(badge);
    this.tableGroup.add(this.prismGroup);
  }
  buildLockIndicators() {
    this.lockGemMats = [];
    this.lockRingMats = [];
    const xs = [196, 250, 304];
    const py = 434;
    const colors = [58879, 16765952, 3800852];
    for (let i = 0; i < 3; i++) {
      const gx = wx(xs[i]);
      const gz = wz(py);
      const tex = makeTextTexture(`L${i + 1}`, {
        size: 128,
        bg: "#0c1224",
        fg: "#ffffff",
        border: `#${colors[i].toString(16).padStart(6, "0")}`,
        fontSize: 58,
        circular: true
      });
      const gemMat = new THREE2.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE2.Color(colors[i]),
        emissiveIntensity: 0.28,
        roughness: 0.2
      });
      const gem = new THREE2.Mesh(new THREE2.CylinderGeometry(0.32, 0.34, 0.06, 8), gemMat);
      gem.position.set(gx, 0.035, gz);
      this.tableGroup.add(gem);
      const ringMat = new THREE2.MeshStandardMaterial({
        color: colors[i],
        emissive: colors[i],
        emissiveIntensity: 0.35,
        metalness: 0.55,
        roughness: 0.2
      });
      const ring = new THREE2.Mesh(new THREE2.TorusGeometry(0.36, 0.038, 10, 8), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(gx, 0.06, gz);
      this.tableGroup.add(ring);
      this.lockGemMats.push(gemMat);
      this.lockRingMats.push(ringMat);
    }
  }
  buildRollovers(engine) {
    this.rolloverVisuals = [];
    this.skillShotBeacons = [];
    for (const ro of engine.rollovers) {
      const rx = wx(ro.x);
      const rz = wz(ro.y);
      const rad = ro.radius * S;
      const tex = makeTextTexture(ro.letter, {
        size: 128,
        bg: "#0c1a14",
        fg: "#ffffff",
        border: "#39ff14",
        fontSize: 72,
        circular: true
      });
      const lensMat = new THREE2.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE2.Color(3800852),
        emissiveIntensity: 0.25,
        roughness: 0.2
      });
      const lens = new THREE2.Mesh(new THREE2.CylinderGeometry(rad, rad, 0.05, 24), lensMat);
      lens.position.set(rx, 0.03, rz);
      this.tableGroup.add(lens);
      const ringMat = new THREE2.MeshStandardMaterial({
        color: 3800852,
        emissive: 3800852,
        emissiveIntensity: 0.3,
        metalness: 0.6,
        roughness: 0.2
      });
      const ring = new THREE2.Mesh(new THREE2.TorusGeometry(rad + 0.02, 0.035, 10, 24), ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(rx, 0.05, rz);
      this.tableGroup.add(ring);
      const beaconMat = new THREE2.MeshStandardMaterial({
        color: 16765952,
        emissive: 16765952,
        emissiveIntensity: 1.2,
        transparent: true,
        opacity: 0.9,
        roughness: 0.15
      });
      const beacon = new THREE2.Mesh(new THREE2.OctahedronGeometry(0.24, 0), beaconMat);
      beacon.scale.set(0.85, 1.35, 0.85);
      beacon.position.set(rx, 0.95, rz);
      beacon.visible = false;
      this.tableGroup.add(beacon);
      this.rolloverVisuals.push({ lensMat, ringMat });
      this.skillShotBeacons.push({ mesh: beacon, mat: beaconMat, baseY: 0.95 });
    }
  }
  buildSpinner(engine) {
    const buildSingleSpinner = (sp, label, borderHex, emissiveHex) => {
      const sx = wx(sp.x);
      const sz = wz(sp.y);
      const halfW = sp.width * S * 0.5;
      const postGeo = new THREE2.CylinderGeometry(0.055, 0.065, 0.72, 12);
      for (const side of [-1, 1]) {
        const post = new THREE2.Mesh(postGeo, this.cabinetChromeMat);
        post.position.set(sx + side * halfW, 0.36, sz);
        post.castShadow = true;
        this.tableGroup.add(post);
      }
      const bar = new THREE2.Mesh(
        new THREE2.CylinderGeometry(0.035, 0.035, sp.width * S + 0.08, 10),
        this.cabinetChromeMat
      );
      bar.rotation.z = Math.PI / 2;
      bar.position.set(sx, 0.66, sz);
      this.tableGroup.add(bar);
      const tex = makeTextTexture(label, {
        size: 128,
        bg: "#141a32",
        fg: "#ffd400",
        border: borderHex,
        fontSize: 36
      });
      const mat = new THREE2.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: emissiveHex,
        emissiveIntensity: 0.75,
        metalness: 0.55,
        roughness: 0.2
      });
      const mesh = new THREE2.Mesh(new THREE2.BoxGeometry(sp.width * S * 0.84, 0.42, 0.05), mat);
      mesh.position.set(sx, 0.48, sz);
      mesh.castShadow = true;
      this.tableGroup.add(mesh);
      return { mesh, mat };
    };
    const left = buildSingleSpinner(engine.spinner, "SPIN", "#00e5ff", 58879);
    this.spinnerBladeMesh = left.mesh;
    this.spinnerBladeMat = left.mat;
    const right = buildSingleSpinner(engine.rightSpinner, "2X", "#ff2e93", 16723603);
    this.rightSpinnerBladeMesh = right.mesh;
    this.rightSpinnerBladeMat = right.mat;
  }
  buildBumpers(engine) {
    this.bumperVisuals = [];
    const chromeMat = new THREE2.MeshStandardMaterial({ color: 15857145, metalness: 0.92, roughness: 0.14 });
    const diagramKinds = ["prism", "wave", "diamond"];
    for (let i = 0; i < engine.bumpers.length; i++) {
      const bm = engine.bumpers[i];
      const group = new THREE2.Group();
      group.position.set(wx(bm.x), 0, wz(bm.y));
      const r = bm.radius * S;
      const col = new THREE2.Color().setHSL(bm.hue / 360, 1, 0.56);
      const skirtMat = new THREE2.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.2
      });
      const skirt = new THREE2.Mesh(new THREE2.CylinderGeometry(r * 1.08, r * 1.15, 0.14, 24), skirtMat);
      skirt.position.y = 0.07;
      skirt.castShadow = true;
      group.add(skirt);
      const stem = new THREE2.Mesh(new THREE2.CylinderGeometry(r * 0.66, r * 0.72, 0.44, 20), chromeMat);
      stem.position.y = 0.32;
      stem.castShadow = true;
      group.add(stem);
      const capTex = makePrismaticBumperArtTexture(bm.label, `#${col.getHexString()}`, diagramKinds[i % diagramKinds.length]);
      const capMat = new THREE2.MeshStandardMaterial({
        map: capTex,
        emissiveMap: capTex,
        emissive: 16777215,
        emissiveIntensity: 0.82,
        roughness: 0.18,
        metalness: 0.18
      });
      const cap = new THREE2.Mesh(new THREE2.CylinderGeometry(r * 0.98, r * 1.12, 0.24, 24), capMat);
      cap.position.y = 0.62;
      cap.castShadow = true;
      group.add(cap);
      const crown = new THREE2.Mesh(new THREE2.TorusGeometry(r * 0.96, 0.04, 10, 24), chromeMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 0.73;
      group.add(crown);
      const light = new THREE2.PointLight(col.getHex(), 2.5, 4.2, 1.8);
      light.position.y = 1.05;
      group.add(light);
      this.tableGroup.add(group);
      this.bumperVisuals.push({ group, capMat, skirtMat, light });
    }
  }
  buildPopTargets(engine) {
    this.popTargetVisuals = [];
    for (const pt of engine.popTargets) {
      const group = new THREE2.Group();
      group.position.set(wx(pt.x), 0, wz(pt.y));
      const r = pt.radius * S;
      const col = new THREE2.Color().setHSL(pt.hue / 360, 0.98, 0.56);
      const socket = new THREE2.Mesh(new THREE2.TorusGeometry(r * 1.06, 0.036, 10, 18), this.cabinetChromeMat);
      socket.rotation.x = Math.PI / 2;
      socket.position.y = 0.025;
      group.add(socket);
      const ringMat = new THREE2.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.85,
        roughness: 0.2
      });
      const baseRing = new THREE2.Mesh(new THREE2.TorusGeometry(r * 0.86, 0.024, 8, 18), ringMat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.035;
      group.add(baseRing);
      const crystalGroup = new THREE2.Group();
      const crystalMat = new THREE2.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.75,
        roughness: 0.12,
        metalness: 0.32,
        transparent: true,
        opacity: 0.92
      });
      const body = new THREE2.Mesh(new THREE2.CylinderGeometry(r * 0.62, r * 0.84, 0.44, 6), crystalMat);
      body.position.y = 0.24;
      body.castShadow = true;
      crystalGroup.add(body);
      const tip = new THREE2.Mesh(new THREE2.ConeGeometry(r * 0.62, 0.24, 6), crystalMat);
      tip.position.y = 0.58;
      tip.castShadow = true;
      crystalGroup.add(tip);
      const edgeMat = new THREE2.LineBasicMaterial({ color: 16777215, transparent: true, opacity: 0.75 });
      const bodyEdges = new THREE2.LineSegments(new THREE2.EdgesGeometry(body.geometry), edgeMat);
      bodyEdges.position.copy(body.position);
      crystalGroup.add(bodyEdges);
      const haloMat = new THREE2.MeshBasicMaterial({
        color: 16765952,
        transparent: true,
        opacity: 0,
        blending: THREE2.AdditiveBlending,
        depthWrite: false
      });
      const halo = new THREE2.Mesh(new THREE2.TorusGeometry(r * 1.18, 0.032, 8, 20), haloMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.34;
      crystalGroup.add(halo);
      group.add(crystalGroup);
      this.tableGroup.add(group);
      this.popTargetVisuals.push({ group, crystalGroup, crystalMat, ringMat, haloMat, haloMesh: halo });
    }
  }
  buildSlingshots(engine) {
    this.slingshotVisuals = [];
    const chromeMat = new THREE2.MeshStandardMaterial({ color: 15857145, metalness: 0.94, roughness: 0.14 });
    const slingArtTex = makePrismaticSlingshotArtTexture();
    for (const sl of engine.slingshots) {
      const pts = [
        new THREE2.Vector2(wx(sl.ax), -wz(sl.ay)),
        new THREE2.Vector2(wx(sl.bx), -wz(sl.by)),
        new THREE2.Vector2(wx(sl.cx), -wz(sl.cy))
      ];
      const shape = new THREE2.Shape(pts);
      const capGeo = new THREE2.ExtrudeGeometry(shape, {
        depth: 0.36,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2
      });
      capGeo.rotateX(-Math.PI / 2);
      const capMat = new THREE2.MeshStandardMaterial({
        map: slingArtTex,
        emissiveMap: slingArtTex,
        color: 16777215,
        emissive: 16723603,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.88,
        roughness: 0.18
      });
      const capMesh = new THREE2.Mesh(capGeo, capMat);
      capMesh.position.y = 0.06;
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      this.tableGroup.add(capMesh);
      const ax = wx(sl.ax);
      const az = wz(sl.ay);
      const bx = wx(sl.bx);
      const bz = wz(sl.by);
      const len = Math.hypot(bx - ax, bz - az);
      const bandMat = new THREE2.MeshStandardMaterial({
        color: 16777215,
        emissive: 16723603,
        emissiveIntensity: 1.35,
        roughness: 0.25
      });
      const band = new THREE2.Mesh(new THREE2.BoxGeometry(len, 0.18, 0.1), bandMat);
      band.position.set((ax + bx) * 0.5, 0.24, (az + bz) * 0.5);
      band.rotation.y = -Math.atan2(bz - az, bx - ax);
      this.tableGroup.add(band);
      for (const [px, py] of [
        [sl.ax, sl.ay],
        [sl.bx, sl.by],
        [sl.cx, sl.cy]
      ]) {
        const post = new THREE2.Mesh(new THREE2.CylinderGeometry(0.11, 0.12, 0.54, 14), chromeMat);
        post.position.set(wx(px), 0.27, wz(py));
        post.castShadow = true;
        this.tableGroup.add(post);
      }
      this.slingshotVisuals.push({ capMat, bandMat });
    }
  }
  buildTargets(engine) {
    this.targetVisuals = [];
    for (const t of engine.targets) {
      const mx = wx((t.x1 + t.x2) * 0.5);
      const mz = wz((t.y1 + t.y2) * 0.5);
      const dx = wx(t.x2) - wx(t.x1);
      const dz = wz(t.y2) - wz(t.y1);
      const len = Math.max(0.42, Math.hypot(dx, dz));
      const col = new THREE2.Color().setHSL(t.hue / 360, 1, 0.58);
      const tex = makeTextTexture(t.letter, {
        size: 128,
        bg: "#14192e",
        fg: "#ffffff",
        border: `#${col.getHexString()}`,
        fontSize: 74
      });
      const hitFaceMat = new THREE2.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: col,
        emissiveIntensity: 0.55,
        roughness: 0.22,
        metalness: 0.15
      });
      const bodyMat = new THREE2.MeshStandardMaterial({
        color: 1975869,
        emissive: col,
        emissiveIntensity: 0.12,
        roughness: 0.34,
        metalness: 0.55
      });
      const topCapMat = new THREE2.MeshStandardMaterial({
        color: 13358561,
        emissive: col,
        emissiveIntensity: 0.08,
        roughness: 0.24,
        metalness: 0.72
      });
      const rotY = -Math.atan2(dz, dx);
      const plusZDotNormal = Math.sin(rotY) * t.nx + Math.cos(rotY) * t.ny;
      const faceMaterials = [
        bodyMat,
        bodyMat,
        topCapMat,
        bodyMat,
        plusZDotNormal >= 0 ? hitFaceMat : bodyMat,
        plusZDotNormal >= 0 ? bodyMat : hitFaceMat
      ];
      const h = t.isDrop ? 0.52 : 0.48;
      const mesh = new THREE2.Mesh(new THREE2.BoxGeometry(len, h, 0.14), faceMaterials);
      mesh.position.set(mx, h * 0.5, mz);
      mesh.rotation.y = rotY;
      mesh.castShadow = true;
      this.tableGroup.add(mesh);
      const ledX = mx + t.nx * 0.42;
      const floorTex = makeTextTexture(t.letter, {
        size: 128,
        bg: "#090d1a",
        fg: "#ffffff",
        border: `#${col.getHexString()}`,
        fontSize: 72,
        circular: true
      });
      const floorLedMat = new THREE2.MeshStandardMaterial({
        map: floorTex,
        emissiveMap: floorTex,
        emissive: col,
        emissiveIntensity: 0.3,
        roughness: 0.2
      });
      const floorLed = new THREE2.Mesh(new THREE2.CylinderGeometry(0.19, 0.19, 0.03, 18), floorLedMat);
      floorLed.position.set(ledX, 0.02, mz);
      this.tableGroup.add(floorLed);
      this.targetVisuals.push({ mesh, mat: hitFaceMat, baseY: h * 0.5, floorLedMat });
    }
  }
  buildTrapDoors(engine) {
    this.trapDoorVisuals = [];
    const steelFrameMat = new THREE2.MeshStandardMaterial({
      color: 3359061,
      metalness: 0.86,
      roughness: 0.28
    });
    const darkSteelMat = new THREE2.MeshStandardMaterial({
      color: 1449004,
      metalness: 0.82,
      roughness: 0.38
    });
    const basaltMat = new THREE2.MeshStandardMaterial({
      color: 1776939,
      metalness: 0.25,
      roughness: 0.82,
      flatShading: true
    });
    for (const td of engine.trapDoors) {
      const tx = wx(td.x);
      const tz = wz(td.y);
      const r = td.radius * S;
      const col = new THREE2.Color().setHSL(td.hue / 360, 1, 0.58);
      const pitMat = new THREE2.MeshBasicMaterial({ color: 263434 });
      const pit = new THREE2.Mesh(new THREE2.CircleGeometry(r * 0.96, 18), pitMat);
      pit.rotation.x = -Math.PI / 2;
      pit.position.set(tx, 0.022, tz);
      this.tableGroup.add(pit);
      const ringMat = new THREE2.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.85,
        metalness: 0.55,
        roughness: 0.22
      });
      const lidPivot = new THREE2.Group();
      lidPivot.position.set(tx, 0.06, tz - r);
      if (td.id === "underground_vault") {
        const collar = new THREE2.Mesh(new THREE2.CylinderGeometry(r * 1.12, r * 1.18, 0.07, 16, 1, true), steelFrameMat);
        collar.position.set(tx, 0.035, tz);
        this.tableGroup.add(collar);
        const bulkhead = new THREE2.Mesh(
          new THREE2.CylinderGeometry(r * 1.16, r * 1.24, 0.36, 12, 1, false, Math.PI * 0.72, Math.PI * 1.56),
          darkSteelMat
        );
        bulkhead.position.set(tx, 0.18, tz);
        bulkhead.castShadow = true;
        this.tableGroup.add(bulkhead);
        for (const sx of [-1, 1]) {
          const beacon = new THREE2.Mesh(new THREE2.CylinderGeometry(0.065, 0.075, 0.1, 10), ringMat);
          beacon.position.set(tx + sx * r * 0.96, 0.39, tz - r * 0.42);
          this.tableGroup.add(beacon);
        }
        const doorDisc = new THREE2.Mesh(new THREE2.CylinderGeometry(r * 0.95, r * 0.98, 0.09, 20), steelFrameMat);
        doorDisc.position.set(0, 0.02, r);
        doorDisc.castShadow = true;
        lidPivot.add(doorDisc);
        const rivetGeo = new THREE2.CylinderGeometry(0.026, 0.026, 0.03, 6);
        for (let k = 0; k < 8; k++) {
          const ang = k / 8 * Math.PI * 2;
          const rivet = new THREE2.Mesh(rivetGeo, this.cabinetChromeMat);
          rivet.position.set(Math.cos(ang) * r * 0.78, 0.072, r + Math.sin(ang) * r * 0.78);
          lidPivot.add(rivet);
        }
        const wheelGroup = new THREE2.Group();
        wheelGroup.position.set(0, 0.11, r);
        const wheelRim = new THREE2.Mesh(new THREE2.TorusGeometry(r * 0.44, 0.034, 8, 18), this.cabinetChromeMat);
        wheelRim.rotation.x = Math.PI / 2;
        wheelGroup.add(wheelRim);
        const hub = new THREE2.Mesh(new THREE2.CylinderGeometry(0.07, 0.08, 0.08, 12), ringMat);
        wheelGroup.add(hub);
        for (let s = 0; s < 4; s++) {
          const spoke = new THREE2.Mesh(new THREE2.CylinderGeometry(0.018, 0.018, r * 0.84, 6), this.cabinetChromeMat);
          spoke.rotation.z = Math.PI / 2;
          spoke.rotation.y = s * Math.PI / 4;
          wheelGroup.add(spoke);
        }
        lidPivot.add(wheelGroup);
        this.tableGroup.add(lidPivot);
        this.trapDoorVisuals.push({ lidPivot, ringMat, pitMat, currentAngle: 0, wheelGroup });
      } else {
        const crystalMats = [];
        const rockOffsets = [
          [-r * 0.96, 0.22, -r * 0.15, 0.24, 1.1],
          [-r * 0.74, 0.4, -r * 0.68, 0.28, 1.35],
          [-r * 0.28, 0.56, -r * 0.94, 0.28, 1.15],
          [r * 0.28, 0.56, -r * 0.94, 0.28, 1.15],
          [r * 0.74, 0.4, -r * 0.68, 0.28, 1.35],
          [r * 0.96, 0.22, -r * 0.15, 0.24, 1.1]
        ];
        for (const [ox, oy, oz, rad, sy] of rockOffsets) {
          const rock = new THREE2.Mesh(new THREE2.DodecahedronGeometry(rad, 0), basaltMat);
          rock.position.set(tx + ox, oy, tz + oz);
          rock.scale.set(1, sy, 0.92);
          rock.rotation.set(ox * 2.1, oz * 1.7, oy * 1.3);
          rock.castShadow = true;
          this.tableGroup.add(rock);
        }
        const shardConfigs = [
          [-r * 0.88, 0.36, -r * 0.38, 0.09, 0.36, -0.35, 286],
          [-r * 0.44, 0.64, -r * 0.88, 0.08, 0.34, -0.18, 192],
          [r * 0.44, 0.64, -r * 0.88, 0.08, 0.34, 0.18, 322],
          [r * 0.88, 0.36, -r * 0.38, 0.09, 0.36, 0.35, 272]
        ];
        for (const [ox, oy, oz, rad, sh, rz, hue] of shardConfigs) {
          const cCol = new THREE2.Color().setHSL(hue / 360, 0.95, 0.62);
          const cMat = new THREE2.MeshStandardMaterial({
            color: cCol,
            emissive: cCol,
            emissiveIntensity: 0.75,
            roughness: 0.14,
            metalness: 0.22,
            flatShading: true
          });
          crystalMats.push(cMat);
          const shard = new THREE2.Mesh(new THREE2.ConeGeometry(rad, sh, 5), cMat);
          shard.position.set(tx + ox, oy + sh * 0.35, tz + oz);
          shard.rotation.z = rz;
          shard.rotation.x = 0.22;
          shard.castShadow = true;
          this.tableGroup.add(shard);
        }
        const slab = new THREE2.Mesh(new THREE2.CylinderGeometry(r * 0.9, r * 0.95, 0.07, 7), basaltMat);
        slab.position.set(0, 0.015, r);
        slab.castShadow = true;
        lidPivot.add(slab);
        const vein = new THREE2.Mesh(new THREE2.OctahedronGeometry(0.11, 0), ringMat);
        vein.scale.set(1.4, 0.45, 0.9);
        vein.position.set(0, 0.06, r);
        lidPivot.add(vein);
        this.tableGroup.add(lidPivot);
        this.trapDoorVisuals.push({ lidPivot, ringMat, pitMat, currentAngle: 0, crystalMats });
      }
    }
  }
  buildPortals(engine) {
    this.portalVisuals = [];
    for (const pt of engine.portals) {
      const px = wx(pt.x);
      const pz = wz(pt.y);
      const r = pt.radius * S;
      const col = new THREE2.Color().setHSL(pt.hue / 360, 1, 0.58);
      const outerMat = new THREE2.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.1,
        roughness: 0.2,
        metalness: 0.6
      });
      const outerRing = new THREE2.Mesh(new THREE2.TorusGeometry(r, 0.055, 12, 28), outerMat);
      outerRing.rotation.x = Math.PI / 2;
      outerRing.position.set(px, 0.14, pz);
      this.tableGroup.add(outerRing);
      const innerRing = new THREE2.Mesh(
        new THREE2.TorusGeometry(r * 0.72, 0.032, 10, 6),
        new THREE2.MeshStandardMaterial({
          color: 16777215,
          emissive: col,
          emissiveIntensity: 1.6,
          roughness: 0.15
        })
      );
      innerRing.position.set(px, 0.34, pz);
      this.tableGroup.add(innerRing);
      const vortexMat = new THREE2.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.32,
        side: THREE2.DoubleSide
      });
      const vortexMesh = new THREE2.Mesh(new THREE2.CircleGeometry(r * 0.9, 24), vortexMat);
      vortexMesh.rotation.x = -Math.PI / 2;
      vortexMesh.position.set(px, 0.04, pz);
      this.tableGroup.add(vortexMesh);
      this.portalVisuals.push({ outerRing, innerRing, vortexMesh, outerMat, vortexMat });
    }
  }
  buildMagneticHold(engine) {
    const mh = engine.magneticHold;
    const px = wx(mh.x);
    const pz = wz(mh.y);
    const r = mh.radius * S;
    const group = new THREE2.Group();
    group.position.set(px, 0, pz);
    const chromeBezel = new THREE2.Mesh(
      new THREE2.TorusGeometry(r * 1.12, 0.052, 10, 28),
      this.cabinetChromeMat
    );
    chromeBezel.rotation.x = Math.PI / 2;
    chromeBezel.position.y = 0.06;
    group.add(chromeBezel);
    const coilPinMat = new THREE2.MeshStandardMaterial({
      color: 3718648,
      emissive: 58879,
      emissiveIntensity: 0.7,
      metalness: 0.85,
      roughness: 0.2
    });
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const pin = new THREE2.Mesh(new THREE2.CylinderGeometry(0.036, 0.045, 0.14, 8), coilPinMat);
      pin.position.set(Math.cos(a) * r * 1.14, 0.09, Math.sin(a) * r * 1.14);
      group.add(pin);
    }
    const coreMat = new THREE2.MeshBasicMaterial({
      color: 58879,
      transparent: true,
      opacity: 0.28,
      side: THREE2.DoubleSide
    });
    const coreDisc = new THREE2.Mesh(new THREE2.CircleGeometry(r * 1.02, 24), coreMat);
    coreDisc.rotation.x = -Math.PI / 2;
    coreDisc.position.y = 0.035;
    group.add(coreDisc);
    const outerMat = new THREE2.MeshStandardMaterial({
      color: 58879,
      emissive: 58879,
      emissiveIntensity: 1,
      roughness: 0.18,
      metalness: 0.4
    });
    const outerRing = new THREE2.Mesh(new THREE2.TorusGeometry(r * 1.25, 0.026, 10, 32), outerMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.12;
    group.add(outerRing);
    const midMat = new THREE2.MeshStandardMaterial({
      color: 11032055,
      emissive: 11032055,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.35
    });
    const midRing = new THREE2.Mesh(new THREE2.TorusGeometry(r * 0.86, 0.024, 10, 24), midMat);
    midRing.position.y = 0.22;
    group.add(midRing);
    const innerMat = new THREE2.MeshStandardMaterial({
      color: 16777215,
      emissive: 62932,
      emissiveIntensity: 1.4,
      roughness: 0.15
    });
    const innerRing = new THREE2.Mesh(new THREE2.TorusGeometry(r * 0.56, 0.02, 8, 6), innerMat);
    innerRing.position.y = 0.3;
    group.add(innerRing);
    const light = new THREE2.PointLight(58879, 1.4, 5.5, 1.7);
    light.position.set(0, 0.8, 0);
    group.add(light);
    this.tableGroup.add(group);
    this.magneticHoldVisual = {
      outerRing,
      midRing,
      innerRing,
      coreDisc,
      outerMat,
      midMat,
      innerMat,
      coreMat,
      light
    };
  }
  buildRamps(engine) {
    this.rampVisuals = [];
    const postMat = new THREE2.MeshStandardMaterial({ color: 13358561, metalness: 0.9, roughness: 0.2 });
    engine.ramps.forEach((ramp, idx) => {
      const peakHeight = RAMP_PEAK_HEIGHTS[idx] ?? 1.65;
      const col = new THREE2.Color().setHSL(ramp.hue / 360, 1, 0.58);
      const ctrlPts = [];
      const n = ramp.points.length;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const p = ramp.points[i];
        ctrlPts.push(new THREE2.Vector3(wx(p.x), rampElevation(t, peakHeight), wz(p.y)));
      }
      const curve = new THREE2.CatmullRomCurve3(ctrlPts, false, "centripetal", 0.5);
      const segs = 64;
      const halfW = 0.28;
      const leftRailPts = [];
      const rightRailPts = [];
      const bedPositions = [];
      const bedIndices = [];
      const up = new THREE2.Vector3(0, 1, 0);
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const pos = curve.getPoint(t);
        const tan = curve.getTangent(t).normalize();
        const side = new THREE2.Vector3().crossVectors(up, tan);
        if (side.lengthSq() < 1e-3) side.set(1, 0, 0);
        side.normalize();
        const lp = pos.clone().addScaledVector(side, halfW);
        const rp = pos.clone().addScaledVector(side, -halfW);
        bedPositions.push(lp.x, lp.y, lp.z, rp.x, rp.y, rp.z);
        leftRailPts.push(lp.clone().add(new THREE2.Vector3(0, 0.14, 0)));
        rightRailPts.push(rp.clone().add(new THREE2.Vector3(0, 0.14, 0)));
        if (i < segs) {
          const base = i * 2;
          bedIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
        if (i > 4 && i < segs - 4 && i % 14 === 0 && pos.y > 0.35) {
          const post = new THREE2.Mesh(new THREE2.CylinderGeometry(0.04, 0.055, pos.y, 10), postMat);
          post.position.set(pos.x, pos.y * 0.5, pos.z);
          post.castShadow = true;
          this.tableGroup.add(post);
        }
      }
      const bedGeo = new THREE2.BufferGeometry();
      bedGeo.setAttribute("position", new THREE2.Float32BufferAttribute(bedPositions, 3));
      bedGeo.setIndex(bedIndices);
      bedGeo.computeVertexNormals();
      const bedMat = new THREE2.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.28,
        roughness: 0.18,
        metalness: 0.2,
        side: THREE2.DoubleSide
      });
      const bedMesh = new THREE2.Mesh(bedGeo, bedMat);
      this.tableGroup.add(bedMesh);
      const railMat = new THREE2.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.65,
        metalness: 0.72,
        roughness: 0.22
      });
      const leftRailCurve = new THREE2.CatmullRomCurve3(leftRailPts);
      const rightRailCurve = new THREE2.CatmullRomCurve3(rightRailPts);
      const leftRailMesh = new THREE2.Mesh(new THREE2.TubeGeometry(leftRailCurve, 56, 0.042, 8, false), railMat);
      const rightRailMesh = new THREE2.Mesh(new THREE2.TubeGeometry(rightRailCurve, 56, 0.042, 8, false), railMat);
      leftRailMesh.castShadow = true;
      rightRailMesh.castShadow = true;
      this.tableGroup.add(leftRailMesh);
      this.tableGroup.add(rightRailMesh);
      const chaseLeds = [];
      const tieGeo = new THREE2.CylinderGeometry(0.018, 0.018, halfW * 2.08, 6);
      const ledNodeGeo = new THREE2.SphereGeometry(0.052, 8, 8);
      for (let i = 4; i < segs - 2; i += 6) {
        const t = i / segs;
        const pos = curve.getPoint(t);
        const tan = curve.getTangent(t).normalize();
        const side = new THREE2.Vector3().crossVectors(up, tan);
        if (side.lengthSq() < 1e-3) side.set(1, 0, 0);
        side.normalize();
        const tie = new THREE2.Mesh(tieGeo, postMat);
        tie.position.copy(pos).add(new THREE2.Vector3(0, -0.02, 0));
        tie.quaternion.setFromUnitVectors(new THREE2.Vector3(0, 1, 0), side);
        this.tableGroup.add(tie);
        if (i % 12 === 4) {
          const ledMat = new THREE2.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.9,
            roughness: 0.2
          });
          const led = new THREE2.Mesh(ledNodeGeo, ledMat);
          led.position.copy(pos).addScaledVector(side, halfW + 0.06).add(new THREE2.Vector3(0, 0.17, 0));
          this.tableGroup.add(led);
          chaseLeds.push(ledMat);
        }
      }
      const archMat = new THREE2.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.95,
        roughness: 0.22
      });
      const arch = new THREE2.Mesh(new THREE2.TorusGeometry(0.42, 0.05, 10, 20, Math.PI), archMat);
      arch.position.set(wx(ramp.entry.x), 0.12, wz(ramp.entry.y));
      this.tableGroup.add(arch);
      this.rampVisuals.push({ bedMat, railMats: [railMat], archMat, chaseLeds, peakHeight });
    });
  }
  buildFlippers(engine) {
    this.flipperGroups = [];
    this.flipperBodyMats = [];
    this.flipperStripeMats = [];
    const chromeMat = new THREE2.MeshStandardMaterial({ color: 11582932, metalness: 0.9, roughness: 0.2 });
    for (const fl of engine.flippers) {
      const group = new THREE2.Group();
      group.position.set(wx(fl.pivot.x), 0.04, wz(fl.pivot.y));
      const len = fl.length * S;
      const r0 = fl.baseRadius * S;
      const r1 = fl.tipRadius * S;
      const shape = new THREE2.Shape();
      shape.absarc(0, 0, r0, Math.PI * 0.5, Math.PI * 1.5, false);
      shape.lineTo(len, -r1);
      shape.absarc(len, 0, r1, -Math.PI * 0.5, Math.PI * 0.5, false);
      shape.closePath();
      const bodyGeo = new THREE2.ExtrudeGeometry(shape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2
      });
      bodyGeo.rotateX(-Math.PI / 2);
      const accentHex = fl.side === "left" ? 58879 : 16723603;
      const bodyMat = new THREE2.MeshStandardMaterial({
        color: 14412542,
        emissive: accentHex,
        emissiveIntensity: 0.34,
        roughness: 0.25,
        metalness: 0.42
      });
      const bat = new THREE2.Mesh(bodyGeo, bodyMat);
      bat.castShadow = true;
      bat.receiveShadow = true;
      group.add(bat);
      const stripeMat = new THREE2.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.15,
        roughness: 0.22
      });
      const stripe = new THREE2.Mesh(new THREE2.BoxGeometry(len * 0.78, 0.06, r0 * 0.65), stripeMat);
      stripe.position.set(len * 0.44, 0.37, 0);
      group.add(stripe);
      const cap = new THREE2.Mesh(new THREE2.CylinderGeometry(r0 * 0.52, r0 * 0.52, 0.44, 16), chromeMat);
      cap.position.y = 0.2;
      group.add(cap);
      this.tableGroup.add(group);
      this.flipperGroups.push(group);
      this.flipperBodyMats.push(bodyMat);
      this.flipperStripeMats.push(stripeMat);
    }
  }
  buildSideLanePosts(engine) {
    this.sideLanePostVisuals = [];
    const chromeMat = new THREE2.MeshStandardMaterial({
      color: 14870768,
      metalness: 0.92,
      roughness: 0.16
    });
    for (const post of engine.sideLanePosts) {
      const px = wx(post.x);
      const pz = wz(post.y);
      const r = post.radius * S;
      const baseLedMat = new THREE2.MeshStandardMaterial({
        color: 3800852,
        emissive: 3800852,
        emissiveIntensity: 1,
        roughness: 0.25,
        metalness: 0.4
      });
      const baseRing = new THREE2.Mesh(new THREE2.TorusGeometry(r * 1.05, 0.04, 10, 22), baseLedMat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.set(px, 0.04, pz);
      this.tableGroup.add(baseRing);
      const hole = new THREE2.Mesh(
        new THREE2.CircleGeometry(r * 0.95, 18),
        new THREE2.MeshBasicMaterial({ color: 329486 })
      );
      hole.rotation.x = -Math.PI / 2;
      hole.position.set(px, 0.025, pz);
      this.tableGroup.add(hole);
      const postGroup = new THREE2.Group();
      postGroup.position.set(px, 0, pz);
      const shaft = new THREE2.Mesh(new THREE2.CylinderGeometry(r * 0.65, r * 0.72, 0.42, 16), chromeMat);
      shaft.position.y = 0.21;
      shaft.castShadow = true;
      postGroup.add(shaft);
      const ringMat = new THREE2.MeshStandardMaterial({
        color: 3800852,
        emissive: 3800852,
        emissiveIntensity: 1.15,
        roughness: 0.22,
        metalness: 0.2
      });
      const rubberRing = new THREE2.Mesh(new THREE2.TorusGeometry(r * 0.85, 0.075, 10, 20), ringMat);
      rubberRing.rotation.x = Math.PI / 2;
      rubberRing.position.y = 0.24;
      postGroup.add(rubberRing);
      const capMat = new THREE2.MeshStandardMaterial({
        color: 16771696,
        emissive: 3800852,
        emissiveIntensity: 1.1,
        roughness: 0.18,
        metalness: 0.35
      });
      const cap = new THREE2.Mesh(new THREE2.SphereGeometry(r * 0.74, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
      cap.position.y = 0.4;
      postGroup.add(cap);
      this.tableGroup.add(postGroup);
      this.sideLanePostVisuals.push({ postGroup, capMat, ringMat, baseLedMat });
    }
  }
  buildBallAndEffects() {
    const ballGeo = new THREE2.SphereGeometry(0.24, 32, 32);
    const shadowGeo = new THREE2.CircleGeometry(0.26, 20);
    const trailGeo = new THREE2.SphereGeometry(0.085, 8, 8);
    this.ballRigs = [];
    this.ballTrailMeshes = [];
    for (let bIdx = 0; bIdx < 4; bIdx++) {
      const group = new THREE2.Group();
      const coreMat = new THREE2.MeshPhysicalMaterial({
        color: 15397112,
        emissive: 0,
        emissiveIntensity: 0,
        metalness: 0.96,
        roughness: 0.08,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.65
      });
      const coreMesh = new THREE2.Mesh(ballGeo, coreMat);
      coreMesh.castShadow = true;
      coreMesh.receiveShadow = false;
      group.add(coreMesh);
      group.visible = bIdx === 0;
      this.tableGroup.add(group);
      const shadowDisc = new THREE2.Mesh(
        shadowGeo,
        new THREE2.MeshBasicMaterial({
          color: 66054,
          transparent: true,
          opacity: 0.54,
          depthWrite: false
        })
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.032;
      shadowDisc.visible = bIdx === 0;
      this.tableGroup.add(shadowDisc);
      this.ballRigs.push({
        group,
        coreMesh,
        coreMat,
        shadowDisc
      });
      const trails = [];
      for (let i = 0; i < 12; i++) {
        const tm = new THREE2.Mesh(
          trailGeo,
          new THREE2.MeshBasicMaterial({ color: 14214904, transparent: true, opacity: 0.24, depthWrite: false })
        );
        tm.visible = false;
        this.tableGroup.add(tm);
        trails.push(tm);
      }
      this.ballTrailMeshes.push(trails);
    }
    const swGeo = new THREE2.TorusGeometry(1, 0.045, 8, 28);
    for (let i = 0; i < 12; i++) {
      const m = new THREE2.Mesh(
        swGeo,
        new THREE2.MeshBasicMaterial({ color: 16777215, transparent: true, opacity: 0.8 })
      );
      m.rotation.x = Math.PI / 2;
      m.visible = false;
      this.tableGroup.add(m);
      this.shockwavePool.push(m);
    }
    const sparkGeo = new THREE2.OctahedronGeometry(0.058, 0);
    for (let i = 0; i < 96; i++) {
      const m = new THREE2.Mesh(
        sparkGeo,
        new THREE2.MeshBasicMaterial({
          color: 16777215,
          transparent: true,
          opacity: 0.85,
          depthWrite: false
        })
      );
      m.visible = false;
      this.tableGroup.add(m);
      this.sparkPool.push(m);
    }
    const meteorCoreGeo = new THREE2.OctahedronGeometry(0.32, 0);
    const meteorHaloGeo = new THREE2.TorusGeometry(0.42, 0.04, 8, 18);
    const meteorTailGeo = new THREE2.ConeGeometry(0.18, 1.05, 8);
    this.meteorPool = [];
    for (let i = 0; i < 8; i++) {
      const group = new THREE2.Group();
      const coreMat = new THREE2.MeshStandardMaterial({
        color: 16777215,
        emissive: 62932,
        emissiveIntensity: 1.4,
        roughness: 0.14,
        metalness: 0.35
      });
      const core = new THREE2.Mesh(meteorCoreGeo, coreMat);
      core.castShadow = true;
      group.add(core);
      const haloMat = new THREE2.MeshBasicMaterial({
        color: 62932,
        transparent: true,
        opacity: 0.72
      });
      const halo = new THREE2.Mesh(meteorHaloGeo, haloMat);
      halo.rotation.x = Math.PI / 2;
      group.add(halo);
      const tailMat = new THREE2.MeshBasicMaterial({
        color: 16723603,
        transparent: true,
        opacity: 0.45
      });
      const tail = new THREE2.Mesh(meteorTailGeo, tailMat);
      tail.rotation.x = -Math.PI / 2;
      tail.position.set(0, 0.08, -0.62);
      group.add(tail);
      group.visible = false;
      this.tableGroup.add(group);
      this.meteorPool.push({ group, core, coreMat, haloMat, tailMat });
    }
  }
  resize(width, height) {
    const w = Math.max(100, Math.floor(width));
    const h = Math.max(100, Math.floor(height));
    this.viewW = w;
    this.viewH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.hudCanvas.width = Math.round(w * dpr);
    this.hudCanvas.height = Math.round(h * dpr);
    this.hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  cycleCameraMode() {
    const order = ["arcade", "low", "high"];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    return this.cameraMode;
  }
  startArrivalIntro(engineTime) {
    this.arrivalIntroStartTime = engineTime;
  }
  updateCamera(engine) {
    const aspect = this.viewW / Math.max(1, this.viewH);
    const portraitScale = aspect < 0.86 ? Math.min(1.62, 0.86 / Math.max(0.45, aspect)) : 1;
    let baseY = 18.8;
    let baseZ = 23.4;
    let lookY = 2.65;
    let lookZ = -1.65;
    let fov = 48;
    if (this.cameraMode === "low") {
      baseY = 14.2;
      baseZ = 24;
      lookY = 2.85;
      lookZ = -2.1;
      fov = 47;
    } else if (this.cameraMode === "high") {
      baseY = 23.5;
      baseZ = 16.5;
      lookY = 1.1;
      lookZ = -0.9;
      fov = 46;
    }
    if (Math.abs(this.camera.fov - fov) > 0.1) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
    const shakeX = engine.shakeX * 0.042;
    const shakeY = engine.shakeY * 0.042;
    const targetPosY = baseY * portraitScale + shakeY;
    const targetPosZ = baseZ * portraitScale + engine.cabinetRecoilZ * 0.45;
    this.tableGroup.position.set(
      engine.shakeX * 0.014,
      engine.shakeY * 8e-3,
      engine.cabinetRecoilZ
    );
    const INTRO_DURATION = 2.6;
    if (engine.screen === "playing" && this.arrivalIntroStartTime >= 0) {
      const elapsed = engine.time - this.arrivalIntroStartTime;
      if (elapsed >= 0 && elapsed < INTRO_DURATION) {
        const smoothstep = (u) => {
          const c = Math.max(0, Math.min(1, u));
          return c * c * (3 - 2 * c);
        };
        const plaqueZ = BOARD_H / 2 + 0.86;
        const closeY = 0.85;
        const closeZ = 15.8 * Math.max(1, portraitScale * 0.92);
        const startY = 5.4 * portraitScale;
        const startZ = 20.8 * portraitScale;
        let camY;
        let camZ;
        let curLookY;
        let curLookZ;
        let camX = shakeX;
        if (elapsed < 0.65) {
          const k = smoothstep(elapsed / 0.65);
          camY = startY + (closeY - startY) * k;
          camZ = startZ + (closeZ - startZ) * k;
          curLookY = 0.45 + (0.12 - 0.45) * k;
          curLookZ = plaqueZ;
        } else if (elapsed < 1.35) {
          const holdU = (elapsed - 0.65) / 0.7;
          camX += Math.sin(holdU * Math.PI) * 0.55;
          camY = closeY + Math.sin(holdU * Math.PI) * 0.12;
          camZ = closeZ - Math.sin(holdU * Math.PI) * 0.45;
          curLookY = 0.12;
          curLookZ = plaqueZ;
        } else {
          const k = smoothstep((elapsed - 1.35) / (INTRO_DURATION - 1.35));
          camY = closeY + (targetPosY - closeY) * k;
          camZ = closeZ + (targetPosZ - closeZ) * k;
          curLookY = 0.12 + (lookY - 0.12) * k;
          curLookZ = plaqueZ + (lookZ - plaqueZ) * k;
        }
        this.camera.position.set(camX, camY, camZ);
        this.camera.lookAt(shakeX * 0.4, curLookY, curLookZ);
        return;
      } else if (elapsed >= INTRO_DURATION) {
        this.arrivalIntroStartTime = -1;
      }
    }
    this.camera.position.set(shakeX, targetPosY, targetPosZ);
    this.camera.lookAt(shakeX * 0.4, lookY, lookZ);
    if (Math.abs(engine.shakeRoll) > 1e-4) {
      this.camera.rotation.z += engine.shakeRoll;
    }
  }
  syncArtworkTextures(engine) {
    if (this.currentBackglassId !== engine.remix.backglassId) {
      this.currentBackglassId = engine.remix.backglassId;
      this.applyArtIdToMaterialsIfActive(this.currentBackglassId);
    }
    if (this.currentCityId !== engine.remix.cityId) {
      this.currentCityId = engine.remix.cityId;
      this.applyArtIdToMaterialsIfActive(this.currentCityId);
      const cityArt = getArtById(this.currentCityId);
      this.accentOverheadLight.color.set(cityArt.accentColor);
    }
    if (this.currentArtStyleId !== engine.remix.artStyleId) {
      this.currentArtStyleId = engine.remix.artStyleId;
      const style = getArtStyleById(this.currentArtStyleId);
      this.backglassMat.color.set(style.tintHex);
      this.backglassMat.emissiveIntensity = Math.max(0.45, style.emissiveBoost + 0.35);
      this.backglassMat.needsUpdate = true;
      this.playfieldFloorMat.color.set(style.tintHex);
      this.playfieldFloorMat.emissiveIntensity = style.emissiveBoost;
      this.playfieldFloorMat.needsUpdate = true;
      this.artBladeLeftMat.color.set(style.tintHex);
      this.artBladeRightMat.color.set(style.tintHex);
      this.backdropMat.color.set(style.tintHex);
    }
  }
  refreshPlayfieldOverlay(engine) {
    const p = engine.activePlayer;
    const saverOn = engine.telemetry.ballSaverTimer > 0 && engine.screen === "playing" && engine.balls.length <= 1 && engine.telemetry.multiballMode === "none";
    const wizardOn = engine.telemetry.wizardModeActive;
    const prismWin = engine.telemetry.prismVictoryLit;
    const mouthOpen = engine.centerpiece.mouthOpen;
    const ebLit = p.ebLit;
    const mbMult = engine.telemetry.multiballMultiplier;
    const physMod = engine.activePhysicsModifier;
    const extraKey = `${engine.shotMultiplier}|${engine.rampsHitInCombo.size}|${engine.rampComboTimer > 0 ? 1 : 0}|${engine.twinSpinnerTimer > 0 ? 1 : 0}|${p.modesCompleted.length}`;
    const needsRedraw = this.lastOverlayGrid !== engine.remix.wireframeGrid || this.lastOverlayCity !== engine.remix.cityId || this.lastOverlayMult !== p.multiplier || this.lastOverlayMag !== p.magnetCharges || this.lastOverlaySaver !== saverOn || this.lastOverlayLocks !== p.locksLit || this.lastOverlayVaultRamps !== p.vaultRampHits || this.lastOverlayVaultOpen !== p.vaultOpen || this.lastOverlayMulti !== engine.telemetry.multiballMode || this.lastOverlayPrismatic !== engine.telemetry.prismaticSourceActive || this.lastOverlayWizard !== wizardOn || this.lastOverlayPrismWin !== prismWin || this.lastOverlaySkillShot !== engine.telemetry.skillShotActive || this.lastOverlaySkillLane !== engine.telemetry.skillShotLane || this.lastOverlayMode !== engine.activeModeId || this.lastOverlayMouthOpen !== mouthOpen || this.lastOverlayEbLit !== ebLit || this.lastOverlayMbMult !== mbMult || this.lastOverlayPhysMod !== physMod || this.lastOverlayExtraKey !== extraKey;
    if (!needsRedraw) return;
    this.lastOverlayGrid = engine.remix.wireframeGrid;
    this.lastOverlayCity = engine.remix.cityId;
    this.lastOverlayMult = p.multiplier;
    this.lastOverlayMag = p.magnetCharges;
    this.lastOverlaySaver = saverOn;
    this.lastOverlayLocks = p.locksLit;
    this.lastOverlayVaultRamps = p.vaultRampHits;
    this.lastOverlayVaultOpen = p.vaultOpen;
    this.lastOverlayMulti = engine.telemetry.multiballMode;
    this.lastOverlayPrismatic = engine.telemetry.prismaticSourceActive;
    this.lastOverlayWizard = wizardOn;
    this.lastOverlayPrismWin = prismWin;
    this.lastOverlaySkillShot = engine.telemetry.skillShotActive;
    this.lastOverlaySkillLane = engine.telemetry.skillShotLane;
    this.lastOverlayMode = engine.activeModeId;
    this.lastOverlayMouthOpen = mouthOpen;
    this.lastOverlayEbLit = ebLit;
    this.lastOverlayMbMult = mbMult;
    this.lastOverlayPhysMod = physMod;
    this.lastOverlayExtraKey = extraKey;
    const mode = getGameModeById(engine.activeModeId);
    const vaultReq = engine.getVaultRampsRequired();
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, TABLE_W, TABLE_H);
    if (wizardOn) {
      ctx.fillStyle = "rgba(10, 4, 26, 0.56)";
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);
      ctx.fillStyle = "rgba(0, 229, 255, 0.06)";
      for (let sy = 0; sy < TABLE_H; sy += 6) {
        ctx.fillRect(0, sy, TABLE_W, 2);
      }
      ctx.strokeStyle = "rgba(255, 46, 147, 0.48)";
      ctx.lineWidth = 1.8;
      for (let x = 20; x < PLUNGER_LEFT_WALL; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 36);
        ctx.lineTo(x, TABLE_H - 18);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(0, 229, 255, 0.42)";
      ctx.lineWidth = 1.6;
      for (let y = 56; y < TABLE_H; y += 32) {
        ctx.beginPath();
        ctx.moveTo(18, y);
        ctx.lineTo(PLUNGER_LEFT_WALL, y);
        ctx.stroke();
      }
    } else {
      const vig = ctx.createRadialGradient(255, 450, 140, 255, 450, 520);
      vig.addColorStop(0, "rgba(6, 8, 18, 0.05)");
      vig.addColorStop(1, "rgba(4, 6, 14, 0.36)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, TABLE_W, TABLE_H);
      if (engine.remix.wireframeGrid) {
        ctx.strokeStyle = engine.telemetry.prismaticSourceActive ? "rgba(255, 46, 147, 0.22)" : engine.activeModeId === "cyber_grid" ? "rgba(0, 245, 212, 0.24)" : "rgba(0, 229, 255, 0.12)";
        ctx.lineWidth = engine.activeModeId === "cyber_grid" ? 1.4 : 1;
        for (let x = 20; x < PLUNGER_LEFT_WALL; x += 36) {
          ctx.beginPath();
          ctx.moveTo(x, 40);
          ctx.lineTo(x, TABLE_H - 20);
          ctx.stroke();
        }
        for (let y = 60; y < TABLE_H; y += 36) {
          ctx.beginPath();
          ctx.moveTo(18, y);
          ctx.lineTo(PLUNGER_LEFT_WALL, y);
          ctx.stroke();
        }
      }
    }
    if (engine.telemetry.skillShotActive && engine.screen === "playing") {
      const targetRo = engine.rollovers[engine.telemetry.skillShotLane] || engine.rollovers[1];
      ctx.save();
      const sGrad = ctx.createRadialGradient(targetRo.x, 126, 4, targetRo.x, 126, 34);
      sGrad.addColorStop(0, "rgba(255, 212, 0, 0.36)");
      sGrad.addColorStop(1, "rgba(255, 212, 0, 0.0)");
      ctx.fillStyle = sGrad;
      ctx.fillRect(targetRo.x - 28, 92, 56, 68);
      ctx.font = "bold 12px Audiowide, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(4, 6, 16, 0.85)";
      ctx.strokeText("SKILL SHOT", targetRo.x, 82);
      ctx.fillStyle = "#ffd400";
      ctx.fillText("SKILL SHOT", targetRo.x, 82);
      ctx.restore();
    }
    if (mouthOpen) {
      const mx = engine.centerpiece.x;
      const my = engine.centerpiece.y + 66;
      const arrowCol = ebLit ? "#ffd400" : "#00e5ff";
      ctx.save();
      ctx.translate(mx, my);
      for (const dy of [0, 20]) {
        ctx.beginPath();
        ctx.moveTo(0, -18 + dy);
        ctx.lineTo(15, 0 + dy);
        ctx.lineTo(7, 0 + dy);
        ctx.lineTo(0, -9 + dy);
        ctx.lineTo(-7, 0 + dy);
        ctx.lineTo(-15, 0 + dy);
        ctx.closePath();
        ctx.fillStyle = arrowCol;
        ctx.fill();
      }
      ctx.font = "bold 11px Audiowide, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(4, 6, 16, 0.88)";
      const mouthTxt = ebLit ? "\u2605 EXTRA BALL \u2605" : "SHOOT MOUTH!";
      ctx.strokeText(mouthTxt, 0, 35);
      ctx.fillStyle = arrowCol;
      ctx.fillText(mouthTxt, 0, 35);
      ctx.restore();
    }
    const cx = 250;
    const cy = 530;
    ctx.beginPath();
    ctx.moveTo(18, cy + 48);
    ctx.lineTo(cx - 56, cy + 4);
    ctx.strokeStyle = wizardOn || engine.telemetry.prismaticSourceActive ? "rgba(255, 255, 255, 0.92)" : "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = wizardOn || engine.telemetry.prismaticSourceActive ? 6 : 4.5;
    ctx.stroke();
    const spectrum = ["#ff1744", "#ff7b00", "#ffd400", "#39ff14", "#00e5ff", "#7c4dff"];
    spectrum.forEach((col, i) => {
      const spread = (i - 2.5) * 16;
      ctx.beginPath();
      ctx.moveTo(cx + 28, cy - 6 + i * 3);
      ctx.lineTo(PLUNGER_LEFT_WALL, cy + spread * 2.4 + 20);
      ctx.lineTo(PLUNGER_LEFT_WALL, cy + spread * 2.4 + 34);
      ctx.lineTo(cx + 26, cy - 2 + i * 3);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.globalAlpha = wizardOn || engine.telemetry.prismaticSourceActive ? 0.42 : 0.24;
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.font = "bold 12px Audiowide, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lockBanner = ebLit ? "\u2605 EXTRA BALL: MOUTH! \u2605" : wizardOn ? `\u26A1 WIZARD ${mbMult}X \u26A1` : engine.telemetry.prismaticSourceActive ? `PRISMATIC SOURCE ${mbMult}X` : engine.balls.length >= 2 ? `${engine.balls.length}-BALL \u2022 ${mbMult}X MULT` : p.vaultOpen ? `VAULT OPEN \u2022 ${p.locksLit}/3` : `${mode.shortName} \u2022 RAMPS ${p.vaultRampHits}/${vaultReq}`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(4, 6, 16, 0.85)";
    ctx.strokeText(lockBanner, 250, 408);
    ctx.fillStyle = ebLit ? "#ffd400" : wizardOn ? "#ffd400" : p.vaultOpen ? "#39ff14" : "#ffffff";
    ctx.fillText(lockBanner, 250, 408);
    if (engine.shotMultiplier > 1 || engine.rampComboTimer > 0) {
      ctx.save();
      ctx.font = "bold 11px Audiowide, sans-serif";
      ctx.textAlign = "center";
      const multTxt = engine.shotMultiplier > 1 ? `\u2605 ${engine.shotMultiplier}X SHOT MULT \u2022 COMBO ${engine.rampsHitInCombo.size}/3 \u2605` : `RAMP CHAIN ${engine.rampsHitInCombo.size}/3 \u2022 KEEP SHOOTING!`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(4, 6, 16, 0.9)";
      ctx.strokeText(multTxt, 250, 428);
      ctx.fillStyle = engine.shotMultiplier >= 3 ? "#ff2e93" : "#ffd400";
      ctx.fillText(multTxt, 250, 428);
      ctx.restore();
    }
    const drawArrow = (ax, ay, color, label, rot = 0, lit = true) => {
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(rot);
      if (lit) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = lit ? color : "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(10, 4);
      ctx.lineTo(4, 4);
      ctx.lineTo(4, 10);
      ctx.lineTo(-4, 10);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.rotate(-rot);
      if (label) {
        ctx.font = "bold 9px ChakraPetch, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(4, 6, 16, 0.88)";
        ctx.strokeText(label, 0, 20);
        ctx.fillStyle = "#ffffff";
        ctx.fillText(label, 0, 20);
      }
      ctx.restore();
    };
    drawArrow(
      136,
      516,
      p.vaultOpen ? "#39ff14" : "#ff7b00",
      p.vaultOpen ? "LOCK!" : `VAULT ${p.vaultRampHits}/${vaultReq}`
    );
    drawArrow(364, 516, "#a855f7", "GROTTO");
    const rampLit = engine.activeModeId === "prism_rush" || engine.activeModeId === "vault_heist" || wizardOn;
    const spinLit = engine.activeModeId === "neon_overdrive" || engine.twinSpinnerTimer > 0 || wizardOn;
    drawArrow(102, 312, "#00e5ff", "X-RAMP", -0.22, rampLit || engine.ramps[0].flash > 0);
    drawArrow(326, 422, "#ffd400", "SPIRAL", 0.14, rampLit || engine.ramps[1].flash > 0);
    drawArrow(404, 300, "#ff2e93", "ORBIT", 0.24, rampLit || engine.ramps[2].flash > 0);
    drawArrow(92, 376, "#00f5d4", "SPIN", -0.15, spinLit || engine.spinner.flash > 0);
    drawArrow(416, 374, "#ff7b00", "2X SPIN", 0.15, spinLit || engine.rightSpinner.flash > 0);
    const mh = engine.magneticHold;
    const mhActive = mh.capturedBallId !== null;
    ctx.save();
    ctx.translate(mh.x, mh.y);
    ctx.beginPath();
    ctx.arc(0, 0, mh.fieldRadius, 0, Math.PI * 2);
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = mhActive ? "rgba(255, 212, 0, 0.78)" : "rgba(0, 229, 255, 0.42)";
    ctx.lineWidth = mhActive ? 2.4 : 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "bold 8.5px Audiowide, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(4, 6, 16, 0.9)";
    const mhText = mhActive ? "FLUX HOLD!" : "LORENTZ TRAP";
    ctx.strokeText(mhText, 0, mh.radius + 14);
    ctx.fillStyle = mhActive ? "#ffd400" : "#00e5ff";
    ctx.fillText(mhText, 0, mh.radius + 14);
    ctx.restore();
    const modeArcY = [656, 672, 682, 682, 672, 656];
    const modeArcX = [118, 170, 223, 277, 330, 382];
    for (let mi = 0; mi < GAME_MODES.length; mi++) {
      const m = GAME_MODES[mi];
      const mx = modeArcX[mi];
      const my = modeArcY[mi];
      const isAct = m.id === engine.activeModeId;
      const isDone = p.modesCompleted.includes(m.id);
      ctx.save();
      ctx.translate(mx, my);
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(15, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-15, 0);
      ctx.closePath();
      if (isAct || isDone) {
        ctx.shadowColor = isDone ? "#ffd400" : m.primaryColor;
        ctx.shadowBlur = isAct ? 14 : 8;
      }
      ctx.fillStyle = isAct ? m.primaryColor : isDone ? "rgba(255, 212, 0, 0.72)" : "rgba(10, 14, 28, 0.65)";
      ctx.fill();
      ctx.lineWidth = isAct ? 2.2 : 1.3;
      ctx.strokeStyle = isAct ? "#ffffff" : isDone ? "#ffd400" : m.primaryColor;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.font = "bold 7.5px Audiowide, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isAct ? "#05070e" : "#f8fafc";
      ctx.fillText(m.shortName.slice(0, 5), 0, 0.5);
      ctx.restore();
    }
    const drawInlaneInsert = (ix, iy, txt, col, lit) => {
      ctx.save();
      ctx.translate(ix, iy);
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fillStyle = lit ? col : "rgba(8, 12, 24, 0.55)";
      if (lit) {
        ctx.shadowColor = col;
        ctx.shadowBlur = 10;
      }
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = col;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.font = "bold 8px Audiowide, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = lit ? "#05070e" : col;
      ctx.fillText(txt, 0, 0.5);
      ctx.restore();
    };
    drawInlaneInsert(78, 726, `${engine.shotMultiplier}X`, "#00e5ff", engine.shotMultiplier > 1);
    drawInlaneInsert(422, 726, "SPEC", "#ff2e93", engine.rampComboTimer > 0 || wizardOn);
    ctx.restore();
    ctx.save();
    ctx.translate(250, 846);
    const hasMagnet = p.magnetCharges > 0;
    const activeColor = hasMagnet ? "#39ff14" : saverOn ? "#00e5ff" : "rgba(255,255,255,0.45)";
    if (hasMagnet || saverOn) {
      const dGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      dGrad.addColorStop(0, hasMagnet ? "rgba(57, 255, 20, 0.28)" : "rgba(0, 229, 255, 0.28)");
      dGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = dGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = "bold 11px ChakraPetch, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const drainTxt = hasMagnet ? `MAG x${p.magnetCharges}` : saverOn ? "SAVE" : "DRAIN";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(4, 6, 16, 0.85)";
    ctx.strokeText(drainTxt, 0, 0);
    ctx.fillStyle = activeColor;
    ctx.fillText(drainTxt, 0, 0);
    ctx.restore();
    this.overlayTex.needsUpdate = true;
    const modParams = engine.getPhysicsModParams();
    const mctx = this.prismMultCtx;
    mctx.clearRect(0, 0, 256, 160);
    mctx.fillStyle = ebLit ? "#ffd400" : wizardOn ? "#ffd400" : engine.telemetry.prismaticSourceActive ? "#ff2e93" : "#ffffff";
    mctx.font = "bold 60px Audiowide, sans-serif";
    mctx.textAlign = "center";
    mctx.textBaseline = "middle";
    const centerBig = ebLit ? "EXTRA!" : wizardOn ? `WIZ ${mbMult}X` : engine.balls.length >= 2 ? `${mbMult}X MB` : `${p.multiplier}X`;
    mctx.fillText(centerBig, 128, 64);
    mctx.fillStyle = physMod !== "none" ? modParams.color : wizardOn ? "#ff2e93" : mode.primaryColor;
    mctx.font = "bold 22px ChakraPetch, sans-serif";
    mctx.fillText(physMod !== "none" ? modParams.label : wizardOn ? "5X FRENZY" : mode.shortName, 128, 126);
    this.prismMultTex.needsUpdate = true;
  }
  refreshBackglassIndicators(engine) {
    const p = engine.activePlayer;
    const isPlaying = engine.screen === "playing";
    const isExtraBall = p.ball > MAX_BALLS_PER_GAME;
    const ebLit = p.ebLit;
    const ballsInPlay = engine.balls.length;
    const isMulti = ballsInPlay >= 2;
    const key = `${engine.screen}|${engine.activePlayerIndex}|${engine.playerCount}|${p.ball}|${p.maxBalls}|${p.extraBallsEarned}|${ebLit}|${p.locksLit}|${p.vaultOpen}|${ballsInPlay}|${engine.telemetry.multiballMode}`;
    if (key === this.lastBgIndicatorKey) return;
    this.lastBgIndicatorKey = key;
    const bctx = this.backglassBallCtx;
    bctx.clearRect(0, 0, 512, 176);
    const ballAccent = ebLit || isExtraBall ? "#ffd400" : "#00e5ff";
    bctx.textAlign = "center";
    bctx.textBaseline = "middle";
    bctx.font = "bold 68px Audiowide, sans-serif";
    const ballMainText = !isPlaying ? "BALL 1" : isExtraBall ? `EX BALL ${p.ball}` : `BALL ${Math.min(p.ball, p.maxBalls)}`;
    bctx.lineWidth = 9;
    bctx.strokeStyle = "rgba(4, 6, 16, 0.9)";
    bctx.strokeText(ballMainText, 256, 78);
    bctx.fillStyle = ebLit || isExtraBall ? "#ffe866" : "#ffffff";
    bctx.fillText(ballMainText, 256, 78);
    const totalPips = Math.min(5, Math.max(3, p.maxBalls));
    const pipSpacing = 44;
    const pipStartX = 256 - (totalPips - 1) * pipSpacing * 0.5;
    for (let i = 0; i < totalPips; i++) {
      const px = pipStartX + i * pipSpacing;
      const py = 138;
      const isCurrent = isPlaying && i + 1 === p.ball;
      const isPlayed = isPlaying && i + 1 < p.ball;
      bctx.beginPath();
      bctx.arc(px, py, isCurrent ? 11 : 8, 0, Math.PI * 2);
      bctx.fillStyle = isCurrent ? ballAccent : isPlayed ? "rgba(0, 229, 255, 0.45)" : "rgba(148, 163, 184, 0.35)";
      bctx.fill();
      bctx.strokeStyle = isCurrent ? "#ffffff" : "rgba(255,255,255,0.45)";
      bctx.lineWidth = isCurrent ? 2.5 : 1.5;
      bctx.stroke();
    }
    this.backglassBallTex.needsUpdate = true;
    const lctx = this.backglassLockCtx;
    lctx.clearRect(0, 0, 512, 176);
    lctx.textAlign = "center";
    lctx.textBaseline = "middle";
    lctx.font = "bold 60px Audiowide, sans-serif";
    const lockMainText = isMulti ? `${ballsInPlay}-BALL MB` : `LOCKS: ${p.locksLit}/3`;
    lctx.lineWidth = 9;
    lctx.strokeStyle = "rgba(4, 6, 16, 0.9)";
    lctx.strokeText(lockMainText, 256, 78);
    lctx.fillStyle = isMulti ? "#ffea70" : p.locksLit > 0 ? "#ffd400" : "#ffffff";
    lctx.fillText(lockMainText, 256, 78);
    const segW = 92;
    const segGap = 18;
    const segStartX = 256 - (segW * 3 + segGap * 2) * 0.5;
    const segColors = ["#00e5ff", "#ffd400", "#ff2e93"];
    for (let i = 0; i < 3; i++) {
      const sx = segStartX + i * (segW + segGap);
      const lit = isMulti || i < p.locksLit;
      lctx.fillStyle = lit ? segColors[i] : "rgba(148, 163, 184, 0.2)";
      lctx.fillRect(sx, 134, segW, 18);
      lctx.strokeStyle = lit ? "#ffffff" : "rgba(255,255,255,0.32)";
      lctx.lineWidth = 2;
      lctx.strokeRect(sx, 134, segW, 18);
    }
    this.backglassLockTex.needsUpdate = true;
  }
  updateNeonLighting(engine) {
    const t = engine.time;
    const isWizard = engine.telemetry.wizardModeActive;
    const isPrismatic = engine.telemetry.prismaticSourceActive || isWizard;
    const isMulti = engine.balls.length >= 2;
    const isDynamicShow = isMulti || isPrismatic || isWizard || engine.meteorStorm.active;
    const targetDyn = isDynamicShow ? 1 : 0;
    this.dynamicLightingLevel += (targetDyn - this.dynamicLightingLevel) * 0.08;
    const dyn = this.dynamicLightingLevel;
    const hasMission = Boolean(engine.activeMission);
    const comboFactor = Math.min(1, engine.telemetry.comboChain / 6);
    const mode = getGameModeById(engine.activeModeId);
    const cycleSpeed = isWizard ? 0.58 : isPrismatic ? 0.42 : isMulti ? 0.28 : hasMission ? 0.06 : 0.02 + comboFactor * 0.03;
    const wizardStrobe = isWizard ? Math.floor(t * 7) % 2 === 0 ? 0.88 : 0.52 : 0;
    const primaryHue = isWizard ? wizardStrobe : (mode.primaryHue / 360 + t * cycleSpeed) % 1;
    const secondaryHue = isWizard ? (wizardStrobe + 0.36) % 1 : (mode.secondaryHue / 360 + t * cycleSpeed + (isMulti ? 0.18 : 0)) % 1;
    const multiBeat = isMulti ? 0.08 * Math.sin(t * 9.5) + 0.04 * Math.cos(t * 4.7) : 0;
    const pulse = 1 + Math.min(0.22, engine.prismPulse * 0.14) + (isWizard ? Math.sin(t * 12) * 0.09 : isPrismatic ? Math.sin(t * 8) * 0.07 : multiBeat + Math.sin(t * 2.4) * 0.03);
    const sweepZ = isMulti || isPrismatic || isWizard ? Math.sin(t * (isWizard ? 4.2 : 2.6)) * 6.8 : 1.5;
    this.leftCabinetLight.position.set(-8, 3.2 + dyn * 0.6, sweepZ);
    this.rightCabinetLight.position.set(8, 3.2 + dyn * 0.6, -sweepZ);
    this.accentOverheadLight.color.setHSL(primaryHue, isDynamicShow ? 0.84 : 0.62, isDynamicShow ? 0.52 : 0.66);
    this.accentOverheadLight.intensity = (isWizard ? 7.8 : isPrismatic ? 7.4 : isMulti ? 7 : 6.8) * pulse;
    this.frontRimLight.color.setHSL(secondaryHue, isDynamicShow ? 0.85 : 0.6, 0.54);
    this.frontRimLight.intensity = (isWizard ? 5.6 : isPrismatic ? 5.2 : isMulti ? 5 : 4.6) * pulse;
    this.leftCabinetLight.color.setHSL(primaryHue, 0.92, 0.48);
    this.leftCabinetLight.intensity = (isWizard ? 6.8 : isPrismatic ? 6.4 : isMulti ? 6 : 4.8) * pulse;
    this.rightCabinetLight.color.setHSL(secondaryHue, 0.92, 0.48);
    this.rightCabinetLight.intensity = (isWizard ? 6.8 : isPrismatic ? 6.4 : isMulti ? 6 : 4.8) * pulse;
    this.underglowLeft.color.setHSL((primaryHue + 0.06) % 1, 0.94, 0.46);
    this.underglowLeft.intensity = (isWizard ? 9.5 : isPrismatic ? 9 : isMulti ? 8.5 : 7.2) * pulse;
    this.underglowRight.color.setHSL((secondaryHue + 0.08) % 1, 0.94, 0.46);
    this.underglowRight.intensity = (isWizard ? 9.5 : isPrismatic ? 9 : isMulti ? 8.5 : 7.2) * pulse;
    const primaryBall = engine.balls[0];
    const ballU = primaryBall ? Math.max(0, Math.min(1, primaryBall.x / TABLE_W)) : 0.5;
    const ballV = primaryBall ? Math.max(0, Math.min(1, primaryBall.y / TABLE_H)) : 0.5;
    const eventEnergy = Math.min(1.2, engine.prismPulse * 0.85 + engine.lockFlash * 0.9 + comboFactor * 0.45);
    const leftProx = 1 - ballU;
    const rightProx = ballU;
    const leftRailHue = (primaryHue + leftProx * 0.14 + eventEnergy * 0.08) % 1;
    const rightRailHue = (secondaryHue + rightProx * 0.14 + eventEnergy * 0.08) % 1;
    const bonusFlash = engine.bonusFlash;
    const bonusHueNorm = engine.bonusFlashHue / 360 % 1;
    this.leftRailNeonMat.color.setHSL(bonusFlash > 0.25 ? bonusHueNorm : leftRailHue, 0.94, 0.52 + engine.railFlashLeft * 0.2);
    this.leftRailNeonMat.emissive.setHSL(bonusFlash > 0.25 ? bonusHueNorm : leftRailHue, 0.94, 0.48 + engine.railFlashLeft * 0.22);
    this.leftRailNeonMat.emissiveIntensity = (isWizard ? 0.98 : isPrismatic ? 0.9 : isMulti ? 0.84 : 0.6 + leftProx * 0.28 + eventEnergy * 0.3) * pulse + engine.railFlashLeft * 0.78 + bonusFlash * 0.42;
    this.rightRailNeonMat.color.setHSL(bonusFlash > 0.25 ? bonusHueNorm : rightRailHue, 0.94, 0.52 + engine.railFlashRight * 0.2);
    this.rightRailNeonMat.emissive.setHSL(bonusFlash > 0.25 ? bonusHueNorm : rightRailHue, 0.94, 0.48 + engine.railFlashRight * 0.22);
    this.rightRailNeonMat.emissiveIntensity = (isWizard ? 0.98 : isPrismatic ? 0.9 : isMulti ? 0.84 : 0.6 + rightProx * 0.28 + eventEnergy * 0.3) * pulse + engine.railFlashRight * 0.78 + bonusFlash * 0.42;
    this.topNeonMat.color.setHSL(primaryHue, 0.92, 0.54);
    this.topNeonMat.emissive.setHSL(primaryHue, 0.92, 0.5);
    this.topNeonMat.emissiveIntensity = (isWizard ? 0.9 : isPrismatic ? 0.84 : isMulti ? 0.8 : 0.6) * pulse + bonusFlash * 0.35;
    this.midNeonMat.color.setHSL(secondaryHue, 0.92, 0.54);
    this.midNeonMat.emissive.setHSL(secondaryHue, 0.92, 0.5);
    this.midNeonMat.emissiveIntensity = (isWizard ? 0.9 : isPrismatic ? 0.84 : isMulti ? 0.8 : 0.6) * pulse + bonusFlash * 0.35;
    if (this.railLedMesh && this.railLedCount > 0) {
      const half = this.railLedCount / 2;
      for (let i = 0; i < this.railLedCount; i++) {
        const side = i < half ? 0 : 1;
        const idx = i % half;
        const u = idx / Math.max(1, half - 1);
        const sideWeight = side === 0 ? 0.35 + leftProx * 0.65 : 0.35 + rightProx * 0.65;
        const distToBall = Math.abs(u - ballV);
        const ballGlow = Math.exp(-distToBall * distToBall * 22) * sideWeight;
        let impactBoost = 0;
        for (let r = 0; r < engine.railImpacts.length; r++) {
          const ri = engine.railImpacts[r];
          if (side === 0 && ri.side === "right" || side === 1 && ri.side === "left") continue;
          const riV = Math.max(0, Math.min(1, ri.y / TABLE_H));
          const du = u - riV;
          const frac = ri.life / Math.max(0.01, ri.maxLife);
          const local = Math.exp(-du * du * 48) * frac * (0.65 + ri.intensity * 0.55);
          if (local > impactBoost) impactBoost = local;
        }
        if (impactBoost > 0.14) {
          this.tmpColor.setHSL(0.54, Math.max(0.2, 0.85 - impactBoost * 0.55), Math.min(0.88, 0.52 + impactBoost * 0.36));
        } else if (bonusFlash > 0.12) {
          const bWave = 0.5 + 0.5 * Math.sin(u * Math.PI * 5 - t * 20 + side * Math.PI);
          this.tmpColor.setHSL((bonusHueNorm + u * 0.16) % 1, 0.96, Math.min(0.72, 0.36 + bWave * 0.24 + bonusFlash * 0.16));
        } else if (isDynamicShow) {
          const hue = (u * 1.4 - t * (isWizard ? 1.6 : 1.05) + side * 0.5 + ballGlow * 0.2 + 10) % 1;
          const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 6 - t * (isWizard ? 18 : 12) + side * Math.PI);
          const lum = Math.min(0.68, 0.32 + wave * 0.24 + ballGlow * 0.16);
          this.tmpColor.setHSL(hue, 0.98, lum);
        } else {
          const baseHue = (side === 0 ? leftRailHue : rightRailHue + ballGlow * 0.18) % 1;
          const idleWave = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 - t * 2.4);
          const lum = 0.14 + idleWave * 0.08 + ballGlow * 0.42 + eventEnergy * 0.16;
          this.tmpColor.setHSL(baseHue, 0.92, Math.min(0.72, lum));
        }
        this.railLedMesh.setColorAt(i, this.tmpColor);
      }
      if (this.railLedMesh.instanceColor) {
        this.railLedMesh.instanceColor.needsUpdate = true;
      }
    }
    if (this.frontPlaqueBorderMat && this.frontPlaqueFaceMat) {
      const frontArtHueOffset = engine.remix.frontCabinetArtId === "spectrum_chevron" ? 0.34 : engine.remix.frontCabinetArtId === "solar_prism" ? 0.08 : engine.remix.frontCabinetArtId === "nebula_chrome" ? 0.76 : 0;
      const lightingMult = 1 + (engine.upgrades.prismLighting || 0) * 0.2;
      const plaqueHue = (primaryHue + frontArtHueOffset + ballU * 0.28 + ballV * 0.18 + t * (isDynamicShow ? 0.45 : 0.08)) % 1;
      const flipperProximity = Math.max(0, (ballV - 0.55) / 0.45);
      const plaquePulse = (0.42 + flipperProximity * 0.45 + eventEnergy * 0.55 + bonusFlash * 0.35 + (isDynamicShow ? 0.38 + 0.22 * Math.sin(t * 10) : 0)) * lightingMult;
      this.frontPlaqueBorderMat.emissive.setHSL(plaqueHue, 0.95, 0.54);
      this.frontPlaqueBorderMat.emissiveIntensity = Math.min(1.85, plaquePulse);
      this.frontPlaqueBorderMat.iridescenceIOR = 1.42 + 0.26 * Math.sin(t * 2.2 + ballU * Math.PI);
      this.frontPlaqueFaceMat.emissive.setHSL((plaqueHue + 0.12) % 1, 0.72, 0.35);
      this.frontPlaqueFaceMat.emissiveIntensity = (0.16 + flipperProximity * 0.18 + eventEnergy * 0.24 + (isDynamicShow ? 0.2 : 0)) * lightingMult;
    }
    if (this.backglassDisplayTrimMat) {
      const trimHue = bonusFlash > 0.2 ? bonusHueNorm : (t * (isWizard ? 0.85 : isMulti ? 0.42 : 0.14) + primaryHue * 0.5) % 1;
      this.backglassDisplayTrimMat.color.setHSL(trimHue, 0.96, 0.6);
      this.backglassDisplayTrimMat.emissive.setHSL(trimHue, 0.96, 0.56);
      this.backglassDisplayTrimMat.emissiveIntensity = 0.85 + engine.prismPulse * 0.45 + engine.lockFlash * 0.5 + bonusFlash * 0.65;
    }
    const locks = engine.activePlayer.locksLit;
    const pipHex = [58879, 16765952, 16723603];
    for (let i = 0; i < this.backglassLockPipMats.length; i++) {
      const pm = this.backglassLockPipMats[i];
      const lit = isMulti || i < locks;
      const nextTarget = !isMulti && i === locks && engine.activePlayer.vaultOpen;
      if (isMulti) {
        pm.color.setHSL((t * 0.65 + i * 0.3) % 1, 0.98, 0.6);
        pm.emissive.setHSL((t * 0.65 + i * 0.3) % 1, 0.98, 0.56);
        pm.emissiveIntensity = 1.35 + Math.sin(t * 10 + i * 2) * 0.25;
      } else {
        pm.color.setHex(pipHex[i]);
        pm.emissive.setHex(pipHex[i]);
        pm.emissiveIntensity = lit ? 1.3 + engine.lockFlash * 0.6 : nextTarget ? 0.55 + Math.sin(t * 7) * 0.35 : 0.12;
      }
    }
    const skillOn = engine.telemetry.skillShotActive && engine.screen === "playing";
    const chaseSpeed = isWizard ? 1.55 : isPrismatic ? 1.1 : isMulti ? 0.8 : 0.28 + comboFactor * 0.48 + engine.lockFlash * 0.6;
    if (this.backglassLedMesh && this.backglassLedCount > 0) {
      for (let i = 0; i < this.backglassLedCount; i++) {
        const u = i / this.backglassLedCount;
        const hue = skillOn ? (0.12 + 0.42 * (0.5 + 0.5 * Math.sin(u * Math.PI * 6 - t * 5))) % 1 : (u * 2 - t * chaseSpeed + 10) % 1;
        const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * (isMulti ? 12 : 8) - t * (isWizard ? 16 : isMulti ? 11 : 6.5));
        const flashBoost = engine.lockFlash * 0.22 + engine.prismPulse * 0.14;
        const lum = Math.min(0.86, 0.34 + wave * 0.34 + flashBoost);
        this.tmpColor.setHSL(hue, 0.98, lum);
        this.backglassLedMesh.setColorAt(i, this.tmpColor);
      }
      if (this.backglassLedMesh.instanceColor) {
        this.backglassLedMesh.instanceColor.needsUpdate = true;
      }
    }
    const topperEventKind = engine.telemetry.topperEventKind;
    const topperEventInt = engine.telemetry.topperEventIntensity;
    const isTopperJackpot = topperEventKind === "jackpot" && topperEventInt > 0.01;
    const isTopperEaster = topperEventKind === "easter_egg" && topperEventInt > 0.01;
    if (this.topperLedMesh && this.topperLedCount > 0) {
      for (let i = 0; i < this.topperLedCount; i++) {
        const u = i / Math.max(1, this.topperLedCount - 1);
        const symDist = Math.abs(u - 0.5) * 2;
        if (isTopperJackpot) {
          const burstWave = 0.5 + 0.5 * Math.sin(symDist * Math.PI * 5 - t * 22);
          const goldOrPrism = (i + Math.floor(t * 14)) % 3 === 0 ? 0.13 : (symDist * 0.9 - t * 2.2 + 10) % 1;
          const lum = Math.min(0.96, 0.52 + burstWave * 0.44 * topperEventInt);
          this.tmpColor.setHSL(goldOrPrism, 1, lum);
        } else if (isTopperEaster) {
          const sparkle = 0.5 + 0.5 * Math.sin(u * Math.PI * 10 + t * 16 + i % 2 * Math.PI);
          const auroraHue = (0.52 + 0.34 * (0.5 + 0.5 * Math.sin(u * Math.PI * 3 - t * 4.5))) % 1;
          const lum = Math.min(0.95, 0.48 + sparkle * 0.45 * topperEventInt);
          this.tmpColor.setHSL(auroraHue, 0.98, lum);
        } else {
          const hue = (symDist * 0.85 - t * (chaseSpeed * 1.15) + 10) % 1;
          const wave = 0.5 + 0.5 * Math.sin(symDist * Math.PI * 3 - t * (isWizard ? 14 : 7.5));
          const lum = Math.min(0.88, 0.38 + wave * 0.34 + engine.prismPulse * 0.16 + engine.lockFlash * 0.2);
          this.tmpColor.setHSL(hue, 0.98, lum);
        }
        this.topperLedMesh.setColorAt(i, this.tmpColor);
      }
      if (this.topperLedMesh.instanceColor) {
        this.topperLedMesh.instanceColor.needsUpdate = true;
      }
    }
    const lightingBoost = 1 + (engine.upgrades.prismLighting || 0) * 0.22;
    const lightingSpeedBoost = 1 + (engine.upgrades.prismLighting || 0) * 0.28;
    for (let i = 0; i < this.apronStripMats.length; i++) {
      const segHue = (i / this.apronStripMats.length + t * (isWizard ? 0.9 : isPrismatic ? 0.55 : isMulti ? 0.28 : 0.08) * lightingSpeedBoost) % 1;
      this.apronStripMats[i].color.setHSL(segHue, 0.95, 0.54);
      this.apronStripMats[i].emissive.setHSL(segHue, 0.95, 0.5);
      this.apronStripMats[i].emissiveIntensity = (isWizard ? 1.2 : isPrismatic ? 0.98 : isMulti ? 0.8 : 0.62) * lightingBoost;
    }
    if (this.topperRig) {
      const letters = this.topperRig.letterMats;
      for (let i = 0; i < letters.length; i++) {
        if (isTopperJackpot) {
          const centerDist = Math.abs(i - (letters.length - 1) * 0.5);
          const strobe = 0.5 + 0.5 * Math.sin(t * 20 - centerDist * 1.15);
          const jHue = strobe > 0.62 ? 0.13 : (i / letters.length + t * 1.35) % 1;
          letters[i].color.setHSL(jHue, 1, 0.6 + strobe * 0.25 * topperEventInt);
          letters[i].emissive.setHSL(jHue, 1, 0.56);
          letters[i].emissiveIntensity = 0.95 + (0.65 + strobe * 0.75) * topperEventInt;
        } else if (isTopperEaster) {
          const wave = 0.5 + 0.5 * Math.sin(t * 14 - i * 0.85);
          const eHue = (0.48 + i / letters.length * 0.42 + t * 0.65) % 1;
          letters[i].color.setHSL(eHue, 1, 0.62);
          letters[i].emissive.setHSL(eHue, 1, 0.55);
          letters[i].emissiveIntensity = 0.9 + (0.55 + wave * 0.65) * topperEventInt;
        } else {
          const lh = (i / letters.length + t * (isWizard ? 0.75 : isPrismatic ? 0.45 : isMulti ? 0.22 : 0.07)) % 1;
          const wave = 0.5 + 0.5 * Math.sin(t * (isWizard ? 12 : isPrismatic ? 7 : 3) - i * 0.55);
          letters[i].color.setHSL(lh, 0.96, 0.56);
          letters[i].emissive.setHSL(lh, 0.96, 0.5);
          letters[i].emissiveIntensity = (isWizard ? 0.88 : isPrismatic ? 0.72 : 0.45) + wave * (isWizard ? 0.45 : isPrismatic ? 0.35 : 0.26);
        }
      }
      const archHue = isTopperJackpot ? Math.floor(t * 10) % 2 === 0 ? 0.13 : t * 1.2 % 1 : isTopperEaster ? (0.52 + 0.32 * (0.5 + 0.5 * Math.sin(t * 5.5))) % 1 : primaryHue;
      this.topperRig.archTrimMat.color.setHSL(archHue, 0.98, 0.58);
      this.topperRig.archTrimMat.emissive.setHSL(archHue, 0.98, 0.54);
      this.topperRig.archTrimMat.emissiveIntensity = (isWizard ? 1.15 : isPrismatic ? 0.9 : 0.6) + topperEventInt * (isTopperJackpot ? 1.35 : 1.15);
      this.topperRig.backglowLight.color.setHSL(archHue, 0.96, 0.58);
      this.topperRig.backglowLight.intensity = (isWizard ? 6.8 : isPrismatic ? 5.5 : 3.6) + topperEventInt * (isTopperJackpot ? 9.5 : 8.2);
      const showEventBeams = isTopperJackpot || isTopperEaster;
      this.topperRig.eventBeamGroup.visible = showEventBeams;
      if (showEventBeams) {
        const leftHue = isTopperJackpot ? (0.12 + 0.08 * Math.sin(t * 12)) % 1 : (0.5 + t * 0.55) % 1;
        const rightHue = isTopperJackpot ? (0.88 + 0.14 * Math.cos(t * 12) + 1) % 1 : (0.82 + t * 0.55) % 1;
        const strobePulse = isTopperJackpot ? 0.72 + 0.28 * Math.sin(t * 22) : 0.76 + 0.24 * Math.sin(t * 10);
        this.topperRig.eventLightLeft.color.setHSL(leftHue, 1, 0.58);
        this.topperRig.eventLightLeft.intensity = 10.5 * topperEventInt * strobePulse;
        this.topperRig.eventLightRight.color.setHSL(rightHue, 1, 0.58);
        this.topperRig.eventLightRight.intensity = 10.5 * topperEventInt * (1.5 - strobePulse);
        this.topperRig.eventCrownHaloMat.color.setHSL(archHue, 0.98, 0.62);
        this.topperRig.eventCrownHaloMat.opacity = 0.55 * topperEventInt * strobePulse;
        for (let i = 0; i < this.topperRig.eventBeams.length; i++) {
          const b = this.topperRig.eventBeams[i];
          const sweep = Math.sin(t * (isTopperJackpot ? 6.8 : 3.6) + i * 0.85) * (isTopperJackpot ? 0.24 : 0.18);
          b.mesh.rotation.z = b.baseAngle + sweep;
          const beamHue = isTopperJackpot ? i % 2 === 0 ? 0.13 : (i / this.topperRig.eventBeams.length + t * 1.1) % 1 : (0.48 + i / this.topperRig.eventBeams.length * 0.44 + t * 0.45) % 1;
          const beamPulse = 0.65 + 0.35 * Math.sin(t * (isTopperJackpot ? 18 : 9) + i * 1.1);
          b.mat.color.setHSL(beamHue, 1, 0.62);
          b.mat.opacity = 0.52 * topperEventInt * beamPulse;
        }
      } else {
        this.topperRig.eventLightLeft.intensity = 0;
        this.topperRig.eventLightRight.intensity = 0;
      }
    }
    if (this.backglassTitleRig) {
      const bgLetters = this.backglassTitleRig.letterMats;
      for (let i = 0; i < bgLetters.length; i++) {
        const bh = (0.92 + i / bgLetters.length * 0.76 + t * (isWizard ? 0.5 : isPrismatic ? 0.28 : 0.04)) % 1;
        bgLetters[i].color.setHSL(bh, 0.95, 0.6);
        bgLetters[i].emissive.setHSL(bh, 0.95, 0.52);
        bgLetters[i].emissiveIntensity = (isWizard ? 1.05 : isPrismatic ? 0.88 : 0.66) + Math.sin(t * 2.8 - i * 0.45) * 0.1;
      }
    }
    if (this.labradoriteMat) {
      const labHue = isPrismatic ? primaryHue : mode.primaryHue / 360;
      this.labradoriteMat.emissive.setHSL(labHue, 0.8, isWizard ? 0.07 : isPrismatic ? 0.05 : 0.035);
      this.labradoriteMat.emissiveIntensity = isWizard ? 0.28 : isPrismatic ? 0.22 : 0.14;
    }
    if (this.frontPlaqueBorderMat && this.frontPlaqueFaceMat) {
      const plaqueHue = (t * 0.08 + primaryHue * 0.35) % 1;
      this.frontPlaqueBorderMat.emissive.setHSL(plaqueHue, 0.85, 0.42);
      this.frontPlaqueBorderMat.emissiveIntensity = 0.34 + engine.prismPulse * 0.25 + Math.sin(t * 2.2) * 0.08;
      this.frontPlaqueFaceMat.emissiveIntensity = 0.46 + engine.prismPulse * 0.14;
    }
    const wfStyle = getWireframeArtById(engine.remix.wireframeArtId);
    if (this.wireframeMetaGridMat && this.wireframeMetaArchMat && this.wireframeMetaAccentMat) {
      const gridVisible = engine.remix.wireframeGrid || isWizard;
      if (isWizard || isPrismatic) {
        this.wireframeMetaGridMat.color.setHSL(primaryHue, 0.92, 0.58);
        this.wireframeMetaArchMat.color.setHSL(secondaryHue, 0.95, 0.6);
        this.wireframeMetaAccentMat.color.setHSL((primaryHue + 0.18) % 1, 0.95, 0.62);
      } else {
        this.wireframeMetaGridMat.color.set(wfStyle.gridColor);
        this.wireframeMetaArchMat.color.set(wfStyle.archColor);
        this.wireframeMetaAccentMat.color.set(wfStyle.accentColor);
      }
      this.wireframeGridLines.visible = wfStyle.showFloorRays || gridVisible;
      this.wireframeMetaGridMat.opacity = gridVisible ? (isWizard ? 0.44 : isPrismatic ? 0.36 : wfStyle.gridOpacity) + engine.prismPulse * 0.12 : wfStyle.gridOpacity * 0.45;
      this.wireframeArchLines.visible = wfStyle.showArches || isWizard;
      this.wireframeMetaArchMat.opacity = (isWizard ? 0.62 : isPrismatic ? 0.5 : wfStyle.archOpacity) + engine.prismPulse * 0.16;
      this.wireframeAccentLines.visible = wfStyle.showArches || isWizard;
      this.wireframeMetaAccentMat.opacity = (isWizard ? 0.52 : isPrismatic ? 0.44 : wfStyle.accentOpacity) + engine.prismPulse * 0.14;
    }
    for (let i = 0; i < this.floatingMetaPrisms.length; i++) {
      const fp = this.floatingMetaPrisms[i];
      fp.group.visible = wfStyle.showFloatingPrisms || isWizard;
      if (!fp.group.visible) continue;
      const bob = Math.sin(t * 1.3 + fp.phase) * 0.32;
      fp.group.position.y = fp.baseY + bob;
      fp.group.rotation.y = t * fp.spinSpeed * wfStyle.prismSpinMult + fp.phase;
      fp.group.rotation.x = Math.sin(t * 0.7 + fp.phase) * 0.35;
      const sc = Math.max(0.1, wfStyle.prismScale) * (1 + engine.prismPulse * 0.1 + (isWizard ? Math.sin(t * 9 + i) * 0.08 : 0));
      fp.group.scale.setScalar(sc);
      if (isWizard || isPrismatic || wfStyle.id === "prism_lattice") {
        const fh = (primaryHue + i * 0.14) % 1;
        fp.edgeMat.color.setHSL(fh, 0.96, 0.62);
        fp.innerMat.color.setHSL((fh + 0.22) % 1, 0.92, 0.55);
      } else {
        fp.edgeMat.color.set(i % 2 === 0 ? wfStyle.gridColor : wfStyle.archColor);
        fp.innerMat.color.set(wfStyle.accentColor);
      }
      fp.edgeMat.opacity = isWizard ? 0.82 : isPrismatic ? 0.72 : 0.58;
      fp.innerMat.opacity = isWizard ? 0.14 : 0.07 + engine.prismPulse * 0.05;
    }
    this.bloomPass.strength = isWizard ? 0.065 : isPrismatic ? 0.06 : isMulti ? 0.05 : 0.055;
  }
  applyClearTableVisuals(engine) {
    const c = Math.max(0, Math.min(1, engine.clearTableProgress));
    const artAlpha = Math.max(0, 1 - c * 1.18);
    const shellAlpha = Math.max(0, 1 - Math.max(0, c - 0.14) * 1.25);
    if (this.playfieldFloorMat) {
      this.playfieldFloorMat.opacity = artAlpha;
      this.playfieldFloorMat.depthWrite = artAlpha > 0.25;
    }
    if (this.backglassMat) {
      this.backglassMat.opacity = artAlpha;
      this.backglassMat.depthWrite = artAlpha > 0.25;
    }
    if (this.artBladeLeftMat) {
      this.artBladeLeftMat.opacity = artAlpha;
      this.artBladeLeftMat.depthWrite = artAlpha > 0.25;
    }
    if (this.artBladeRightMat) {
      this.artBladeRightMat.opacity = artAlpha;
      this.artBladeRightMat.depthWrite = artAlpha > 0.25;
    }
    if (this.backdropMat) {
      this.backdropMat.opacity = artAlpha;
    }
    if (this.backdropMesh) {
      this.backdropMesh.visible = artAlpha > 0.02;
    }
    if (this.playfieldOverlayMat) {
      this.playfieldOverlayMat.opacity = Math.max(0.06, 1 - c * 0.94);
    }
    for (const obj of this.clearTableArtMeshes) {
      obj.visible = artAlpha > 0.02;
    }
    if (this.cabinetDarkMetalMat) {
      this.cabinetDarkMetalMat.opacity = shellAlpha;
      this.cabinetDarkMetalMat.depthWrite = shellAlpha > 0.35;
    }
    for (const shell of this.clearTableShellMeshes) {
      shell.visible = shellAlpha > 0.03;
    }
    if (this.cabinetWireframeGroup && this.cabinetWireframeMat && this.playfieldWireGridMat) {
      const wireAlpha = Math.max(0, Math.min(1, (c - 0.04) / 0.96));
      this.cabinetWireframeGroup.visible = wireAlpha > 0.01;
      this.cabinetWireframeMat.opacity = wireAlpha * 0.88;
      this.playfieldWireGridMat.opacity = wireAlpha * 0.48;
      if (wireAlpha > 0.01) {
        const pulse = 0.56 + 0.08 * Math.sin(engine.time * 1.8);
        this.cabinetWireframeMat.color.setHSL(0.53, 0.92, pulse);
      }
    }
  }
  /**
   * Synchronously renders a fresh 3D frame and copies it to an offscreen 2D canvas
   * so the Game Over "Save PNG" souvenir card always gets a crisp, non-blank 3D table shot.
   */
  captureTableSouvenirSnapshot(engine) {
    if (this.contextLost) return null;
    const prevClear = engine.clearTableProgress;
    const restoreClear = !engine.remix.clearTableMode && prevClear > 0.05;
    try {
      if (restoreClear) {
        engine.clearTableProgress = 0;
      }
      this.render(engine);
      const glCanvas = this.renderer.domElement;
      if (!glCanvas || glCanvas.width === 0 || glCanvas.height === 0) return null;
      const snap = document.createElement("canvas");
      snap.width = glCanvas.width;
      snap.height = glCanvas.height;
      const sctx = snap.getContext("2d");
      if (!sctx) return null;
      sctx.drawImage(glCanvas, 0, 0);
      return snap;
    } catch {
      return null;
    } finally {
      if (restoreClear) {
        engine.clearTableProgress = prevClear;
        this.render(engine);
      }
    }
  }
  get glRenderer() {
    return this.renderer;
  }
  get threeScene() {
    return this.scene;
  }
  get tableRoot() {
    return this.tableGroup;
  }
  render(engine) {
    if (this.contextLost) return;
    this.syncArtworkTextures(engine);
    this.refreshPlayfieldOverlay(engine);
    this.refreshBackglassIndicators(engine);
    this.updateCamera(engine);
    this.updateNeonLighting(engine);
    this.applyClearTableVisuals(engine);
    const flipMode = engine.telemetry.flipperPowerMode;
    for (let i = 0; i < engine.flippers.length; i++) {
      const fl = engine.flippers[i];
      this.flipperGroups[i].rotation.y = -fl.angle;
      const stripeMat = this.flipperStripeMats[i];
      const bodyMat = this.flipperBodyMats[i];
      if (flipMode === "PRISMATIC") {
        const fh = (engine.time * 0.65 + i * 0.35) % 1;
        stripeMat.color.setHSL(fh, 0.95, 0.58);
        stripeMat.emissive.setHSL(fh, 0.95, 0.54);
        stripeMat.emissiveIntensity = 1.25;
        bodyMat.emissive.setHSL(fh, 0.9, 0.48);
        bodyMat.emissiveIntensity = 0.45;
      } else if (flipMode === "OVERDRIVE") {
        stripeMat.color.setHex(16723603);
        stripeMat.emissive.setHex(16733440);
        stripeMat.emissiveIntensity = 1.05;
        bodyMat.emissive.setHex(16723603);
        bodyMat.emissiveIntensity = 0.35;
      } else if (flipMode === "COMBO") {
        stripeMat.color.setHex(16765952);
        stripeMat.emissive.setHex(16765952);
        stripeMat.emissiveIntensity = 0.92;
        bodyMat.emissive.setHex(16758528);
        bodyMat.emissiveIntensity = 0.28;
      } else {
        const baseHex = fl.side === "left" ? 58879 : 16723603;
        stripeMat.color.setHex(baseHex);
        stripeMat.emissive.setHex(baseHex);
        stripeMat.emissiveIntensity = 0.72;
        bodyMat.emissive.setHex(baseHex);
        bodyMat.emissiveIntensity = 0.22;
      }
    }
    const autoFlash = engine.telemetry.autoLaunchFlash;
    const pullZ = engine.plungerPull * 28 * S - autoFlash * 0.32;
    this.plungerRodGroup.position.z = wz(838) + pullZ;
    this.plungerSpringMesh.scale.z = Math.max(0.28, 1 - engine.plungerPull * 0.56 + autoFlash * 0.18);
    const hasPlungerBall = engine.balls.some((b) => b.inPlunger);
    if (this.plungerTipMat) {
      if (autoFlash > 0.05) {
        this.plungerTipMat.emissive.setHex(3800852);
        this.plungerTipMat.emissiveIntensity = 1.4 + autoFlash * 1.2;
      } else if (engine.plungerCharging) {
        const inSweetSpot = engine.plungerPull >= SKILL_SHOT_SWEET_MIN && engine.plungerPull <= SKILL_SHOT_SWEET_MAX;
        this.plungerTipMat.emissive.setHex(inSweetSpot ? 16765952 : 16723603);
        this.plungerTipMat.emissiveIntensity = inSweetSpot ? 1.85 : 1.35;
      } else {
        this.plungerTipMat.emissive.setHex(58879);
        this.plungerTipMat.emissiveIntensity = hasPlungerBall ? 0.9 + Math.sin(engine.time * 6) * 0.35 : 0.65;
      }
    }
    const inSweetSpotNow = engine.plungerPull >= SKILL_SHOT_SWEET_MIN && engine.plungerPull <= SKILL_SHOT_SWEET_MAX;
    const gaugeStartY = 866;
    const gaugeSpanY = 152;
    for (let i = 0; i < this.plungerGaugeMats.length; i++) {
      const gm = this.plungerGaugeMats[i];
      const frac = (i + 0.5) / this.plungerGaugeMats.length;
      const isSweetSpot = frac >= SKILL_SHOT_SWEET_MIN && frac <= SKILL_SHOT_SWEET_MAX;
      const hue = (1 - frac) * 275 / 360;
      if (autoFlash > 0.05) {
        gm.emissive.setHex(3800852);
        gm.emissiveIntensity = 1.6 * autoFlash;
      } else if (engine.plungerPull >= frac - 0.03) {
        gm.emissive.setHSL(hue, 1, isSweetSpot ? 0.64 : 0.56);
        gm.emissiveIntensity = isSweetSpot && inSweetSpotNow ? 2.4 : isSweetSpot ? 1.85 : 1.35;
      } else {
        gm.emissive.setHSL(hue, 1, 0.54);
        gm.emissiveIntensity = hasPlungerBall ? isSweetSpot ? 1.15 + Math.sin(engine.time * 8) * 0.45 : 0.42 : 0.14;
      }
    }
    if (this.plungerSweetBracketMat) {
      if (inSweetSpotNow && engine.plungerCharging) {
        this.plungerSweetBracketMat.emissive.setHSL(engine.time * 1.4 % 1, 1, 0.65);
        this.plungerSweetBracketMat.emissiveIntensity = 2.6;
      } else {
        this.plungerSweetBracketMat.emissive.setHex(16765952);
        this.plungerSweetBracketMat.emissiveIntensity = hasPlungerBall ? 1.35 + Math.sin(engine.time * 7) * 0.45 : 0.25;
      }
    }
    if (this.plungerNeedleGroup && this.plungerNeedleMat) {
      this.plungerNeedleGroup.visible = hasPlungerBall || engine.plungerCharging;
      this.plungerNeedleGroup.position.z = wz(gaugeStartY - engine.plungerPull * gaugeSpanY);
      const scaleBoost = inSweetSpotNow && engine.plungerCharging ? 1.24 : 1;
      this.plungerNeedleGroup.scale.set(scaleBoost, 1, scaleBoost);
      this.plungerNeedleMat.emissive.setHex(inSweetSpotNow ? 16765952 : 16777215);
      this.plungerNeedleMat.emissiveIntensity = inSweetSpotNow ? 2.6 : 1.6;
    }
    const isNeonMode = engine.activeModeId === "neon_overdrive";
    if (this.spinnerBladeMesh && this.spinnerBladeMat) {
      this.spinnerBladeMesh.rotation.x = engine.spinner.angle;
      this.spinnerBladeMat.emissive.setHex(isNeonMode ? 16743168 : 58879);
      this.spinnerBladeMat.emissiveIntensity = (isNeonMode ? 1.05 : 0.58) + engine.spinner.flash * 1.1;
    }
    if (this.rightSpinnerBladeMesh && this.rightSpinnerBladeMat) {
      this.rightSpinnerBladeMesh.rotation.x = engine.rightSpinner.angle;
      this.rightSpinnerBladeMat.emissive.setHex(isNeonMode ? 16765952 : 16723603);
      this.rightSpinnerBladeMat.emissiveIntensity = (isNeonMode ? 1.05 : 0.62) + engine.rightSpinner.flash * 1.1;
    }
    for (let ci = 0; ci < this.cornerCrystalMats.length; ci++) {
      const cMat = this.cornerCrystalMats[ci];
      const hue = (0.52 + ci * 0.14 + engine.time * 0.045) % 1;
      cMat.emissive.setHSL(hue, 0.92, 0.48);
      cMat.emissiveIntensity = 0.36 + 0.16 * Math.sin(engine.time * 2.6 + ci * 1.3) + engine.telemetry.prismLightIntensity * 0.4;
    }
    const prismGlow = engine.telemetry.prismLightIntensity;
    const isPrismLit = prismGlow > 5e-3;
    const pScale = 1 + engine.prismPulse * 0.05 + prismGlow * 0.045 + Math.sin(engine.time * (isPrismLit || engine.telemetry.prismaticSourceActive ? 6 : 2.2)) * 0.02;
    this.prismGroup.scale.set(pScale, 1, pScale);
    if (isPrismLit) {
      const shimmer = 0.88 + 0.12 * Math.sin(engine.time * 7.5);
      const spectrumHue = engine.time * 0.35 % 1;
      this.prismGlassMat.color.setHSL(spectrumHue, 0.78, 0.36);
      this.prismGlassMat.emissive.setHSL((spectrumHue + 0.18) % 1, 0.96, 0.48);
      this.prismGlassMat.emissiveIntensity = 0.2 + prismGlow * 0.72 * shimmer;
      this.prismGlassMat.opacity = 0.74 + prismGlow * 0.16;
      this.prismCoreMesh.visible = true;
      this.prismCoreMat.opacity = 0.62 * prismGlow * shimmer;
      this.prismCoreMat.color.setHex(16777215);
      for (let i = 0; i < this.prismEdgeMats.length; i++) {
        const eh = (engine.time * 0.55 + i / 3) % 1;
        this.prismEdgeMats[i].emissive.setHSL(eh, 1, 0.55);
        this.prismEdgeMats[i].emissiveIntensity = 1.05 + prismGlow * 1.15 * shimmer;
      }
      this.prismLightGroup.visible = true;
      this.prismHaloMat.opacity = 0.36 * prismGlow * shimmer;
      this.prismHaloMat.color.setHSL(engine.time * 0.28 % 1, 0.85, 0.62);
      this.prismInBeamMat.opacity = 0.92 * prismGlow * (0.9 + 0.1 * Math.sin(engine.time * 11));
      for (const ray of this.prismSpectrumRays) {
        const wave = 0.82 + 0.18 * Math.sin(engine.time * 8.5 - ray.idx * 0.65);
        ray.mat.opacity = 0.86 * prismGlow * wave;
        ray.mesh.scale.set(0.92 + 0.12 * prismGlow, 1, 0.92 + 0.24 * wave);
      }
      for (const cRay of this.prismCausticRays) {
        cRay.mesh.rotation.y = cRay.baseAngle + engine.time * 0.45;
        const cHue = (cRay.idx / this.prismCausticRays.length + engine.time * 0.32) % 1;
        const cPulse = 0.68 + 0.32 * Math.sin(engine.time * 6.5 + cRay.idx * 1.2);
        cRay.mat.color.setHSL(cHue, 1, 0.56);
        cRay.mat.opacity = 0.38 * prismGlow * cPulse;
      }
      this.prismPointLight.color.setHSL(spectrumHue, 0.98, 0.52);
      this.prismPointLight.intensity = 5.4 * prismGlow * shimmer;
    } else {
      this.prismGlassMat.color.setHex(1450304);
      this.prismGlassMat.emissive.setHex(662584);
      this.prismGlassMat.emissiveIntensity = 0.14;
      this.prismGlassMat.opacity = 0.7;
      this.prismCoreMesh.visible = false;
      this.prismLightGroup.visible = false;
      this.prismPointLight.intensity = 0;
      if (engine.telemetry.prismaticSourceActive) {
        for (let i = 0; i < this.prismEdgeMats.length; i++) {
          this.prismEdgeMats[i].emissive.setHSL((engine.time * 0.5 + i * 0.12) % 1, 0.95, 0.56);
          this.prismEdgeMats[i].emissiveIntensity = 1.25;
        }
      } else {
        const modeCol = getGameModeById(engine.activeModeId).primaryColor;
        for (let i = 0; i < this.prismEdgeMats.length; i++) {
          this.prismEdgeMats[i].emissive.set(modeCol);
          this.prismEdgeMats[i].emissiveIntensity = 0.78 + engine.prismPulse * 0.65;
        }
      }
    }
    if (this.sculptureRig) {
      const cp = engine.centerpiece;
      const hit = cp.hitFlash;
      const openAnim = cp.mouthOpenAnim;
      const ebLit = engine.activePlayer.ebLit;
      const baseSc = 1.32;
      const sc = baseSc * (1 + hit * 0.12);
      this.sculptureRig.group.scale.set(sc, baseSc * (1 + hit * 0.08), sc);
      const jawFlutter = openAnim > 0.5 ? Math.sin(engine.time * 7) * 0.05 : 0;
      this.sculptureRig.jawPivot.rotation.x = openAnim * 1.34 + jawFlutter;
      const spinSpeed = engine.telemetry.prismaticSourceActive || ebLit ? 3.4 : 1 + hit * 4 + openAnim * 1.2;
      this.sculptureRig.coreMesh.rotation.y += 0.025 * spinSpeed;
      this.sculptureRig.coreMesh.rotation.x = Math.sin(engine.time * 1.8) * 0.25;
      this.sculptureRig.coreMesh.position.y = 2.24 + Math.sin(engine.time * 2.6) * 0.08 + hit * 0.14;
      this.sculptureRig.canopyGroup.rotation.y = Math.sin(engine.time * 0.7) * 0.18 + hit * 0.25;
      const sHue = ebLit ? 0.13 : engine.telemetry.prismaticSourceActive ? engine.time * 0.45 % 1 : getGameModeById(engine.activeModeId).primaryHue / 360;
      this.tmpColor.setHSL(sHue, 0.95, ebLit ? 0.6 : 0.56);
      this.sculptureRig.coreMat.emissive.copy(this.tmpColor);
      this.sculptureRig.coreMat.emissiveIntensity = 0.78 + hit * 0.85 + openAnim * 0.4;
      this.sculptureRig.auraMat.color.copy(this.tmpColor);
      this.sculptureRig.auraMat.emissive.copy(this.tmpColor);
      this.sculptureRig.auraMat.emissiveIntensity = 0.52 + hit * 0.75 + openAnim * 0.6;
      this.sculptureRig.light.color.copy(this.tmpColor);
      this.sculptureRig.light.intensity = 3.8 + hit * 6.5 + openAnim * 2.4;
      const mawPulse = 0.8 + 0.25 * Math.sin(engine.time * (ebLit ? 12 : 6));
      this.sculptureRig.mawMat.emissive.copy(this.tmpColor);
      this.sculptureRig.mawMat.emissiveIntensity = 0.2 + openAnim * 1.35 * mawPulse + hit * 0.8;
      this.sculptureRig.mawLight.color.copy(this.tmpColor);
      this.sculptureRig.mawLight.intensity = openAnim * 6.2 * mawPulse + hit * 3;
      this.sculptureRig.tongueMat.color.copy(this.tmpColor);
      this.sculptureRig.tongueMat.emissive.copy(this.tmpColor);
      this.sculptureRig.tongueMat.emissiveIntensity = 0.35 + openAnim * 1.15 * mawPulse;
      for (const fm of this.sculptureRig.fangMats) {
        fm.emissive.copy(this.tmpColor);
        fm.emissiveIntensity = 0.38 + openAnim * 0.65 + hit * 0.5;
      }
      for (const em of this.sculptureRig.eyeMats) {
        em.emissive.setHSL(ebLit ? 0.13 : hit > 0.2 || openAnim > 0.5 ? 0.12 : sHue, 1, 0.58);
        em.emissiveIntensity = 0.85 + hit * 0.9 + openAnim * 0.55;
      }
      for (let i = 0; i < this.sculptureRig.crystalMats.length; i++) {
        const cm = this.sculptureRig.crystalMats[i];
        cm.emissiveIntensity = 0.48 + hit * 0.72 + (engine.telemetry.prismaticSourceActive || ebLit ? 0.28 : 0);
      }
    }
    const locks = engine.activePlayer.locksLit;
    const isMulti = engine.balls.length >= 2;
    for (let i = 0; i < this.lockGemMats.length; i++) {
      const lit = isMulti || i < locks;
      const nextTarget = !isMulti && i === locks && engine.activePlayer.vaultOpen;
      const pulseGem = nextTarget ? 0.55 + Math.sin(engine.time * 6) * 0.32 : lit ? 1.15 : 0.18;
      this.lockGemMats[i].emissiveIntensity = pulseGem + engine.lockFlash * 0.45;
      this.lockRingMats[i].emissiveIntensity = lit ? 1.15 : nextTarget ? 0.75 : 0.22;
      if (isMulti) {
        this.lockRingMats[i].emissive.setHSL((engine.time * 0.45 + i * 0.28) % 1, 0.95, 0.55);
      }
    }
    for (let i = 0; i < engine.bumpers.length; i++) {
      const bm = engine.bumpers[i];
      const vis = this.bumperVisuals[i];
      const sc = 1 + bm.hitFlash * 0.15;
      vis.group.scale.set(sc, 1 + bm.hitFlash * 0.1, sc);
      const bHue = engine.telemetry.prismaticSourceActive ? (bm.hue / 360 + engine.time * 0.45) % 1 : engine.activeModeId === "neon_overdrive" ? (0.08 + i * 0.06) % 1 : bm.hue / 360;
      this.tmpColor.setHSL(bHue, 0.95, 0.54);
      vis.skirtMat.emissive.copy(this.tmpColor);
      vis.capMat.emissive.setHex(16777215);
      vis.light.color.copy(this.tmpColor);
      vis.capMat.emissiveIntensity = 0.72 + bm.hitFlash * 0.85 + (engine.activeModeId === "neon_overdrive" ? 0.25 : 0);
      vis.skirtMat.emissiveIntensity = 0.52 + bm.hitFlash * 1.05 + (engine.activeModeId === "neon_overdrive" ? 0.3 : 0);
      vis.light.intensity = 1.8 + bm.hitFlash * 7.5;
    }
    for (let i = 0; i < engine.popTargets.length; i++) {
      const pt = engine.popTargets[i];
      const vis = this.popTargetVisuals[i];
      if (!vis) continue;
      const pop = pt.popAnim;
      vis.crystalGroup.visible = pop > 0.03;
      vis.crystalGroup.position.y = (pop - 1) * 0.72;
      const sc = 1 + pt.hitFlash * 0.18 + (pt.hits === 1 ? Math.sin(engine.time * 12) * 0.05 : 0);
      vis.crystalGroup.scale.set(sc, Math.max(0.05, pop) * (1 + pt.hitFlash * 0.14), sc);
      vis.crystalGroup.rotation.y = engine.time * (pt.hits === 1 ? 2.6 : 0.75) + i * 1.1;
      const isCharged = pt.hits === 1 && pt.active;
      const pHue = isCharged ? (0.12 + 0.08 * Math.sin(engine.time * 10)) % 1 : (pt.hue / 360 + (engine.telemetry.prismLightIntensity > 0 ? engine.time * 0.35 : 0)) % 1;
      this.tmpColor.setHSL(pHue, 0.98, isCharged ? 0.6 : 0.56);
      vis.crystalMat.color.copy(this.tmpColor);
      vis.crystalMat.emissive.copy(this.tmpColor);
      vis.crystalMat.emissiveIntensity = (isCharged ? 1.25 : 0.72) + pt.hitFlash * 1.25;
      vis.ringMat.color.copy(this.tmpColor);
      vis.ringMat.emissive.copy(this.tmpColor);
      vis.ringMat.emissiveIntensity = pt.active ? (isCharged ? 1.4 : 0.75) + pt.hitFlash * 1.15 : 0.12 + pt.hitFlash * 0.9;
      const haloScale = 1 + pt.hitFlash * 0.65 + (isCharged ? Math.sin(engine.time * 12) * 0.08 : 0);
      vis.haloMesh.scale.set(haloScale, haloScale, 1);
      vis.haloMat.color.setHex(pt.hitFlash > 0.35 ? 16777215 : 16765952);
      vis.haloMat.opacity = Math.min(0.95, (isCharged ? 0.62 + 0.22 * Math.sin(engine.time * 14) : 0) + pt.hitFlash * 0.85);
    }
    for (let i = 0; i < engine.slingshots.length; i++) {
      const sl = engine.slingshots[i];
      const vis = this.slingshotVisuals[i];
      vis.capMat.emissiveIntensity = 0.35 + sl.flash * 1.05;
      vis.bandMat.emissiveIntensity = 0.72 + sl.flash * 1.25;
    }
    for (let i = 0; i < engine.bouncerPosts.length; i++) {
      const bp = engine.bouncerPosts[i];
      const vis = this.bouncerPostVisuals[i];
      if (!vis) continue;
      vis.ringMat.emissiveIntensity = 0.52 + bp.hitFlash * 1.4;
      vis.capMat.emissiveIntensity = 0.65 + bp.hitFlash * 1.5;
    }
    for (let i = 0; i < engine.targets.length; i++) {
      const t = engine.targets[i];
      const vis = this.targetVisuals[i];
      const targetY = t.isDrop && t.dropped ? -0.22 : vis.baseY;
      vis.mesh.position.y += (targetY - vis.mesh.position.y) * 0.35;
      vis.mat.emissiveIntensity = t.hitFlash > 0 ? 1.3 : t.lit ? 0.85 : 0.32;
      vis.floorLedMat.emissiveIntensity = t.lit ? 0.95 : 0.18;
    }
    const skillOn = engine.telemetry.skillShotActive && engine.screen === "playing";
    for (let i = 0; i < engine.rollovers.length; i++) {
      const ro = engine.rollovers[i];
      const vis = this.rolloverVisuals[i];
      const isSkillTarget = skillOn && i === engine.telemetry.skillShotLane;
      const lit = ro.lit || ro.flash > 0.1 || isSkillTarget;
      vis.lensMat.emissive.setHex(isSkillTarget ? 16765952 : 3800852);
      vis.ringMat.emissive.setHex(isSkillTarget ? 16765952 : 3800852);
      vis.lensMat.emissiveIntensity = isSkillTarget ? 1.15 + Math.sin(engine.time * 9) * 0.35 : lit ? 1.05 : 0.16;
      vis.ringMat.emissiveIntensity = isSkillTarget ? 1.25 + Math.sin(engine.time * 9) * 0.35 : lit ? 1.1 : 0.18;
      this.evoBackglassBulbs[i].emissiveIntensity = engine.activePlayer.evoLit[i] ? 1.15 : 0.14;
      const beacon = this.skillShotBeacons[i];
      if (beacon) {
        beacon.mesh.visible = isSkillTarget;
        if (isSkillTarget) {
          beacon.mesh.position.y = beacon.baseY + Math.sin(engine.time * 7) * 0.16;
          beacon.mesh.rotation.y = engine.time * 3.8;
          beacon.mat.emissiveIntensity = 1.05 + Math.sin(engine.time * 9) * 0.4;
        }
      }
    }
    for (let i = 0; i < engine.trapDoors.length; i++) {
      const td = engine.trapDoors[i];
      const vis = this.trapDoorVisuals[i];
      const desiredAngle = td.open ? -1.35 : 0;
      vis.currentAngle += (desiredAngle - vis.currentAngle) * 0.22;
      vis.lidPivot.rotation.x = vis.currentAngle;
      if (td.id === "underground_vault") {
        const vaultColor = td.open ? 3800852 : 16743168;
        vis.ringMat.color.setHex(vaultColor);
        vis.ringMat.emissive.setHex(vaultColor);
        vis.ringMat.emissiveIntensity = td.open ? 1.15 + Math.sin(engine.time * 6) * 0.28 : 0.42;
        vis.pitMat.color.setHex(td.open ? 1483594 : 329486);
        if (vis.wheelGroup) {
          vis.wheelGroup.rotation.y = td.open ? engine.time * 3.2 : Math.sin(engine.time * 0.9) * 0.2;
        }
      } else {
        vis.ringMat.emissiveIntensity = td.open ? 1.15 + Math.sin(engine.time * 6) * 0.28 : 0.45;
        vis.pitMat.color.setHSL(td.hue / 360, 0.85, td.open ? 0.28 : 0.04);
        if (vis.crystalMats) {
          for (let ci = 0; ci < vis.crystalMats.length; ci++) {
            vis.crystalMats[ci].emissiveIntensity = (td.open ? 1.25 : 0.65) + Math.sin(engine.time * 4.2 + ci * 1.4) * 0.25;
          }
        }
      }
    }
    const charged = engine.activePlayer.portalCharge >= 100 || engine.telemetry.prismaticSourceActive;
    for (let i = 0; i < engine.portals.length; i++) {
      const pt = engine.portals[i];
      const vis = this.portalVisuals[i];
      vis.innerRing.rotation.y = pt.spin;
      vis.innerRing.rotation.x = 0.65 + Math.sin(engine.time * 2.5 + i) * 0.25;
      vis.outerMat.emissiveIntensity = charged ? 1.12 + pt.flash * 0.75 : 0.32;
      vis.vortexMat.opacity = charged ? 0.46 + Math.sin(engine.time * 6) * 0.12 : 0.12;
    }
    if (this.magneticHoldVisual) {
      const mh = engine.magneticHold;
      const mv = this.magneticHoldVisual;
      const holding = mh.capturedBallId !== null;
      const charge = mh.chargeRatio;
      const ready = mh.cooldown <= 0;
      const pulseFreq = holding ? 18 + charge * 26 : 3.2;
      mv.outerRing.rotation.z = mh.spin * 0.85;
      mv.outerRing.position.y = 0.12 + (holding ? 0.12 + charge * 0.16 : Math.sin(engine.time * 3) * 0.02);
      const outerScale = holding ? 1.04 + charge * 0.14 + Math.sin(engine.time * pulseFreq) * (0.06 + charge * 0.06) : 1 + mh.pulse * 0.14;
      mv.outerRing.scale.set(outerScale, outerScale, 1);
      mv.midRing.rotation.y = -mh.spin * 1.65;
      mv.midRing.rotation.x = 0.78 + Math.sin(engine.time * (holding ? 16 + charge * 18 : 3.2)) * 0.38;
      mv.midRing.position.y = 0.24 + (holding ? 0.16 + charge * 0.2 : 0);
      mv.innerRing.rotation.y = mh.spin * 2.6;
      mv.innerRing.rotation.z = Math.cos(engine.time * (holding ? 20 + charge * 20 : 4)) * 0.68;
      mv.innerRing.position.y = 0.32 + (holding ? 0.2 + charge * 0.24 : 0);
      const innerScale = holding ? Math.max(0.74, 1 - charge * 0.22) : 1;
      mv.innerRing.scale.set(innerScale, innerScale, 1);
      const fieldHue = holding ? (0.52 + charge * 0.38) % 1 : 0.52;
      this.tmpColor.setHSL(fieldHue, 1, holding && charge > 0.75 ? 0.68 : 0.58);
      mv.outerMat.emissive.copy(this.tmpColor);
      mv.outerMat.emissiveIntensity = holding ? 1.55 + charge * 1.45 : ready ? 0.85 + mh.pulse * 0.95 : 0.22;
      mv.midMat.emissiveIntensity = holding ? 1.75 + charge * 1.5 : ready ? 0.9 + mh.pulse * 0.85 : 0.2;
      mv.innerMat.emissive.setHex(holding && charge > 0.58 ? 16765952 : 62932);
      mv.innerMat.emissiveIntensity = holding ? 2 + charge * 1.5 : ready ? 1.05 + mh.pulse * 0.7 : 0.25;
      mv.coreMat.color.copy(this.tmpColor);
      mv.coreMat.opacity = holding ? Math.min(0.92, 0.62 + charge * 0.18 + Math.sin(engine.time * pulseFreq) * 0.14) : ready ? 0.26 + mh.pulse * 0.42 : 0.1;
      mv.light.color.copy(this.tmpColor);
      mv.light.intensity = holding ? 5.6 + charge * 6.4 : ready ? 1.6 + mh.pulse * 3.8 : 0.4;
    }
    for (let i = 0; i < engine.ramps.length; i++) {
      const rm = engine.ramps[i];
      const vis = this.rampVisuals[i];
      const active = engine.balls.some((b) => b.activeRampId === rm.id) || rm.flash > 0 || engine.telemetry.prismaticSourceActive;
      vis.bedMat.emissiveIntensity = active ? 0.88 : 0.28;
      vis.bedMat.opacity = active ? 0.42 : 0.26;
      vis.archMat.emissiveIntensity = active ? 1.25 : 0.65;
      const chaseSpeed = active ? 11 : engine.activeModeId === "prism_rush" ? 7 : 4;
      for (let li = 0; li < vis.chaseLeds.length; li++) {
        const wave = 0.5 + 0.5 * Math.sin(engine.time * chaseSpeed - li * 1.15);
        vis.chaseLeds[li].emissiveIntensity = active ? 0.6 + wave * 1.25 : 0.2 + wave * 0.75;
      }
    }
    for (let i = 0; i < engine.sideLanePosts.length; i++) {
      const post = engine.sideLanePosts[i];
      const vis = this.sideLanePostVisuals[i];
      if (!vis) continue;
      const anim = post.retractAnim;
      vis.postGroup.visible = anim > 0.03;
      vis.postGroup.position.y = (anim - 1) * 0.52;
      const pulse = 0.85 + Math.sin(engine.time * 6.5 + i * 1.4) * 0.25;
      vis.ringMat.emissiveIntensity = (post.active ? 1.15 * pulse : 0.1) + post.hitFlash * 1.4;
      vis.capMat.emissiveIntensity = (post.active ? 1.05 * pulse : 0.1) + post.hitFlash * 1.4;
      if (post.active) {
        vis.baseLedMat.color.setHex(3800852);
        vis.baseLedMat.emissive.setHex(3800852);
        vis.baseLedMat.emissiveIntensity = 0.95 * pulse;
      } else {
        vis.baseLedMat.color.setHex(3359061);
        vis.baseLedMat.emissive.setHex(1976635);
        vis.baseLedMat.emissiveIntensity = 0.12 + post.hitFlash * 1.2;
      }
    }
    let primaryLightSet = false;
    const isWizard = engine.telemetry.wizardModeActive;
    const isDynamicBallLight = engine.balls.length >= 2 || engine.telemetry.prismaticSourceActive || isWizard || engine.meteorStorm.active;
    const dynReflect = this.dynamicLightingLevel;
    for (let bIdx = 0; bIdx < this.ballRigs.length; bIdx++) {
      const rig = this.ballRigs[bIdx];
      const trailArr = this.ballTrailMeshes[bIdx];
      const b = engine.balls[bIdx];
      if (!b || b.trappedDoorId) {
        rig.group.visible = false;
        rig.shadowDisc.visible = false;
        for (const tm of trailArr) tm.visible = false;
        continue;
      }
      rig.group.visible = true;
      rig.shadowDisc.visible = true;
      let ballY = 0.24;
      let elevFrac = 0;
      if (b.activeRampId) {
        const rIdx = engine.ramps.findIndex((r) => r.id === b.activeRampId);
        const peakH = this.rampVisuals[rIdx]?.peakHeight ?? 1.65;
        ballY = rampElevation(b.rampT, peakH) + 0.24;
        elevFrac = Math.min(1, (ballY - 0.24) / 1.8);
      }
      const bx = wx(b.x);
      const bz = wz(b.y);
      rig.group.position.set(bx, ballY, bz);
      rig.coreMesh.rotation.x += b.vy * 25e-5;
      rig.coreMesh.rotation.z -= b.vx * 25e-5;
      rig.shadowDisc.position.set(bx, 0.032, bz);
      const shadowScale = 1 - elevFrac * 0.3;
      rig.shadowDisc.scale.setScalar(shadowScale);
      if (dynReflect > 0.05) {
        const reflectHue = (engine.time * (isWizard ? 0.72 : 0.34) + bIdx * 0.22 + (bx + 6) * 0.03) % 1;
        rig.coreMat.color.setHex(15791871);
        rig.coreMat.emissive.setHSL(reflectHue, 0.92, 0.52);
        rig.coreMat.emissiveIntensity = (isWizard ? 0.36 : 0.24) * dynReflect;
        rig.coreMat.metalness = 0.94;
        rig.coreMat.roughness = 0.07;
        rig.coreMat.envMapIntensity = 1.65 + dynReflect * 0.5;
      } else {
        rig.coreMat.color.setHex(15397112);
        rig.coreMat.emissive.setHex(0);
        rig.coreMat.emissiveIntensity = 0;
        rig.coreMat.metalness = 0.96;
        rig.coreMat.roughness = 0.08;
        rig.coreMat.envMapIntensity = 1.65;
      }
      if (!primaryLightSet) {
        this.ballLight.position.set(bx, ballY + 0.45, bz);
        if (isDynamicBallLight) {
          this.ballLight.intensity = isWizard || engine.telemetry.prismaticSourceActive ? 6.2 : 4.8;
          this.ballLight.color.setHSL(engine.time * 0.55 % 1, 0.92, 0.62);
        } else {
          this.ballLight.intensity = 1.6;
          this.ballLight.color.setHex(14412542);
        }
        primaryLightSet = true;
      }
      for (let i = 0; i < trailArr.length; i++) {
        const m = trailArr[i];
        if (i < b.trail.length) {
          const tr = b.trail[i];
          const ratio = (i + 1) / b.trail.length;
          m.visible = true;
          const ty = tr.elev === 1 ? 1.22 : 0.22;
          m.position.set(wx(tr.x), ty, wz(tr.y));
          const sc = (0.28 + ratio * 0.62) * (isDynamicBallLight ? 1.05 : 0.8);
          m.scale.setScalar(sc);
          const mat = m.material;
          if (isDynamicBallLight) {
            mat.color.setHSL((tr.hue / 360 + engine.time * 0.25) % 1, 0.92, 0.58);
            mat.opacity = ratio * 0.24;
          } else {
            mat.color.setHex(13358561);
            mat.opacity = ratio * 0.16;
          }
        } else {
          m.visible = false;
        }
      }
    }
    if (!primaryLightSet) {
      this.ballLight.intensity = 0;
    }
    for (let i = 0; i < this.shockwavePool.length; i++) {
      const m = this.shockwavePool[i];
      if (i < engine.shockwaves.length) {
        const sw = engine.shockwaves[i];
        m.visible = true;
        m.position.set(wx(sw.x), 0.14, wz(sw.y));
        const rad = Math.max(0.05, sw.radius * S);
        m.scale.set(rad, rad, 1);
        const mat = m.material;
        mat.color.set(sw.color);
        mat.opacity = Math.max(0, sw.life / sw.maxLife);
      } else {
        m.visible = false;
      }
    }
    for (let i = 0; i < this.sparkPool.length; i++) {
      const m = this.sparkPool[i];
      if (i < engine.particles.length) {
        const pt = engine.particles[i];
        const frac = Math.max(0, pt.life / Math.max(0.01, pt.maxLife));
        const sx = wx(pt.x);
        const sz = wz(pt.y);
        m.visible = true;
        m.position.set(sx, 0.14 + Math.sin(frac * Math.PI) * 0.3, sz);
        m.rotation.set(engine.time * 7 + i, engine.time * 6, i * 0.5);
        const sc = (0.35 + frac * 0.75) * Math.min(1.15, pt.size / 2.6);
        m.scale.setScalar(sc);
        let ballClearanceMult = 1;
        for (let bIdx = 0; bIdx < engine.balls.length; bIdx++) {
          const b = engine.balls[bIdx];
          if (b.trappedDoorId) continue;
          const dx = pt.x - b.x;
          const dy = pt.y - b.y;
          if (dx * dx + dy * dy < 24 * 24) {
            ballClearanceMult = 0.28;
            break;
          }
        }
        const mat = m.material;
        mat.color.set(pt.color);
        mat.opacity = frac * 0.84 * ballClearanceMult;
      } else {
        m.visible = false;
      }
    }
    const auroraOn = engine.meteorStorm.active;
    if (auroraOn !== this.lastAuroraActive) {
      this.lastAuroraActive = auroraOn;
      if (auroraOn && this.auroraTexture) {
        this.backdropMat.map = this.auroraTexture;
        this.backdropMat.color.setHex(15398655);
        this.backdropMat.needsUpdate = true;
      } else {
        const rawCityTex = this.artTextures.get(this.currentCityId);
        if (rawCityTex) {
          this.backdropMat.map = rawCityTex;
          this.backdropMat.color.setHex(8820408);
          this.backdropMat.needsUpdate = true;
        }
      }
    }
    if (auroraOn) {
      const aHue = (0.46 + Math.sin(engine.time * 1.4) * 0.16 + 1) % 1;
      const bHue = (0.82 + Math.cos(engine.time * 1.1) * 0.12 + 1) % 1;
      this.accentOverheadLight.color.setHSL(aHue, 0.95, 0.56);
      this.accentOverheadLight.intensity = 11.5;
      this.leftCabinetLight.color.setHSL(aHue, 0.95, 0.55);
      this.rightCabinetLight.color.setHSL(bHue, 0.95, 0.55);
      this.underglowLeft.color.setHSL(aHue, 0.95, 0.52);
      this.underglowRight.color.setHSL(bHue, 0.95, 0.52);
    }
    const debrisList = engine.meteorStorm.debris;
    for (let i = 0; i < this.meteorPool.length; i++) {
      const mp = this.meteorPool[i];
      if (auroraOn && i < debrisList.length) {
        const d = debrisList[i];
        mp.group.visible = true;
        mp.group.position.set(wx(d.x), 0.36 + Math.sin(engine.time * 5 + i) * 0.08, wz(d.y));
        mp.core.rotation.set(d.spin, d.spin * 1.3, d.spin * 0.7);
        const h = (d.hue + engine.time * 90) % 360 / 360;
        mp.coreMat.emissive.setHSL(h, 0.98, 0.58);
        mp.coreMat.emissiveIntensity = 1.35 + Math.sin(engine.time * 8 + i) * 0.35;
        mp.haloMat.color.setHSL(h, 0.98, 0.62);
        mp.tailMat.color.setHSL((h + 0.25) % 1, 0.95, 0.58);
      } else {
        mp.group.visible = false;
      }
    }
    if (this.xr?.active) {
      this.xr.update();
      this.xr.render();
      return;
    }
    this.composer.render();
    this.renderHudOverlay(engine);
  }
  renderHudOverlay(engine) {
    const ctx = this.hudCtx;
    const w = this.viewW;
    const h = this.viewH;
    ctx.clearRect(0, 0, w, h);
    if (engine.videoMode.active) {
      this.drawVideoModeOverlay(ctx, engine.videoMode, engine.time, w, h);
    }
    if (engine.telemetry.multiballBuildupTimer > 0 && engine.screen === "playing") {
      const bw = Math.min(w - 24, 480);
      const bh = 54;
      const bx = (w - bw) * 0.5;
      const by = 10;
      const pulse = 0.5 + 0.5 * Math.sin(engine.time * 18);
      const hue = engine.time * 280 % 360;
      const borderCol = `hsl(${hue}, 100%, ${55 + pulse * 15}%)`;
      const secs = Math.max(0.1, engine.telemetry.multiballBuildupTimer).toFixed(1);
      ctx.save();
      ctx.fillStyle = "rgba(8, 6, 22, 0.94)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 3.2;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = "#ffd400";
      ctx.font = "bold 17px Audiowide, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("\u26A1 MULTIBALL! GET READY! \u26A1", w * 0.5, by + 22);
      ctx.fillStyle = "#00e5ff";
      ctx.font = "bold 12px SpaceMono, monospace";
      ctx.fillText(`EXTRA BALLS LAUNCHING IN ${secs}s`, w * 0.5, by + 42);
      ctx.restore();
    } else if (engine.callout) {
      const c = engine.callout;
      const alpha = Math.min(1, c.timer * 2.5);
      const bw = Math.min(w - 24, 460);
      const bh = 48;
      const bx = (w - bw) * 0.5;
      const by = 10;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(6, 8, 18, 0.9)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = c.color;
      ctx.font = "bold 14px Audiowide, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(c.title, w * 0.5, by + 19);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 11px SpaceMono, monospace";
      ctx.fillText(c.subtitle, w * 0.5, by + 37);
      ctx.restore();
    } else if (engine.screen === "playing" && !engine.videoMode.active) {
      const bw = Math.min(w - 24, 460);
      const bh = 32;
      const bx = (w - bw) * 0.5;
      const by = 10;
      const borderCol = engine.telemetry.prismaticSourceActive ? `hsl(${engine.time * 240 % 360}, 100%, 60%)` : engine.balls.length >= 2 ? "#39ff14" : "#00e5ff";
      ctx.save();
      ctx.fillStyle = "rgba(6, 9, 20, 0.84)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = borderCol;
      ctx.font = "bold 11px SpaceMono, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(engine.telemetry.lockObjectiveText, w * 0.5, by + bh * 0.5);
      ctx.restore();
    }
  }
  drawVideoModeOverlay(ctx, vm, time, viewW, viewH) {
    ctx.save();
    const w = Math.min(viewW - 32, 480);
    const h = Math.min(viewH - 80, 480);
    const x = (viewW - w) * 0.5;
    const y = (viewH - h) * 0.5;
    ctx.fillStyle = "rgba(5, 7, 15, 0.94)";
    ctx.fillRect(x, y, w, h);
    const borderGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    borderGrad.addColorStop(0, "#ff2e93");
    borderGrad.addColorStop(0.35, "#ffd400");
    borderGrad.addColorStop(0.7, "#00e5ff");
    borderGrad.addColorStop(1, "#39ff14");
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.rect(x + 2, y + 2, w - 4, h - 4);
    ctx.clip();
    this.drawGear(ctx, x + 80, y + 150, 56, 12, vm.gearAngle, "rgba(255, 212, 0, 0.25)");
    this.drawGear(ctx, x + 180, y + 215, 44, 10, -vm.gearAngle * 1.25, "rgba(255, 123, 0, 0.22)");
    this.drawGear(ctx, x + w - 75, y + 170, 62, 14, -vm.gearAngle * 0.9, "rgba(0, 229, 255, 0.22)");
    ctx.strokeStyle = vm.style === "wireframe" ? "rgba(0, 229, 255, 0.35)" : "rgba(255, 46, 147, 0.25)";
    ctx.lineWidth = 1.2;
    const horizonY = y + h * 0.38;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5 + i * 22, horizonY);
      ctx.lineTo(x + w * 0.5 + i * 105, y + h);
      ctx.stroke();
    }
    for (let row = 0; row < 8; row++) {
      const ry = horizonY + Math.pow((row + time * 2 % 1) / 8, 1.7) * (h - h * 0.38);
      ctx.beginPath();
      ctx.moveTo(x, ry);
      ctx.lineTo(x + w, ry);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffd400";
    ctx.font = "bold 17px Audiowide, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("4TH-WALL VIDEO MODE", x + w * 0.5, y + 32);
    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 11px SpaceMono, monospace";
    const promptLine = vm.promptText.length > 48 ? `${vm.promptText.slice(0, 48)}...` : vm.promptText;
    ctx.fillText(promptLine, x + w * 0.5, y + 54);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px SpaceMono, monospace";
    ctx.fillText(`TIME: ${vm.timeLeft.toFixed(1)}s   BONUS: +${vm.scoreEarned.toLocaleString()}`, x + w * 0.5, y + 78);
    const playX = x + 32;
    const playW = w - 64;
    const playTop = y + 98;
    const playH = h - 140;
    for (const node of vm.nodes) {
      if (node.caught || node.y < 0 || node.y > 1.05) continue;
      const nx = playX + (node.x * 0.5 + 0.5) * playW;
      const ny = playTop + node.y * playH;
      ctx.save();
      ctx.translate(nx, ny);
      if (node.kind === "prism") {
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(12, 9);
        ctx.lineTo(-12, 9);
        ctx.closePath();
        ctx.fillStyle = `hsl(${node.hue}, 100%, 60%)`;
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.strokeStyle = "#ff1744";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-9, -9);
        ctx.lineTo(9, 9);
        ctx.moveTo(9, -9);
        ctx.lineTo(-9, 9);
        ctx.stroke();
      }
      ctx.restore();
    }
    const cx = playX + (vm.cursorX * 0.5 + 0.5) * playW;
    const cy = playTop + 0.82 * playH;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(-34, 9);
    ctx.lineTo(0, -15);
    ctx.lineTo(34, 9);
    ctx.closePath();
    ctx.fillStyle = "rgba(0, 229, 255, 0.35)";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
    ctx.font = "bold 11px ChakraPetch, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PRESS LEFT / RIGHT FLIPPERS TO STEER PRISM COLLECTOR", x + w * 0.5, y + h - 16);
    ctx.restore();
  }
  drawGear(ctx, cx, cy, radius, teeth, angle, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = i / (teeth * 2) * Math.PI * 2;
      const r = i % 2 === 0 ? radius : radius * 0.82;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
};

// tables-src/prismatic/src/ui.ts
var INITIALS_CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
var FALLBACK_PLAY_URL = "https://play.prismatic-pinball.example";
var ArcadeUIController = class {
  constructor(engine, cb) {
    this.selectedPlayers = 1;
    this.openDrawer = "none";
    this.preloadedArt = [];
    this.loadedArtImages = /* @__PURE__ */ new Map();
    this.artCanvases = /* @__PURE__ */ new Map();
    // Leaderboard & Game Over session state
    this.initialsChars = ["A", "A", "A"];
    this.activeInitialSlot = 0;
    this.scoreSavedForSession = false;
    this.highlightedEntryId = null;
    this.wasGameOver = false;
    this.lastGameOverScore = 0;
    this.lastGameOverWinnerLabel = "P1";
    this.modePillBtns = /* @__PURE__ */ new Map();
    this.lastScoreFeedTopId = -1;
    this.lastScienceId = -1;
    this.lbCharBtns = [];
    this.engine = engine;
    this.cb = cb;
    const byId = (id) => {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing UI element #${id}`);
      return el;
    };
    const optById = (id) => document.getElementById(id);
    this.skillShotMeter = optById("skill-shot-meter");
    this.ssmNeedle = optById("ssm-needle");
    this.ssmStatus = optById("ssm-status");
    this.titleOverlay = byId("title-overlay");
    this.gameoverOverlay = byId("gameover-overlay");
    this.drawerBackdrop = byId("drawer-backdrop");
    this.remixDrawer = byId("remix-drawer");
    this.tycoonDrawer = byId("tycoon-drawer");
    this.cabinetBg = byId("cabinet-bg");
    this.backglassFrame = optById("backglass-frame");
    this.backglassDecalLayer = optById("backglass-decal-layer");
    this.backglassImg = byId("backglass-img");
    this.backglassCanvas = optById("backglass-canvas");
    this.leftPosterFrame = optById("left-poster-frame");
    this.leftPosterImg = optById("left-poster-img");
    this.leftPosterCanvas = optById("left-poster-canvas");
    this.leftPosterTitle = optById("left-poster-title");
    this.leftPosterSub = optById("left-poster-sub");
    this.mobileBackglassImg = byId("mobile-bg-img");
    this.rightArtFrame = optById("right-art-frame");
    this.rightArtImg = optById("right-art-img");
    this.rightArtCanvas = optById("right-art-canvas");
    this.titleHeroImg = optById("title-hero-img");
    this.titleHeroCanvas = optById("title-hero-canvas");
    this.gameoverArtImg = optById("gameover-art-img");
    this.gameoverArtCanvas = optById("gameover-art-canvas");
    this.tycoonArtImg = optById("tycoon-art-img");
    this.tycoonArtCanvas = optById("tycoon-art-canvas");
    this.remixPreviewBg = optById("remix-preview-bg");
    this.remixPreviewBgCanvas = optById("remix-preview-bg-canvas");
    this.remixPreviewPf = optById("remix-preview-pf");
    this.remixPreviewPfCanvas = optById("remix-preview-pf-canvas");
    this.remixPreviewBgLabel = optById("remix-preview-bg-label");
    this.remixPreviewPfLabel = optById("remix-preview-pf-label");
    this.titleArtStrip = optById("title-art-strip");
    this.backglassTitle = byId("backglass-title");
    this.modePillGrid = optById("mode-pill-grid");
    this.scoreP1 = byId("score-p1");
    this.scoreP2 = byId("score-p2");
    this.p1Card = byId("p1-card");
    this.p2Card = byId("p2-card");
    this.ballVal = byId("ball-val");
    this.multVal = byId("mult-val");
    this.creditsVal = byId("credits-val");
    this.highScoreVal = byId("highscore-val");
    this.mobileScore = byId("mobile-score");
    this.mobileScoreDelta = optById("mobile-score-delta");
    this.mobileBall = byId("mobile-ball");
    this.mobileCredits = byId("mobile-credits");
    this.scoreFeedList = optById("score-feed-list");
    this.scoreFeedLastMult = optById("score-feed-last-mult");
    this.scienceCard = optById("science-overlay-card");
    this.scienceCanvas = optById("science-diagram-canvas");
    this.scienceTitle = optById("science-title");
    this.scienceFormula = optById("science-formula");
    this.evoBulbs = [byId("evo-0"), byId("evo-1"), byId("evo-2")];
    this.mobileEvoBulbs = [byId("mevo-0"), byId("mevo-1"), byId("mevo-2")];
    this.ballsLeds = [0, 1, 2, 3, 4].map((i) => byId(`balls-led-${i}`));
    this.steelLeds = [0, 1, 2, 3, 4].map((i) => byId(`steel-led-${i}`));
    this.lockLeds = [0, 1, 2].map((i) => optById(`lock-led-${i}`)).filter((el) => Boolean(el));
    this.lockQuadLed = optById("lock-led-quad");
    this.cavesVal = optById("caves-val");
    this.cluesVal = optById("clues-val");
    this.boardCollectVal = optById("board-collect-val");
    this.ballsInPlayVal = optById("balls-in-play-val");
    this.flipperPowerVal = optById("flipper-power-val");
    this.prismaticBar = optById("prismatic-bar");
    this.prismaticPct = optById("prismatic-pct");
    this.prismaticBtn = optById("prismatic-source-btn");
    this.wizardBar = optById("wizard-bar");
    this.wizardProgressVal = optById("wizard-progress-val");
    this.postLeftPill = optById("post-left-pill");
    this.postRightPill = optById("post-right-pill");
    this.rightModeBadge = optById("right-mode-badge");
    this.physModVal = optById("phys-mod-val");
    this.ebStatusVal = optById("eb-status-val");
    this.comboVal = byId("combo-val");
    this.portalBar = byId("portal-bar");
    this.portalPct = byId("portal-pct");
    this.rampCounts = [byId("ramp-0"), byId("ramp-1"), byId("ramp-2")];
    this.vaultStatus = optById("vault-status");
    this.lastEventVal = byId("last-event-val");
    this.gameoverSummary = byId("gameover-summary");
    this.tycoonCreditsVal = byId("tycoon-credits-val");
    this.tycoonList = byId("tycoon-list");
    this.backglassGrid = byId("backglass-grid");
    this.backglassDecalGrid = optById("backglass-decal-grid");
    this.frontCabinetArtGrid = optById("front-cabinet-art-grid");
    this.cityGrid = byId("city-grid");
    this.artStyleGrid = optById("art-style-grid");
    this.wireframeArtGrid = optById("wireframe-art-grid");
    this.videoPresetGrid = byId("video-preset-grid");
    this.customPromptInput = byId("custom-prompt-input");
    this.toggleGridChk = byId("toggle-grid");
    this.toggleClearTableChk = optById("toggle-clear-table");
    this.toggleVoiceChk = byId("toggle-voice");
    this.toggleBgmChk = byId("toggle-bgm");
    this.toggleSfxChk = byId("toggle-sfx");
    this.bgmQuickBtn = optById("bgm-quick-btn");
    this.ambientVolSlider = optById("ambient-vol-slider");
    this.lbEntryBox = optById("lb-entry-box");
    this.lbEntryTitle = optById("lb-entry-title");
    this.lbCharBtns = [0, 1, 2].map((i) => optById(`lb-char-${i}`));
    this.lbSaveBtn = optById("lb-save-btn");
    this.leaderboardList = optById("go-leaderboard-list");
    this.screenshotBtn = optById("go-screenshot-btn");
    this.shareBtn = optById("go-share-btn");
    this.shareStatusEl = optById("go-share-status");
    this.preloadArtwork();
    this.populateModePills();
    this.bindControls();
    this.populateTitleGallery();
    this.populateRemixDrawer();
    this.renderTycoonList();
    this.applyVisualTheme();
    this.syncHUD();
  }
  onTextureImageLoaded(artId, img) {
    if (!img || img.naturalWidth === 0) return;
    this.loadedArtImages.set(artId, img);
    this.repaintAllArtCanvases();
  }
  drawImageCoverToCanvas(canvas, img, cssFilter = "none") {
    if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) return;
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(160, Math.round((rect.width || canvas.clientWidth || 240) * Math.min(window.devicePixelRatio || 1, 2)));
    const ch = Math.max(88, Math.round((rect.height || canvas.clientHeight || 132) * Math.min(window.devicePixelRatio || 1, 2)));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const ctx = canvas.getContext("2d");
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
    canvas.style.opacity = "1";
  }
  paintSlotCanvas(slotKey, canvas, artId, applyStyle = true) {
    if (!canvas) return;
    this.artCanvases.set(slotKey, { canvas, artId, applyStyle });
    const img = this.loadedArtImages.get(artId);
    if (img && img.naturalWidth > 0) {
      const artStyle = getArtStyleById(this.engine.remix.artStyleId);
      this.drawImageCoverToCanvas(canvas, img, applyStyle ? artStyle.cssFilter : "none");
    }
  }
  repaintAllArtCanvases() {
    const artStyle = getArtStyleById(this.engine.remix.artStyleId);
    for (const [, entry] of this.artCanvases.entries()) {
      const img = this.loadedArtImages.get(entry.artId);
      if (img && img.naturalWidth > 0) {
        this.drawImageCoverToCanvas(entry.canvas, img, entry.applyStyle ? artStyle.cssFilter : "none");
      }
    }
  }
  preloadArtwork() {
    this.preloadedArt = EVO_ART_CATALOG.map((art) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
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
    auroraImg.crossOrigin = "anonymous";
    auroraImg.decoding = "async";
    auroraImg.onload = () => {
      if (auroraImg.naturalWidth > 0) {
        this.loadedArtImages.set("__aurora_sky__", auroraImg);
      }
    };
    auroraImg.src = "assets/art/aurora_sky.jpg";
    this.preloadedArt.push(auroraImg);
  }
  populateModePills() {
    if (!this.modePillGrid) return;
    this.modePillGrid.innerHTML = "";
    this.modePillBtns.clear();
    for (const mode of GAME_MODES) {
      const modeArt = getArtById(mode.artId);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mode-pill-btn";
      btn.style.setProperty("--mode-c", mode.primaryColor);
      btn.style.backgroundImage = `url('${modeArt.src}')`;
      const cvs = document.createElement("canvas");
      cvs.className = "art-canvas";
      btn.appendChild(cvs);
      const iconSpan = document.createElement("span");
      iconSpan.textContent = mode.icon;
      const nameSpan = document.createElement("span");
      nameSpan.textContent = mode.shortName;
      btn.appendChild(iconSpan);
      btn.appendChild(nameSpan);
      btn.title = `${mode.name} \u2014 ${mode.ruleTag}`;
      this.paintSlotCanvas(`mode_${mode.id}`, cvs, mode.artId, false);
      btn.addEventListener("click", () => {
        this.cb.onUnlockAudio();
        this.cb.onSelectMode(mode.id);
      });
      this.modePillGrid.appendChild(btn);
      this.modePillBtns.set(mode.id, btn);
    }
  }
  populateTitleGallery() {
    if (!this.titleArtStrip) return;
    this.titleArtStrip.innerHTML = "";
    const artStyle = getArtStyleById(this.engine.remix.artStyleId);
    for (const art of EVO_ART_CATALOG.slice(0, 8)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `title-art-btn ${this.engine.remix.backglassId === art.id ? "selected" : ""}`;
      btn.title = `${art.title} \u2014 Click to preview on cabinet`;
      const img = document.createElement("img");
      img.crossOrigin = "anonymous";
      img.src = art.src;
      img.alt = art.title;
      img.loading = "eager";
      img.style.filter = artStyle.cssFilter;
      img.onerror = () => {
        if (!img.src.endsWith("evo_prism_portal.jpg")) {
          img.src = "assets/art/evo_prism_portal.jpg";
        }
      };
      btn.appendChild(img);
      const cvs = document.createElement("canvas");
      cvs.className = "art-canvas";
      btn.appendChild(cvs);
      this.paintSlotCanvas(`title_thumb_${art.id}`, cvs, art.id, true);
      btn.addEventListener("click", () => {
        this.engine.remix.backglassId = art.id;
        this.applyVisualTheme();
        this.populateTitleGallery();
        this.populateRemixDrawer();
        this.cb.onUpdateRemix();
      });
      this.titleArtStrip.appendChild(btn);
    }
  }
  bindControls() {
    const mode1Btn = document.getElementById("mode-1p-btn");
    const mode2Btn = document.getElementById("mode-2p-btn");
    const startBtn = document.getElementById("start-btn");
    const playAgainBtn = document.getElementById("play-again-btn");
    const selectPlayers = (count) => {
      this.selectedPlayers = count;
      mode1Btn?.classList.toggle("active", count === 1);
      mode2Btn?.classList.toggle("active", count === 2);
    };
    mode1Btn?.addEventListener("click", () => selectPlayers(1));
    mode2Btn?.addEventListener("click", () => selectPlayers(2));
    startBtn?.addEventListener("click", () => {
      this.cb.onUnlockAudio();
      this.closeDrawers();
      this.cb.onStartGame(this.selectedPlayers);
      this.syncHUD();
    });
    playAgainBtn?.addEventListener("click", () => {
      this.cb.onUnlockAudio();
      this.closeDrawers();
      this.cb.onStartGame(this.selectedPlayers);
      this.syncHUD();
    });
    document.querySelectorAll('[data-open-drawer="remix"]').forEach(
      (btn) => btn.addEventListener("click", () => {
        this.cb.onUnlockAudio();
        this.openModal("remix");
      })
    );
    document.querySelectorAll('[data-open-drawer="tycoon"]').forEach(
      (btn) => btn.addEventListener("click", () => {
        this.cb.onUnlockAudio();
        this.openModal("tycoon");
      })
    );
    document.querySelectorAll('[data-action="cycle-city"]').forEach(
      (btn) => btn.addEventListener("click", () => {
        this.cb.onUnlockAudio();
        this.cb.onCycleCity();
        this.applyVisualTheme();
        this.populateRemixDrawer();
      })
    );
    document.querySelectorAll('[data-action="video-mode"]').forEach(
      (btn) => btn.addEventListener("click", () => {
        this.cb.onUnlockAudio();
        this.closeDrawers();
        this.cb.onTriggerVideoMode();
      })
    );
    document.querySelectorAll('[data-action="prismatic-source"]').forEach(
      (btn) => btn.addEventListener("click", () => {
        this.cb.onUnlockAudio();
        this.closeDrawers();
        this.cb.onTriggerPrismaticSource();
      })
    );
    document.querySelectorAll('[data-action="meteor-storm"]').forEach(
      (btn) => btn.addEventListener("click", () => {
        this.cb.onUnlockAudio();
        this.closeDrawers();
        this.cb.onTriggerMeteorStorm();
      })
    );
    document.querySelectorAll('[data-action="cycle-camera"]').forEach(
      (btn) => btn.addEventListener("click", () => {
        this.cb.onUnlockAudio();
        this.cb.onCycleCamera();
      })
    );
    document.querySelectorAll('[data-action="export-art-pack"]').forEach(
      (btn) => btn.addEventListener("click", () => {
        this.cb.onUnlockAudio();
        const manifest = buildArtPackageManifest(this.engine.remix);
        const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "prismatic-art-package.json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1e3);
        this.engine.triggerCallout(
          "ART PACKAGE EXPORTED",
          `BACKGLASS + PLAYFIELD + 3D WIREFRAME (${manifest.wireframe3D.style.title})`,
          "#00e5ff"
        );
      })
    );
    document.querySelectorAll("[data-close-drawer]").forEach(
      (btn) => btn.addEventListener("click", () => this.closeDrawers())
    );
    this.drawerBackdrop.addEventListener("click", (e) => {
      if (e.target === this.drawerBackdrop) this.closeDrawers();
    });
    this.customPromptInput.value = this.engine.remix.customPrompt;
    this.customPromptInput.addEventListener("input", () => {
      this.engine.remix.customPrompt = this.customPromptInput.value.slice(0, 120);
      this.cb.onUpdateRemix();
    });
    this.toggleGridChk.checked = this.engine.remix.wireframeGrid;
    this.toggleGridChk.addEventListener("change", () => {
      this.engine.remix.wireframeGrid = this.toggleGridChk.checked;
      this.cb.onUpdateRemix();
    });
    if (this.toggleClearTableChk) {
      this.toggleClearTableChk.checked = Boolean(this.engine.remix.clearTableMode);
      this.toggleClearTableChk.addEventListener("change", () => {
        this.engine.remix.clearTableMode = Boolean(this.toggleClearTableChk?.checked);
        this.cb.onUpdateRemix();
      });
    }
    this.toggleVoiceChk.checked = this.engine.remix.voiceoversEnabled;
    this.toggleVoiceChk.addEventListener("change", () => {
      this.engine.remix.voiceoversEnabled = this.toggleVoiceChk.checked;
      this.cb.onUpdateRemix();
    });
    const syncMusicBtnLabel = () => {
      if (this.bgmQuickBtn) {
        this.bgmQuickBtn.textContent = this.engine.remix.bgmEnabled ? "MUSIC: ON" : "MUSIC: MUTE";
        this.bgmQuickBtn.classList.toggle("primary", this.engine.remix.bgmEnabled);
      }
      this.toggleBgmChk.checked = this.engine.remix.bgmEnabled;
      if (this.ambientVolSlider) {
        this.ambientVolSlider.value = String(Math.round((this.engine.remix.ambientVolume ?? 0.72) * 100));
      }
    };
    syncMusicBtnLabel();
    this.toggleBgmChk.addEventListener("change", () => {
      this.cb.onUnlockAudio();
      this.engine.remix.bgmEnabled = this.toggleBgmChk.checked;
      syncMusicBtnLabel();
      this.cb.onUpdateRemix();
    });
    this.bgmQuickBtn?.addEventListener("click", () => {
      this.cb.onUnlockAudio();
      this.engine.remix.bgmEnabled = !this.engine.remix.bgmEnabled;
      syncMusicBtnLabel();
      this.cb.onUpdateRemix();
    });
    this.ambientVolSlider?.addEventListener("input", () => {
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
    this.toggleSfxChk.addEventListener("change", () => {
      this.engine.remix.sfxEnabled = this.toggleSfxChk.checked;
      this.cb.onUpdateRemix();
    });
    const customArtInput = document.getElementById("custom-art-upload");
    customArtInput?.addEventListener("change", () => {
      const file = customArtInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : "";
        if (!dataUrl) return;
        const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().toUpperCase().slice(0, 22) || "CUSTOM ART";
        const art = registerCustomArt({
          id: `custom_${Date.now()}`,
          title: cleanName,
          subtitle: "Community Remix \u2022 Creative Commons: CC:BY",
          src: dataUrl,
          accentColor: "#00e5ff",
          beamHue: 192,
          cityBonusLabel: "REMIX +25%"
        });
        this.cb.onRegisterCustomArt(art);
        this.engine.remix.backglassId = art.id;
        this.engine.remix.cityId = art.id;
        this.applyVisualTheme();
        this.populateRemixDrawer();
        this.cb.onUpdateRemix();
        this.engine.triggerCallout(`ART ADDED: ${art.title}`, "APPLIED TO BACKGLASS & PLAYFIELD", "#00e5ff");
      };
      reader.readAsDataURL(file);
      customArtInput.value = "";
    });
    const bindHold = (id, down, up) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.cb.onUnlockAudio();
        el.classList.add("pressed");
        down();
      });
      const release = (e) => {
        e.preventDefault();
        el.classList.remove("pressed");
        up();
      };
      el.addEventListener("pointerup", release);
      el.addEventListener("pointercancel", release);
      el.addEventListener("pointerleave", release);
    };
    bindHold(
      "touch-left-btn",
      () => this.cb.onFlipperInput("left", true),
      () => this.cb.onFlipperInput("left", false)
    );
    bindHold(
      "touch-right-btn",
      () => this.cb.onFlipperInput("right", true),
      () => this.cb.onFlipperInput("right", false)
    );
    bindHold(
      "touch-plunge-btn",
      () => this.cb.onPlungerInput(true),
      () => this.cb.onPlungerInput(false)
    );
    const nudgeBtn = document.getElementById("touch-nudge-btn");
    nudgeBtn?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.cb.onUnlockAudio();
      this.cb.onNudgeInput();
    });
    document.querySelectorAll("[data-lb-up]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const slot = Number(btn.dataset.lbUp || 0);
        this.cycleInitialChar(slot, 1);
      });
    });
    document.querySelectorAll("[data-lb-down]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const slot = Number(btn.dataset.lbDown || 0);
        this.cycleInitialChar(slot, -1);
      });
    });
    this.lbCharBtns.forEach((btn, idx) => {
      btn?.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.activeInitialSlot = idx;
        this.renderInitialsSlots();
      });
    });
    this.lbSaveBtn?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.submitLeaderboardInitials();
    });
    window.addEventListener("keydown", (e) => {
      if (this.engine.screen !== "gameover" || this.isDrawerOpen()) return;
      if (document.activeElement && document.activeElement.tagName === "INPUT") return;
      if (this.scoreSavedForSession) {
        if (e.key === "Enter") {
          e.preventDefault();
          this.cb.onUnlockAudio();
          this.closeDrawers();
          this.cb.onStartGame(this.selectedPlayers);
          this.syncHUD();
        }
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        this.submitLeaderboardInitials();
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        this.activeInitialSlot = Math.max(0, this.activeInitialSlot - 1);
        this.renderInitialsSlots();
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        this.cycleInitialChar(this.activeInitialSlot, 1);
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        this.cycleInitialChar(this.activeInitialSlot, -1);
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        this.activeInitialSlot = Math.max(0, this.activeInitialSlot - 1);
        this.renderInitialsSlots();
        return;
      }
      if (e.key === "ArrowRight") {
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
    this.screenshotBtn?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.downloadScoreScreenshot();
    });
    this.shareBtn?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      void this.shareScore();
    });
  }
  cycleInitialChar(slot, dir) {
    const idx = Math.max(0, Math.min(2, slot));
    this.activeInitialSlot = idx;
    const cur = INITIALS_CHARSET.indexOf(this.initialsChars[idx]);
    const next = (cur + dir + INITIALS_CHARSET.length) % INITIALS_CHARSET.length;
    this.initialsChars[idx] = INITIALS_CHARSET[next];
    this.renderInitialsSlots();
  }
  renderInitialsSlots() {
    this.lbCharBtns.forEach((btn, idx) => {
      if (!btn) return;
      btn.textContent = this.initialsChars[idx];
      btn.classList.toggle("active-slot", idx === this.activeInitialSlot);
    });
  }
  submitLeaderboardInitials() {
    if (this.scoreSavedForSession) return;
    const initials = this.initialsChars.join("");
    const saved = this.cb.onSaveLeaderboardScore(initials, this.lastGameOverScore);
    this.scoreSavedForSession = true;
    this.highlightedEntryId = saved ? saved.id : null;
    if (this.lbEntryBox) {
      this.lbEntryBox.classList.add("hidden");
    }
    this.renderLeaderboardList();
    this.setShareStatus(`SAVED ${initials} \u2014 ${this.lastGameOverScore.toLocaleString()} PTS!`);
  }
  renderLeaderboardList() {
    if (!this.leaderboardList) return;
    const entries = this.cb.onGetLeaderboard();
    this.leaderboardList.innerHTML = "";
    const head = document.createElement("div");
    head.className = "lb-row lb-head";
    head.innerHTML = '<span>#</span><span>INIT</span><span style="text-align:right">SCORE</span>';
    this.leaderboardList.appendChild(head);
    entries.slice(0, MAX_LEADERBOARD_ENTRIES).forEach((entry, i) => {
      const row = document.createElement("div");
      const isHighlight = this.highlightedEntryId !== null && entry.id === this.highlightedEntryId;
      row.className = `lb-row${i === 0 ? " rank-1" : ""}${isHighlight ? " highlight" : ""}`;
      row.innerHTML = `<span class="lb-rank">${i + 1}</span><span class="lb-init">${entry.initials}</span><span class="lb-score">${entry.score.toLocaleString()}</span>`;
      this.leaderboardList.appendChild(row);
    });
  }
  setShareStatus(msg) {
    if (!this.shareStatusEl) return;
    this.shareStatusEl.textContent = msg;
  }
  getSharePlayUrl() {
    try {
      const href = window.location.href;
      if (/^https?:\/\//i.test(href) && !/localhost|127\.0\.0\.1/i.test(href)) {
        return href;
      }
    } catch {
    }
    return FALLBACK_PLAY_URL;
  }
  downloadScoreScreenshot() {
    const W = 1200;
    const H = 675;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const drawCover = (img, dx, dy, dw, dh, biasY = 0.5) => {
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
    const baseGrad = ctx.createLinearGradient(0, 0, W, H);
    baseGrad.addColorStop(0, "#050817");
    baseGrad.addColorStop(0.42, "#0c1230");
    baseGrad.addColorStop(0.75, "#190b2e");
    baseGrad.addColorStop(1, "#060814");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, W, H);
    const auroraImg = this.loadedArtImages.get("__aurora_sky__");
    if (auroraImg && auroraImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.62;
      drawCover(auroraImg, 0, 0, W, H, 0.35);
      ctx.restore();
    }
    const bgArt = getArtById(this.engine.remix.backglassId);
    const bgImg = this.loadedArtImages.get(bgArt.id);
    if (bgImg && bgImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.globalCompositeOperation = "screen";
      drawCover(bgImg, 0, 0, W, H, 0.5);
      ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const blooms = [
      [210, 140, 420, "rgba(0, 229, 255, 0.34)"],
      [540, 560, 460, "rgba(255, 46, 147, 0.28)"],
      [980, 160, 440, "rgba(168, 85, 247, 0.32)"],
      [1040, 540, 380, "rgba(57, 255, 20, 0.18)"],
      [600, 90, 360, "rgba(255, 212, 0, 0.22)"]
    ];
    for (const [bx, by, br, col] of blooms) {
      const rg = ctx.createRadialGradient(bx, by, 10, bx, by, br);
      rg.addColorStop(0, col);
      rg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }
    const rayColors = ["#ff1744", "#ff7b00", "#ffd400", "#39ff14", "#00e5ff", "#7c4dff", "#ff2e93"];
    const originX = 334;
    const originY = 345;
    rayColors.forEach((rc, idx) => {
      const angle = -0.58 + idx * 0.19;
      ctx.save();
      ctx.translate(originX, originY);
      ctx.rotate(angle);
      const rayGrad = ctx.createLinearGradient(0, 0, 920, 0);
      rayGrad.addColorStop(0, rc);
      rayGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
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
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, 220, W * 0.5, H * 0.5, W * 0.72);
    vig.addColorStop(0, "rgba(4, 7, 18, 0.08)");
    vig.addColorStop(1, "rgba(3, 5, 12, 0.78)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    const drawRainbow = (y, h) => {
      const rg = ctx.createLinearGradient(0, 0, W, 0);
      rg.addColorStop(0, "#ff1744");
      rg.addColorStop(0.18, "#ff7b00");
      rg.addColorStop(0.36, "#ffd400");
      rg.addColorStop(0.54, "#39ff14");
      rg.addColorStop(0.74, "#00e5ff");
      rg.addColorStop(0.88, "#7c4dff");
      rg.addColorStop(1, "#ff2e93");
      ctx.fillStyle = rg;
      ctx.fillRect(0, y, W, h);
    };
    drawRainbow(0, 8);
    drawRainbow(H - 8, 8);
    ctx.strokeStyle = "rgba(226, 232, 240, 0.36)";
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 20, W - 36, H - 40);
    const initials = this.initialsChars.join("");
    const scoreStr = this.lastGameOverScore.toLocaleString();
    ctx.textAlign = "left";
    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 13px SpaceMono, monospace";
    ctx.fillText("\u2605 3D RETRO-FUTURISTIC VIRTUAL PINBALL SOUVENIR \u2605", 46, 54);
    const titleGrad = ctx.createLinearGradient(46, 62, 420, 102);
    titleGrad.addColorStop(0, "#ffd400");
    titleGrad.addColorStop(0.5, "#ffffff");
    titleGrad.addColorStop(1, "#00e5ff");
    ctx.fillStyle = titleGrad;
    ctx.font = "bold 42px Audiowide, sans-serif";
    ctx.fillText("PRISMATIC", 46, 98);
    const mode = getGameModeById(this.engine.activeModeId);
    ctx.textAlign = "right";
    ctx.fillStyle = "#f472b6";
    ctx.font = "bold 14px Audiowide, sans-serif";
    ctx.fillText(`${mode.icon} ${mode.name} \u2022 ${bgArt.title}`, W - 46, 92);
    const tx = 46;
    const ty = 118;
    const tw = 582;
    const th = 486;
    ctx.save();
    ctx.shadowColor = "rgba(0, 229, 255, 0.45)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#060a18";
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
    const capGrad = ctx.createLinearGradient(0, ty + th - 76, 0, ty + th);
    capGrad.addColorStop(0, "rgba(5, 8, 20, 0)");
    capGrad.addColorStop(1, "rgba(5, 8, 20, 0.88)");
    ctx.fillStyle = capGrad;
    ctx.fillRect(tx + 3, ty + th - 76, tw - 6, 73);
    ctx.restore();
    const frameGrad = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
    frameGrad.addColorStop(0, "#00e5ff");
    frameGrad.addColorStop(0.5, "#ffd400");
    frameGrad.addColorStop(1, "#ff2e93");
    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 3;
    ctx.strokeRect(tx, ty, tw, th);
    ctx.textAlign = "left";
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 12px SpaceMono, monospace";
    ctx.fillText("LIVE 3D CABINET CAPTURE", tx + 16, ty + th - 16);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd400";
    ctx.font = "bold 12px SpaceMono, monospace";
    ctx.fillText(
      this.engine.remix.clearTableMode ? "CLEAR WIREFRAME MODE" : `PLAYFIELD: ${getArtById(this.engine.remix.cityId).title}`,
      tx + tw - 16,
      ty + th - 16
    );
    const rx = 650;
    const ry = 118;
    const rw = 504;
    const rh = 486;
    ctx.fillStyle = "rgba(7, 11, 24, 0.86)";
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = "rgba(0, 229, 255, 0.65)";
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, rw, rh);
    const cardCx = rx + rw * 0.5;
    ctx.textAlign = "center";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 12px Audiowide, sans-serif";
    ctx.fillText("PLAYER INITIALS", cardCx, ry + 34);
    ctx.save();
    ctx.shadowColor = "rgba(57, 255, 20, 0.55)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#39ff14";
    ctx.font = "bold 54px Audiowide, sans-serif";
    ctx.fillText(initials, cardCx, ry + 94);
    ctx.restore();
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 12px Audiowide, sans-serif";
    ctx.fillText("FINAL SCORE", cardCx, ry + 124);
    ctx.save();
    ctx.shadowColor = "rgba(255, 212, 0, 0.45)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffd400";
    ctx.font = "bold 42px SpaceMono, monospace";
    ctx.fillText(scoreStr, cardCx, ry + 174);
    ctx.restore();
    const p = this.engine.players[0];
    const statItems = [
      { label: "BEST", val: this.engine.highScore.toLocaleString(), col: "#00e5ff" },
      { label: "RAMPS", val: String(p.totalRampHits), col: "#ff2e93" },
      { label: "MULTIBALLS", val: String(p.multiballCount), col: "#ffd400" }
    ];
    const pillW = 148;
    const pillGap = 12;
    const pillsStartX = rx + (rw - (pillW * 3 + pillGap * 2)) * 0.5;
    statItems.forEach((st, idx) => {
      const px = pillsStartX + idx * (pillW + pillGap);
      const py = ry + 194;
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.fillRect(px, py, pillW, 48);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(px, py, pillW, 48);
      ctx.textAlign = "center";
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 10px SpaceMono, monospace";
      ctx.fillText(st.label, px + pillW * 0.5, py + 17);
      ctx.fillStyle = st.col;
      ctx.font = "bold 16px SpaceMono, monospace";
      ctx.fillText(st.val, px + pillW * 0.5, py + 38);
    });
    ctx.strokeStyle = "rgba(255, 46, 147, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx + 22, ry + 260);
    ctx.lineTo(rx + rw - 22, ry + 260);
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.fillStyle = "#00e5ff";
    ctx.font = "bold 14px Audiowide, sans-serif";
    ctx.fillText("TOP LEADERBOARD", rx + 24, ry + 286);
    const topEntries = this.cb.onGetLeaderboard().slice(0, 5);
    topEntries.forEach((entry, idx) => {
      const ly = ry + 322 + idx * 34;
      const isHl = this.highlightedEntryId !== null && entry.id === this.highlightedEntryId;
      if (isHl) {
        ctx.fillStyle = "rgba(0, 229, 255, 0.22)";
        ctx.fillRect(rx + 18, ly - 21, rw - 36, 28);
      }
      ctx.font = "bold 17px SpaceMono, monospace";
      ctx.fillStyle = idx === 0 ? "#ffd400" : "#94a3b8";
      ctx.textAlign = "left";
      ctx.fillText(`#${idx + 1}`, rx + 26, ly);
      ctx.fillStyle = isHl ? "#39ff14" : "#ffffff";
      ctx.fillText(entry.initials, rx + 78, ly);
      ctx.fillStyle = "#ffd400";
      ctx.textAlign = "right";
      ctx.fillText(entry.score.toLocaleString(), rx + rw - 26, ly);
    });
    ctx.textAlign = "left";
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 13px ChakraPetch, sans-serif";
    ctx.fillText("Art & Design by Evo \u2022 Creative Commons: CC:BY", 46, H - 30);
    ctx.textAlign = "right";
    ctx.fillStyle = "#00e5ff";
    ctx.font = "12px SpaceMono, monospace";
    ctx.fillText(this.getSharePlayUrl(), W - 46, H - 30);
    try {
      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `prismatic-score-${initials}-${this.lastGameOverScore}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      this.setShareStatus(`SAVED 3D SOUVENIR PNG FOR ${initials}!`);
    } catch {
      this.setShareStatus("SCREENSHOT EXPORT UNAVAILABLE");
    }
  }
  async shareScore() {
    const initials = this.initialsChars.join("");
    const scoreStr = this.lastGameOverScore.toLocaleString();
    const playUrl = this.getSharePlayUrl();
    const shareText = `I scored ${scoreStr} (${initials}) on PRISMATIC 3D Pinball! Can you beat my score?`;
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "PRISMATIC \u2014 3D Virtual Pinball",
          text: shareText,
          url: playUrl
        });
        this.setShareStatus("SCORE SHARED!");
        return;
      } catch {
      }
    }
    const fullCopy = `${shareText} ${playUrl}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullCopy);
        this.setShareStatus("SCORE & LINK COPIED TO CLIPBOARD!");
        return;
      }
    } catch {
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = fullCopy;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      this.setShareStatus("SCORE & LINK COPIED!");
    } catch {
      this.setShareStatus(fullCopy);
    }
  }
  isDrawerOpen() {
    return this.openDrawer !== "none";
  }
  openModal(which) {
    this.openDrawer = which;
    this.drawerBackdrop.classList.add("open");
    this.remixDrawer.classList.toggle("active", which === "remix");
    this.tycoonDrawer.classList.toggle("active", which === "tycoon");
    if (which === "tycoon") this.renderTycoonList();
    if (which === "remix") this.populateRemixDrawer();
  }
  closeDrawers() {
    this.openDrawer = "none";
    this.drawerBackdrop.classList.remove("open");
    this.remixDrawer.classList.remove("active");
    this.tycoonDrawer.classList.remove("active");
  }
  applyVisualTheme() {
    const bgArt = getArtById(this.engine.remix.backglassId);
    const cityArt = getArtById(this.engine.remix.cityId);
    const artStyle = getArtStyleById(this.engine.remix.artStyleId);
    const mode = getGameModeById(this.engine.activeModeId);
    const setImgSrc = (img, src, applyStyle = true, frameEl = null) => {
      if (!img) return;
      img.crossOrigin = "anonymous";
      img.loading = "eager";
      img.decoding = "async";
      img.style.display = "block";
      img.style.opacity = "1";
      img.style.visibility = "visible";
      img.onerror = () => {
        const fallback = "assets/art/evo_prism_portal.jpg";
        if (img.getAttribute("src") !== fallback) {
          img.src = fallback;
        }
        if (frameEl) {
          frameEl.style.backgroundImage = `url('${fallback}')`;
        }
      };
      if (img.getAttribute("src") !== src || img.complete && img.naturalWidth === 0) {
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
    this.paintSlotCanvas("backglass", this.backglassCanvas, bgArt.id, true);
    this.paintSlotCanvas("left_poster", this.leftPosterCanvas, cityArt.id, true);
    this.paintSlotCanvas("right_art", this.rightArtCanvas, cityArt.id, true);
    this.paintSlotCanvas("title_hero", this.titleHeroCanvas, bgArt.id, true);
    this.paintSlotCanvas("gameover_art", this.gameoverArtCanvas, bgArt.id, true);
    this.paintSlotCanvas("tycoon_art", this.tycoonArtCanvas, cityArt.id, true);
    this.paintSlotCanvas("remix_bg", this.remixPreviewBgCanvas, bgArt.id, true);
    this.paintSlotCanvas("remix_pf", this.remixPreviewPfCanvas, cityArt.id, true);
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
    this.backglassTitle.textContent = this.engine.telemetry.multiballBuildupTimer > 0 ? "\u26A1 MULTIBALL! GET READY!" : this.engine.telemetry.wizardModeActive ? "\u26A1 WIZARD MULTIBALL!" : this.engine.balls.length >= 2 ? "\u26A1 MULTIBALL ACTIVE!" : `${mode.icon} ${mode.name}`;
    this.cabinetBg.style.backgroundImage = `url('${cityArt.src}')`;
    document.documentElement.style.setProperty(
      "--prism-accent",
      this.engine.telemetry.wizardModeActive ? "#ff2e93" : mode.primaryColor
    );
  }
  renderBackglassDecal(decalId) {
    if (!this.backglassDecalLayer) return;
    const decal = getBackglassDecalById(decalId);
    if (decal.id === "classic_chrome") {
      this.backglassDecalLayer.innerHTML = `<svg viewBox="0 0 260 110" width="100%" height="100%" preserveAspectRatio="none"><rect x="4" y="4" width="252" height="102" fill="none" stroke="${decal.accentColor}" stroke-opacity="0.55" stroke-width="1.5"/><path d="M4 18 L18 4 M242 4 L256 18 M4 92 L18 106 M242 106 L256 92" stroke="${decal.secondaryColor}" stroke-width="2" stroke-opacity="0.7"/></svg>`;
      return;
    }
    if (decal.id === "prism_starburst") {
      this.backglassDecalLayer.innerHTML = `<svg viewBox="0 0 260 110" width="100%" height="100%" preserveAspectRatio="none"><g stroke-opacity="0.55" stroke-width="1.4"><line x1="130" y1="55" x2="0" y2="0" stroke="${decal.accentColor}"/><line x1="130" y1="55" x2="260" y2="0" stroke="${decal.secondaryColor}"/><line x1="130" y1="55" x2="0" y2="110" stroke="#00e5ff"/><line x1="130" y1="55" x2="260" y2="110" stroke="#39ff14"/></g><polygon points="130,14 156,55 130,96 104,55" fill="none" stroke="${decal.accentColor}" stroke-width="2" stroke-opacity="0.72"/></svg>`;
      return;
    }
    if (decal.id === "laser_horizon") {
      this.backglassDecalLayer.innerHTML = `<svg viewBox="0 0 260 110" width="100%" height="100%" preserveAspectRatio="none"><line x1="0" y1="74" x2="260" y2="74" stroke="${decal.accentColor}" stroke-width="1.6" stroke-opacity="0.7"/><path d="M20 110 L90 74 M130 110 L130 74 M240 110 L170 74" stroke="${decal.secondaryColor}" stroke-width="1.4" stroke-opacity="0.65"/><polygon points="50,20 72,56 28,56" fill="none" stroke="${decal.accentColor}" stroke-width="1.8" stroke-opacity="0.75"/><polygon points="210,20 232,56 188,56" fill="none" stroke="${decal.secondaryColor}" stroke-width="1.8" stroke-opacity="0.75"/></svg>`;
      return;
    }
    this.backglassDecalLayer.innerHTML = `<svg viewBox="0 0 260 110" width="100%" height="100%" preserveAspectRatio="none"><circle cx="130" cy="52" r="34" fill="none" stroke="${decal.accentColor}" stroke-width="2.2" stroke-opacity="0.78"/><circle cx="130" cy="52" r="24" fill="none" stroke="${decal.secondaryColor}" stroke-width="1.5" stroke-dasharray="6 4" stroke-opacity="0.75"/><path d="M12 52 H92 M168 52 H248" stroke="#ffd400" stroke-width="1.8" stroke-opacity="0.75"/></svg>`;
  }
  populateRemixDrawer() {
    const activeArtStyle = getArtStyleById(this.engine.remix.artStyleId);
    const activeBgArt = getArtById(this.engine.remix.backglassId);
    const attachFallback = (container) => {
      container.querySelectorAll("img").forEach((img) => {
        img.crossOrigin = "anonymous";
        img.onerror = () => {
          if (!img.src.endsWith("evo_prism_portal.jpg")) {
            img.src = "assets/art/evo_prism_portal.jpg";
          }
        };
      });
    };
    this.backglassGrid.innerHTML = "";
    for (const art of EVO_ART_CATALOG) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `art-tile ${this.engine.remix.backglassId === art.id ? "selected" : ""}`;
      btn.innerHTML = `<div class="art-thumb" style="background-image:url('${art.src}')"><img src="${art.src}" crossorigin="anonymous" alt="${art.title}" loading="eager" decoding="async" style="filter:${activeArtStyle.cssFilter}"><canvas class="art-canvas"></canvas></div><span>${art.title}</span>`;
      const cvs = btn.querySelector("canvas");
      this.paintSlotCanvas(`remix_bg_tile_${art.id}`, cvs, art.id, true);
      btn.addEventListener("click", () => {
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
      this.backglassDecalGrid.innerHTML = "";
      for (const decal of BACKGLASS_DECAL_CATALOG) {
        const unlocked = artTier >= decal.unlockTier;
        const selected = this.engine.remix.backglassDecalId === decal.id;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `preset-btn ${selected ? "selected" : ""} ${unlocked ? "" : "locked"}`;
        btn.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
            <strong style="color:${decal.accentColor}">${decal.title}</strong>
            <span class="lock-tier-tag ${unlocked ? "unlocked" : ""}">${unlocked ? "UNLOCKED" : `UPG LV ${decal.unlockTier}`}</span>
          </div>
          <span>${decal.subtitle}</span>
        `;
        btn.addEventListener("click", () => {
          if (!unlocked) {
            this.engine.triggerCallout("DECAL LOCKED", `UPGRADE MODULAR ART TO LV ${decal.unlockTier}`, "#ff2e93");
            return;
          }
          this.engine.remix.backglassDecalId = decal.id;
          this.applyVisualTheme();
          this.populateRemixDrawer();
          this.cb.onUpdateRemix();
          this.engine.triggerCallout(`DECAL: ${decal.title}`, "BACKGLASS OVERLAY APPLIED", decal.accentColor);
        });
        this.backglassDecalGrid.appendChild(btn);
      }
    }
    if (this.frontCabinetArtGrid) {
      this.frontCabinetArtGrid.innerHTML = "";
      for (const fArt of FRONT_CABINET_ART_CATALOG) {
        const unlocked = artTier >= fArt.unlockTier;
        const selected = this.engine.remix.frontCabinetArtId === fArt.id;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `preset-btn ${selected ? "selected" : ""} ${unlocked ? "" : "locked"}`;
        btn.innerHTML = `
          <div style="height:18px;width:100%;margin-bottom:4px;border:1px solid rgba(255,255,255,0.22);background:linear-gradient(90deg, ${fArt.primaryColor} 0%, ${fArt.secondaryColor} 55%, ${fArt.accentColor} 100%)"></div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
            <strong style="color:${fArt.accentColor}">${fArt.title}</strong>
            <span class="lock-tier-tag ${unlocked ? "unlocked" : ""}">${unlocked ? "UNLOCKED" : `UPG LV ${fArt.unlockTier}`}</span>
          </div>
          <span>${fArt.subtitle}</span>
        `;
        btn.addEventListener("click", () => {
          if (!unlocked) {
            this.engine.triggerCallout("CABINET ART LOCKED", `UPGRADE MODULAR ART TO LV ${fArt.unlockTier}`, "#ff2e93");
            return;
          }
          this.engine.remix.frontCabinetArtId = fArt.id;
          this.applyVisualTheme();
          this.populateRemixDrawer();
          this.cb.onUpdateRemix();
          this.engine.triggerCallout(`CABINET ART: ${fArt.title}`, "FRONT APRON APPLIED", fArt.accentColor);
        });
        this.frontCabinetArtGrid.appendChild(btn);
      }
    }
    this.cityGrid.innerHTML = "";
    for (const art of EVO_ART_CATALOG) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `art-tile ${this.engine.remix.cityId === art.id ? "selected" : ""}`;
      btn.innerHTML = `<div class="art-thumb" style="background-image:url('${art.src}')"><img src="${art.src}" crossorigin="anonymous" alt="${art.title}" loading="eager" decoding="async" style="filter:${activeArtStyle.cssFilter}"><canvas class="art-canvas"></canvas></div><span>${art.title}</span><small>${art.cityBonusLabel}</small>`;
      const cvs = btn.querySelector("canvas");
      this.paintSlotCanvas(`remix_pf_tile_${art.id}`, cvs, art.id, true);
      btn.addEventListener("click", () => {
        this.engine.remix.cityId = art.id;
        this.applyVisualTheme();
        this.populateRemixDrawer();
        this.cb.onUpdateRemix();
      });
      this.cityGrid.appendChild(btn);
    }
    attachFallback(this.cityGrid);
    if (this.artStyleGrid) {
      this.artStyleGrid.innerHTML = "";
      for (const style of ART_STYLE_FILTERS) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `art-tile ${this.engine.remix.artStyleId === style.id ? "selected" : ""}`;
        btn.innerHTML = `<div class="art-thumb"><img src="${activeBgArt.src}" alt="${style.title}" loading="eager" decoding="async" style="filter:${style.cssFilter}"></div><span style="color:${style.accentColor}">${style.title}</span><small>${style.subtitle}</small>`;
        btn.addEventListener("click", () => {
          this.engine.remix.artStyleId = style.id;
          this.applyVisualTheme();
          this.populateTitleGallery();
          this.populateRemixDrawer();
          this.cb.onUpdateRemix();
          this.engine.triggerCallout(`ART STYLE: ${style.title}`, "PRISMATIC SPIN APPLIED", style.accentColor);
        });
        this.artStyleGrid.appendChild(btn);
      }
      attachFallback(this.artStyleGrid);
    }
    if (this.wireframeArtGrid) {
      this.wireframeArtGrid.innerHTML = "";
      for (const wf of WIREFRAME_ART_CATALOG) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `preset-btn ${this.engine.remix.wireframeArtId === wf.id ? "selected" : ""}`;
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
        btn.addEventListener("click", () => {
          this.engine.remix.wireframeArtId = wf.id;
          this.populateRemixDrawer();
          this.cb.onUpdateRemix();
          this.engine.triggerCallout(`3D WIREFRAME: ${wf.title}`, "ART PACKAGE UPDATED", wf.gridColor);
        });
        this.wireframeArtGrid.appendChild(btn);
      }
    }
    this.videoPresetGrid.innerHTML = "";
    for (const preset of VIDEO_MODE_PRESETS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `preset-btn ${this.engine.remix.videoPresetId === preset.id ? "selected" : ""}`;
      btn.innerHTML = `<strong>${preset.title}</strong><span>${preset.tagline}</span>`;
      btn.addEventListener("click", () => {
        this.engine.remix.videoPresetId = preset.id;
        this.populateRemixDrawer();
        this.cb.onUpdateRemix();
      });
      this.videoPresetGrid.appendChild(btn);
    }
  }
  renderTycoonList() {
    this.tycoonCreditsVal.textContent = `${this.engine.lifetimeCredits.toLocaleString()} CR`;
    this.tycoonList.innerHTML = "";
    for (const def of TYCOON_UPGRADES) {
      const lvl = this.engine.upgrades[def.key];
      const maxed = lvl >= def.maxLevel;
      const cost = getUpgradeCost(def, lvl);
      const canBuy = !maxed && this.engine.lifetimeCredits >= cost;
      const card = document.createElement("div");
      card.className = "upgrade-card";
      const pips = Array.from({ length: def.maxLevel }, (_, idx) => `<i class="pip ${idx < lvl ? "filled" : ""}" style="--pip-c:${def.accent}"></i>`).join("");
      card.innerHTML = `
        <div class="upgrade-info">
          <div class="upgrade-head">
            <strong style="color:${def.accent}">${def.name}</strong>
            <div class="pips">${pips}</div>
          </div>
          <p>${def.shortDesc}</p>
        </div>
        <button type="button" class="upgrade-buy-btn ${canBuy ? "" : "disabled"}" ${canBuy ? "" : "disabled"}>
          ${maxed ? "MAX" : `${cost} CR`}
        </button>
      `;
      const buyBtn = card.querySelector("button");
      buyBtn?.addEventListener("click", () => {
        if (!canBuy) return;
        this.cb.onBuyUpgrade(def.key);
        this.renderTycoonList();
      });
      this.tycoonList.appendChild(card);
    }
  }
  syncHUD() {
    const e = this.engine;
    const p = e.activePlayer;
    const mode = getGameModeById(e.activeModeId);
    const vaultReq = e.getVaultRampsRequired();
    this.titleOverlay.classList.toggle("hidden", e.screen !== "title");
    this.gameoverOverlay.classList.toggle("hidden", e.screen !== "gameover");
    const clearAmt = Math.max(0, Math.min(1, e.clearTableProgress));
    document.body.style.setProperty("--clear-table", clearAmt.toFixed(3));
    document.body.classList.toggle("clear-table-active", clearAmt >= 0.72);
    if (this.toggleClearTableChk && this.toggleClearTableChk.checked !== Boolean(e.remix.clearTableMode)) {
      this.toggleClearTableChk.checked = Boolean(e.remix.clearTableMode);
    }
    if (e.screen === "gameover") {
      if (!this.wasGameOver) {
        this.wasGameOver = true;
        this.scoreSavedForSession = false;
        this.highlightedEntryId = null;
        this.activeInitialSlot = 0;
        this.setShareStatus("");
        const p1Score = e.players[0].score;
        const p2Score = e.playerCount === 2 ? e.players[1].score : -1;
        this.lastGameOverScore = Math.max(p1Score, p2Score);
        this.lastGameOverWinnerLabel = e.playerCount === 2 ? p1Score >= p2Score ? "P1" : "P2" : "P1";
        const lb = this.cb.onGetLeaderboard();
        const qualifies = lb.length < MAX_LEADERBOARD_ENTRIES || this.lastGameOverScore >= (lb[lb.length - 1]?.score ?? 0);
        if (this.lbEntryBox) {
          this.lbEntryBox.classList.toggle("hidden", !qualifies);
        }
        if (this.lbEntryTitle) {
          this.lbEntryTitle.textContent = e.playerCount === 2 ? `\u2605 ${this.lastGameOverWinnerLabel} ENTER INITIALS \u2605` : "\u2605 TOP SCORE! ENTER INITIALS \u2605";
        }
        this.renderInitialsSlots();
        this.renderLeaderboardList();
        if (e.playerCount === 2) {
          const w = e.players[0].score >= e.players[1].score ? "P1 WINS!" : "P2 WINS!";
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
    this.backglassTitle.textContent = e.telemetry.multiballBuildupTimer > 0 ? "\u26A1 MULTIBALL! GET READY!" : e.telemetry.wizardModeActive ? "\u26A1 WIZARD MULTIBALL!" : e.balls.length >= 2 ? "\u26A1 MULTIBALL ACTIVE!" : `${mode.icon} ${mode.name}`;
    this.scoreP1.textContent = e.players[0].score.toLocaleString();
    this.scoreP2.textContent = e.players[1].score.toLocaleString();
    this.p1Card.classList.toggle("active-turn", e.activePlayerIndex === 0);
    this.p2Card.classList.toggle("active-turn", e.activePlayerIndex === 1);
    this.p2Card.classList.toggle("dimmed", e.playerCount === 1);
    this.ballVal.textContent = `${Math.min(p.ball, p.maxBalls)}/${p.maxBalls}`;
    this.multVal.textContent = e.balls.length >= 2 && e.telemetry.multiballMultiplier > 1 ? `${p.multiplier}\xD7${e.telemetry.multiballMultiplier}X` : `${p.multiplier}X`;
    this.creditsVal.textContent = `${e.lifetimeCredits.toLocaleString()}`;
    this.highScoreVal.textContent = e.highScore.toLocaleString();
    this.mobileScore.textContent = p.score.toLocaleString();
    this.mobileBall.textContent = e.balls.length > 1 ? `${e.balls.length}B` : `B${Math.min(p.ball, p.maxBalls)}`;
    this.mobileCredits.textContent = `${e.lifetimeCredits} CR`;
    for (const [id, btn] of this.modePillBtns.entries()) {
      btn.classList.toggle("active", id === e.activeModeId);
      btn.classList.toggle("completed", p.modesCompleted.includes(id));
    }
    if (this.wizardBar && this.wizardProgressVal) {
      if (e.telemetry.wizardModeActive) {
        const wPct = Math.max(0, Math.min(100, Math.round(e.telemetry.wizardModeTimer / 22 * 100)));
        this.wizardBar.style.width = `${wPct}%`;
        this.wizardBar.classList.add("active");
        this.wizardProgressVal.textContent = `\u26A1 ${Math.ceil(e.telemetry.wizardModeTimer)}s`;
        this.wizardProgressVal.style.color = "#ff2e93";
      } else {
        const q = e.getWizardQualification(p);
        this.wizardBar.style.width = `${q.pct}%`;
        this.wizardBar.classList.toggle("active", q.qualified);
        this.wizardProgressVal.textContent = q.qualified ? "READY [W]" : `${q.modes}/6 \u2022 ${q.pct}%`;
        this.wizardProgressVal.style.color = q.qualified ? "#39ff14" : "#ffd400";
      }
    }
    if (this.postLeftPill) {
      const lUp = e.sideLanePosts[0].active;
      this.postLeftPill.classList.toggle("up", lUp);
      this.postLeftPill.textContent = lUp ? "L-POST UP" : "L-POST OFF";
    }
    if (this.postRightPill) {
      const rUp = e.sideLanePosts[1].active;
      this.postRightPill.classList.toggle("up", rUp);
      this.postRightPill.textContent = rUp ? "R-POST UP" : "R-POST OFF";
    }
    for (let i = 0; i < 3; i++) {
      this.evoBulbs[i].classList.toggle("lit", p.evoLit[i]);
      this.mobileEvoBulbs[i].classList.toggle("lit", p.evoLit[i]);
    }
    const isMulti = e.balls.length >= 2;
    for (let i = 0; i < this.lockLeds.length; i++) {
      this.lockLeds[i].classList.toggle("lit", isMulti || i < p.locksLit);
    }
    if (this.lockQuadLed) {
      this.lockQuadLed.classList.toggle("lit", e.balls.length >= 4 || e.telemetry.prismaticSourceActive || e.telemetry.wizardModeActive);
    }
    if (this.ballsInPlayVal) {
      this.ballsInPlayVal.textContent = `${e.balls.length}`;
      this.ballsInPlayVal.style.color = e.balls.length >= 4 ? "#ff2e93" : e.balls.length >= 2 ? "#39ff14" : "#ffffff";
    }
    if (this.cavesVal) {
      this.cavesVal.textContent = `${p.cavesDiscovered.filter(Boolean).length}/2`;
    }
    if (this.cluesVal) {
      this.cluesVal.textContent = `${p.cluesFound.filter(Boolean).length}/4`;
    }
    if (this.physModVal) {
      const modParams = e.getPhysicsModParams();
      const shortMap = {
        none: "STD",
        turbo_flippers: "TURBO",
        low_grav_prism: "LOW-G",
        hyper_gravity: "HYPER",
        super_elastic: "ELASTIC"
      };
      this.physModVal.textContent = shortMap[e.activePhysicsModifier] || "STD";
      this.physModVal.style.color = modParams.color;
    }
    if (this.ebStatusVal) {
      if (p.ebLit) {
        this.ebStatusVal.textContent = `MOUTH ${Math.ceil(p.ebWindowTimer)}s`;
        this.ebStatusVal.style.color = "#39ff14";
      } else if (p.extraBallsEarned > 0) {
        this.ebStatusVal.textContent = `+${p.extraBallsEarned} EB`;
        this.ebStatusVal.style.color = "#ffd400";
      } else {
        const banksDone = (p.ebEvoDone ? 1 : 0) + (p.ebBallsDone ? 1 : 0) + (p.ebSteelDone ? 1 : 0);
        this.ebStatusVal.textContent = banksDone < 3 ? `EB ${banksDone}/3` : `RAMP ${p.ebRampStreak}/3`;
        this.ebStatusVal.style.color = banksDone === 3 ? "#ff7b00" : "#ffd400";
      }
    }
    if (this.boardCollectVal) {
      this.boardCollectVal.textContent = `${countBoardCollected(p.boardCollected)}/10`;
    }
    if (this.rightModeBadge) {
      this.rightModeBadge.textContent = e.telemetry.wizardModeActive ? `\u26A1 WIZARD 5X \u2022 ${Math.ceil(e.telemetry.wizardModeTimer)}s` : e.telemetry.prismaticSourceActive ? `\u{1F308} SOURCE ${Math.ceil(e.telemetry.prismaticSourceTimer)}s` : e.balls.length >= 2 ? `${e.balls.length}B \u2022 ${e.telemetry.multiballMultiplier}X \u2022 ${e.telemetry.physicsModifierLabel}` : `${mode.icon} ${mode.shortName} \u2022 ${mode.ruleTag}`;
    }
    if (this.flipperPowerVal) {
      this.flipperPowerVal.textContent = `${Math.round(e.telemetry.flipperPowerMult * 100)}%`;
      this.flipperPowerVal.style.color = e.telemetry.flipperPowerMode === "PRISMATIC" ? "#ff2e93" : e.telemetry.flipperPowerMode === "OVERDRIVE" ? "#ff7b00" : e.telemetry.flipperPowerMode === "COMBO" ? "#ffd400" : "#00e5ff";
    }
    const prisPct = e.telemetry.prismaticSourceActive ? Math.round(e.telemetry.prismaticSourceTimer / 25 * 100) : Math.round(p.prismaticCharge);
    if (this.prismaticBar) {
      this.prismaticBar.style.width = `${prisPct}%`;
      this.prismaticBar.classList.toggle("charged", prisPct >= 100 || e.telemetry.prismaticSourceActive);
    }
    if (this.prismaticPct) {
      this.prismaticPct.textContent = e.telemetry.prismaticSourceActive ? `${Math.ceil(e.telemetry.prismaticSourceTimer)}s` : `${prisPct}%`;
    }
    if (this.prismaticBtn) {
      this.prismaticBtn.classList.toggle("ready", prisPct >= 100 || e.telemetry.prismaticSourceActive);
    }
    const stormBtn = document.getElementById("meteor-storm-btn");
    if (stormBtn) {
      if (e.meteorStorm.active) {
        stormBtn.textContent = `\u2604\uFE0F ${Math.ceil(e.meteorStorm.timer)}s`;
        stormBtn.classList.add("ready");
      } else {
        stormBtn.textContent = "\u2604\uFE0F STORM";
        stormBtn.classList.remove("ready");
      }
    }
    for (let i = 0; i < 5; i++) {
      this.ballsLeds[i].classList.toggle("lit", p.ballsLit[i]);
      this.steelLeds[i].classList.toggle("lit", p.steelLit[i]);
    }
    this.comboVal.textContent = `${e.telemetry.comboChain}x`;
    const pct = Math.round(p.portalCharge);
    this.portalBar.style.width = `${pct}%`;
    this.portalBar.classList.toggle("charged", pct >= 100);
    this.portalPct.textContent = pct >= 100 ? "WARP" : `${pct}%`;
    for (let i = 0; i < 3; i++) {
      this.rampCounts[i].textContent = `${e.ramps[i].hits}`;
    }
    if (this.vaultStatus) {
      this.vaultStatus.textContent = e.trapDoors[0].open ? "OPEN" : `${p.vaultRampHits}/${vaultReq}`;
      this.vaultStatus.classList.toggle("open", e.trapDoors[0].open);
    }
    this.lastEventVal.textContent = e.telemetry.lastEvent;
    this.syncScoreFeed();
    this.syncScienceOverlay();
    this.syncSkillShotMeter();
  }
  syncSkillShotMeter() {
    if (!this.skillShotMeter) return;
    const e = this.engine;
    const hasPlungerBall = e.screen === "playing" && e.balls.some((b) => b.inPlunger);
    this.skillShotMeter.classList.toggle("visible", hasPlungerBall);
    if (!hasPlungerBall) {
      this.skillShotMeter.classList.remove("in-sweet");
      return;
    }
    const pull = Math.max(0, Math.min(1, e.plungerPull));
    const inSweet = pull >= SKILL_SHOT_SWEET_MIN && pull <= SKILL_SHOT_SWEET_MAX;
    this.skillShotMeter.classList.toggle("in-sweet", inSweet);
    if (this.ssmNeedle) {
      this.ssmNeedle.style.bottom = `${(pull * 100).toFixed(1)}%`;
    }
    const laneLetter = ["E", "V", "O"][e.telemetry.skillShotLane] || "V";
    if (this.ssmStatus) {
      if (inSweet && e.plungerCharging) {
        this.ssmStatus.textContent = `\u2605 RELEASE [${laneLetter}] \u2605`;
      } else if (e.plungerCharging) {
        this.ssmStatus.textContent = `[${laneLetter}] ${Math.round(pull * 100)}%`;
      } else {
        const isTouch = window.matchMedia?.("(pointer: coarse)").matches;
        this.ssmStatus.textContent = isTouch ? `AIM ${laneLetter} \u2022 HOLD` : `AIM ${laneLetter} \u2022 SPACE`;
      }
    }
  }
  syncScoreFeed() {
    const e = this.engine;
    const p = e.activePlayer;
    if (this.scoreFeedLastMult) {
      this.scoreFeedLastMult.textContent = e.balls.length >= 2 && e.telemetry.multiballMultiplier > 1 ? `${p.multiplier}\xD7${e.telemetry.multiballMultiplier}X` : `${p.multiplier}X`;
    }
    const latest = e.scoreFeed[0];
    if (this.mobileScoreDelta) {
      if (latest && latest.age < 2.2) {
        this.mobileScoreDelta.textContent = `+${latest.points.toLocaleString()}`;
        this.mobileScoreDelta.style.color = latest.color;
        this.mobileScoreDelta.classList.add("visible");
      } else {
        this.mobileScoreDelta.classList.remove("visible");
      }
    }
    if (!this.scoreFeedList) return;
    const topId = latest ? latest.id : 0;
    if (topId === this.lastScoreFeedTopId) return;
    this.lastScoreFeedTopId = topId;
    this.scoreFeedList.innerHTML = "";
    if (e.scoreFeed.length === 0) {
      const empty = document.createElement("div");
      empty.className = "score-feed-empty";
      empty.textContent = e.screen === "playing" ? "HIT TARGETS TO SCORE" : "LAUNCH BALL TO SCORE";
      this.scoreFeedList.appendChild(empty);
      return;
    }
    const visible = e.scoreFeed.slice(0, 3);
    visible.forEach((entry, idx) => {
      const row = document.createElement("div");
      row.className = `score-feed-row${idx === 0 ? " newest" : idx >= 2 ? " faded" : ""}`;
      row.style.setProperty("--sf-c", entry.color);
      const lbl = document.createElement("span");
      lbl.className = "score-feed-label";
      lbl.textContent = entry.label;
      const pts = document.createElement("span");
      pts.className = "score-feed-pts";
      pts.textContent = `+${entry.points.toLocaleString()}`;
      row.appendChild(lbl);
      row.appendChild(pts);
      this.scoreFeedList.appendChild(row);
    });
  }
  syncScienceOverlay() {
    const e = this.engine;
    const sci = e.activeScienceOverlay;
    const isActive = Boolean(sci && sci.timer > 0);
    const kind = sci ? sci.kind : "prism";
    const title = sci ? sci.title : "PRISM READY";
    const formula = sci ? sci.formula : "n\u2081sin\u03B8\u2081 = n\u2082sin\u03B8\u2082";
    const color = sci ? sci.color : "#00e5ff";
    if (this.scienceCard) {
      this.scienceCard.classList.toggle("active", isActive);
      this.scienceCard.style.setProperty("--sci-c", color);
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
  drawScienceDiagram(canvas, kind, time, active) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const dx = w * 0.5;
    const dy = h * 0.5;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = active ? 1 : 0.72;
    if (kind === "prism") {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dx - 17, dy + 5);
      ctx.lineTo(dx - 6, dy);
      ctx.stroke();
      const rays = ["#ff1744", "#ffd400", "#39ff14", "#00e5ff"];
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
      ctx.fillStyle = "rgba(0, 229, 255, 0.16)";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (kind === "wave") {
      ctx.strokeStyle = "rgba(255, 212, 0, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4, dy);
      ctx.lineTo(w - 4, dy);
      ctx.stroke();
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 4; x <= w - 4; x += 2) {
        const wy = dy + Math.sin((x - dx) * 0.35 + time * 7) * 9;
        if (x === 4) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    } else if (kind === "refract") {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(dx, 5);
      ctx.lineTo(dx, h - 5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, 9);
      ctx.lineTo(dx, dy);
      ctx.stroke();
      ctx.strokeStyle = "#ffd400";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(w - 9, h - 6);
      ctx.stroke();
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(dx, dy, 8, Math.PI * 0.18, Math.PI * 0.5);
      ctx.stroke();
    } else {
      const cols = ["#ff1744", "#ff7b00", "#ffd400", "#39ff14", "#00e5ff", "#d500f9"];
      cols.forEach((sc, si) => {
        ctx.fillStyle = sc;
        const pulse = active ? Math.sin(time * 6 + si * 0.9) * 3 : 0;
        const bh = Math.max(6, 12 + si * 7 % 14 + pulse);
        ctx.fillRect(5 + si * 6, h - 7 - bh, 4, bh);
      });
    }
    ctx.restore();
  }
};

// tables-src/xrkit/xrkit.ts
import * as THREE3 from "three";
var HAPTICS = {
  flipper_press: { steps: [[0.35, 22, 0]], priority: 1, cooldownMs: 30 },
  flipper_hit: { steps: [[0.55, 34, 0]], priority: 2, cooldownMs: 35 },
  bumper: { steps: [[0.7, 45, 0]], priority: 2, cooldownMs: 30 },
  slingshot: { steps: [[0.62, 28, 22], [0.42, 24, 0]], priority: 2, cooldownMs: 35 },
  target: { steps: [[0.5, 36, 0]], priority: 2, cooldownMs: 30 },
  drop_target: { steps: [[0.58, 40, 0]], priority: 2, cooldownMs: 30 },
  rollover: { steps: [[0.22, 16, 0]], priority: 1, cooldownMs: 40 },
  spinner: { steps: [[0.16, 12, 0]], priority: 1, cooldownMs: 45 },
  rail: { steps: [[0.3, 20, 0]], priority: 1, cooldownMs: 60 },
  launch: { steps: [[0.9, 70, 0]], priority: 3, cooldownMs: 120 },
  ramp: { steps: [[0.4, 30, 30], [0.55, 34, 30], [0.72, 44, 0]], priority: 3, cooldownMs: 80 },
  lock: { steps: [[0.6, 50, 60], [0.85, 80, 0]], priority: 4, cooldownMs: 150 },
  ball_save: { steps: [[0.5, 40, 50], [0.5, 40, 0]], priority: 3, cooldownMs: 200 },
  nudge: { steps: [[0.75, 70, 0]], priority: 3, cooldownMs: 90 },
  tilt_warning: { steps: [[1, 140, 110], [1, 140, 0]], priority: 5, cooldownMs: 300 },
  tilt: { steps: [[1, 600, 0]], priority: 6, cooldownMs: 600 },
  drain: { steps: [[0.6, 90, 60], [0.35, 160, 0]], priority: 4, cooldownMs: 300 },
  skill_shot: { steps: [[0.6, 40, 40], [0.8, 50, 40], [1, 90, 0]], priority: 4, cooldownMs: 150 },
  jackpot: { steps: [[0.8, 60, 40], [0.9, 60, 40], [1, 120, 0]], priority: 5, cooldownMs: 150 },
  extra_ball: { steps: [[0.8, 60, 40], [0.9, 60, 40], [1, 120, 0]], priority: 5, cooldownMs: 200 },
  multiball: { steps: [[1, 80, 50], [1, 80, 50], [1, 180, 0]], priority: 5, cooldownMs: 200 }
};
var BTN = { trigger: 0, squeeze: 1, thumbstick: 3, a: 4, b: 5 };
var _XRKit = class _XRKit {
  constructor(h) {
    this.h = h;
    this.rig = new THREE3.Group();
    this.camera = new THREE3.PerspectiveCamera(50, 1, 0.02, 400);
    this.session = null;
    this.stanceIndex = 0;
    this.panelButtons = [];
    this.hover = null;
    this.pressedButton = /* @__PURE__ */ new Map();
    this.flipping = /* @__PURE__ */ new Map();
    this.prevButtons = /* @__PURE__ */ new Map();
    this.lastHudDraw = 0;
    this.lastHudKey = "";
    this.fadeLevel = 0;
    this.fadeTarget = 0;
    this.lastUpdate = 0;
    this.heightOffsetM = 0;
    this.stickTilted = false;
    this.shadowFrame = 0;
    this.shadowAuto = true;
    this.pendingStance = -1;
    this.rays = [];
    this.handSpheres = [];
    this.raycaster = new THREE3.Raycaster();
    this.tmpM = new THREE3.Matrix4();
    this.tmpV = new THREE3.Vector3();
    this.pokeArmed = /* @__PURE__ */ new Map();
    this.button = null;
    this.launchHeld = false;
    // cabinet controls for hand tracking (rig-local metres)
    this.deck = new THREE3.Group();
    this.deckW = 0.6;
    this.knobFaceZ = 0.08;
    this.flipPressed = { left: false, right: false };
    this.knobRest = new THREE3.Vector3();
    this.knobGrab = null;
    this.knobSpring = 0;
    this.handState = /* @__PURE__ */ new Map();
    /** what holds each flipper up right now (controller triggers, side buttons, hand strikes): up while any does */
    this.flipHolds = { left: /* @__PURE__ */ new Set(), right: /* @__PURE__ */ new Set() };
    this.shoveCooldown = 0;
    // the right fifth of the strip is its VIEW button
    /** counts of hand actions, for tests (?xrtest exposes the kit as window.__xrkit) */
    this.stats = { buttonFlips: { left: 0, right: 0 }, strikes: { left: 0, right: 0 }, knobFires: 0, lastPower: 0, shoves: 0 };
    this.standParts = [];
    this.slab = null;
    this.bigPrompt = null;
    this.roomOrig = /* @__PURE__ */ new Map();
    this.legOrig = /* @__PURE__ */ new Map();
    this.fogDensity = -1;
    this.closedBefore = /* @__PURE__ */ new Map();
    /**
     * Square point sprites (dust motes, stars, rain drawn as THREE.Points without a texture) read as floating squares
     * once your head is among them, so in VR they get a soft round dot at half size; restored on exit.
     */
    this.pointsOrig = /* @__PURE__ */ new Map();
    this.dotTex = null;
    /**
     * A flat picture used as scene.background is drawn glued to the screen; in a headset that reads as a picture stuck
     * to your face. In VR it goes on a wide curved wall behind the table instead (part of the room, so it scales with it).
     */
    this.bgWall = null;
    this.bgSaved = null;
    this.bgColor = new THREE3.Color(0);
    // ------------------------------------------------------------------ rumble
    /** FULL, LOW or OFF; the panel's RUMBLE button cycles it and the choice is remembered on this device */
    this.rumbleLevel = (() => {
      try {
        const v = localStorage.getItem("xrkit:rumble");
        return v === "LOW" || v === "OFF" ? v : "FULL";
      } catch {
        return "FULL";
      }
    })();
    this.hapticLast = /* @__PURE__ */ new Map();
    this.hapticBusy = {
      left: { until: 0, priority: 0 },
      right: { until: 0, priority: 0 }
    };
    /** counts of rumbles sent, by pattern (for tests) */
    this.hapticLog = {};
    this.rig.name = "xr-rig";
    this.rig.add(this.camera);
    this.rig.visible = false;
    h.scene.add(this.rig);
    this.panelCanvas = document.createElement("canvas");
    this.panelCanvas.width = 1024;
    this.panelCanvas.height = 768;
    this.panelCtx = this.panelCanvas.getContext("2d");
    this.panelTex = new THREE3.CanvasTexture(this.panelCanvas);
    this.panelTex.colorSpace = THREE3.SRGBColorSpace;
    this.panelTex.anisotropy = 4;
    this.panel = new THREE3.Mesh(
      new THREE3.PlaneGeometry(0.64, 0.48),
      new THREE3.MeshBasicMaterial({ map: this.panelTex, transparent: true, toneMapped: false, fog: false, depthTest: true })
    );
    this.panel.renderOrder = 20;
    this.panel.position.set(-0.62, 1.32, -0.42);
    this.panel.rotation.y = 0.62;
    this.rig.add(this.panel);
    this.fade = new THREE3.Mesh(
      new THREE3.SphereGeometry(0.25, 16, 12),
      new THREE3.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, side: THREE3.BackSide, depthTest: false, fog: false, toneMapped: false })
    );
    this.fade.renderOrder = 99;
    this.camera.add(this.fade);
    for (let i = 0; i < 2; i++) {
      const g = new THREE3.BufferGeometry().setFromPoints([new THREE3.Vector3(0, 0, 0), new THREE3.Vector3(0, 0, -1)]);
      const line = new THREE3.Line(g, new THREE3.LineBasicMaterial({ color: 8386303, transparent: true, opacity: 0.75, fog: false, toneMapped: false }));
      line.visible = false;
      line.matrixAutoUpdate = false;
      this.rig.add(line);
      this.rays.push(line);
      const spheres = new THREE3.InstancedMesh(
        new THREE3.SphereGeometry(85e-4, 8, 6),
        new THREE3.MeshBasicMaterial({ color: i === 0 ? 10484223 : 16757740, fog: false, toneMapped: false }),
        25
      );
      spheres.visible = false;
      spheres.frustumCulled = false;
      this.rig.add(spheres);
      this.handSpheres.push(spheres);
    }
    this.cursor = new THREE3.Mesh(
      new THREE3.CircleGeometry(8e-3, 16),
      new THREE3.MeshBasicMaterial({ color: 16777215, fog: false, toneMapped: false, depthTest: false })
    );
    this.cursor.renderOrder = 30;
    this.cursor.visible = false;
    this.rig.add(this.cursor);
    const accent = new THREE3.Color(8386303);
    const dark = new THREE3.MeshStandardMaterial({ color: 1119004, roughness: 0.5, metalness: 0.6 });
    this.deckBody = new THREE3.Mesh(new THREE3.BoxGeometry(1, 0.07, 0.14), dark);
    this.deckPost = new THREE3.Mesh(new THREE3.CylinderGeometry(0.03, 0.05, 1, 16), dark);
    this.deck.add(this.deckBody, this.deckPost);
    const btnGeo = new THREE3.CylinderGeometry(0.019, 0.019, 0.016, 24);
    btnGeo.rotateZ(Math.PI / 2);
    const mk = (side) => {
      const m = new THREE3.MeshStandardMaterial({ color: 16777215, emissive: accent, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.2 });
      const b = new THREE3.Mesh(btnGeo, m);
      b.name = `xr-flip-${side}`;
      const bezel = new THREE3.Mesh(new THREE3.TorusGeometry(0.023, 4e-3, 8, 24), new THREE3.MeshStandardMaterial({ color: 14212582, metalness: 0.9, roughness: 0.2 }));
      bezel.rotation.y = Math.PI / 2;
      bezel.position.x = side === "left" ? 4e-3 : -4e-3;
      b.add(bezel);
      this.deck.add(b);
      return { b, m };
    };
    const L = mk("left");
    const R = mk("right");
    this.flipBtns = { left: L.b, right: R.b };
    this.flipBtnMats = { left: L.m, right: R.m };
    this.knob = new THREE3.Group();
    this.knob.name = "xr-plunger-knob";
    const rod = new THREE3.Mesh(new THREE3.CylinderGeometry(6e-3, 6e-3, 0.12, 12), new THREE3.MeshStandardMaterial({ color: 15265269, metalness: 0.95, roughness: 0.15 }));
    rod.rotation.x = Math.PI / 2;
    rod.position.z = -0.04;
    const ball = new THREE3.Mesh(new THREE3.SphereGeometry(0.021, 20, 14), new THREE3.MeshStandardMaterial({ color: 16726906, emissive: 16726906, emissiveIntensity: 0.25, roughness: 0.25, metalness: 0.3 }));
    ball.position.z = 0.025;
    this.knob.add(rod, ball);
    this.deck.add(this.knob);
    this.stripCanvas = document.createElement("canvas");
    this.stripCanvas.width = 1024;
    this.stripCanvas.height = 205;
    this.stripCtx = this.stripCanvas.getContext("2d");
    this.stripTex = new THREE3.CanvasTexture(this.stripCanvas);
    this.stripTex.colorSpace = THREE3.SRGBColorSpace;
    this.stripTex.anisotropy = 4;
    this.strip = new THREE3.Mesh(
      new THREE3.PlaneGeometry(_XRKit.STRIP_W, _XRKit.STRIP_H),
      new THREE3.MeshBasicMaterial({ map: this.stripTex, transparent: true, toneMapped: false, fog: false })
    );
    this.strip.name = "xr-glance-strip";
    this.strip.renderOrder = 21;
    this.strip.visible = false;
    this.rig.add(this.strip);
    this.deck.visible = false;
    this.rig.add(this.deck);
    this.buildStand();
    this.addEnterButton();
    if (/[?&]xrtest\b/.test(location.search)) window.__xrkit = this;
  }
  buildStand() {
    const room = this.h.room;
    const st = room?.stand;
    if (!room || !st) return;
    const f = this.h.playfield.frontCenter;
    const floorY = f.y - room.floorDepth;
    const table = room.table;
    table.updateMatrixWorld(true);
    const e = table.matrixWorld.elements;
    const size = st.legSize ?? this.h.playfield.width * 0.045;
    const mat = new THREE3.MeshStandardMaterial({ color: st.legColor ?? 3090983, roughness: 0.42, metalness: 0.72 });
    const geo = new THREE3.BoxGeometry(size, 1, size);
    room.legs = room.legs ?? [];
    for (const [x, z] of st.corners) {
      const floorLocal = (floorY - e[1] * x - e[9] * z - e[13]) / e[5];
      const hgt = st.topY - floorLocal;
      const leg = new THREE3.Mesh(geo, mat);
      leg.name = "xr-stand-leg";
      leg.scale.y = hgt;
      leg.position.set(x, st.topY - hgt / 2, z);
      leg.castShadow = true;
      leg.visible = false;
      table.add(leg);
      room.legs.push({ mesh: leg, topY: st.topY });
      this.standParts.push(leg);
    }
    if (st.floorColor !== void 0) {
      const floor = new THREE3.Mesh(
        new THREE3.CircleGeometry(this.h.playfield.width * 16, 64),
        new THREE3.MeshStandardMaterial({ color: st.floorColor, roughness: 0.94, metalness: 0.04 })
      );
      floor.name = "xr-stand-floor";
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(f.x, floorY, f.z);
      floor.receiveShadow = true;
      floor.visible = false;
      this.h.scene.add(floor);
      this.standParts.push(floor);
    }
  }
  buildSlab() {
    const room = this.h.room;
    const sl = room?.stand?.slab;
    if (!room || !sl || this.slab) return;
    const table = room.table;
    table.updateMatrixWorld(true);
    const inv = new THREE3.Matrix4().copy(table.matrixWorld).invert();
    const box = new THREE3.Box3();
    const tmp = new THREE3.Box3();
    table.traverse((o) => {
      const m = o;
      if (!m.isMesh || !m.geometry || this.standParts.includes(o) || !o.visible) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      tmp.copy(m.geometry.boundingBox).applyMatrix4(new THREE3.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      if (tmp.max.y < sl.topY - 0.5 || !isFinite(tmp.min.x)) return;
      box.union(tmp);
    });
    if (box.isEmpty()) return;
    const front = table.worldToLocal(this.h.playfield.frontCenter.clone()).z;
    const minZ = box.min.z;
    const maxZ = Math.min(box.max.z, front) - 0.02;
    const geo = new THREE3.BoxGeometry(1, 1, 1);
    const mat = new THREE3.MeshStandardMaterial({ color: sl.color ?? 2367518, roughness: 0.86, metalness: 0.08 });
    const slab = new THREE3.Mesh(geo, mat);
    slab.name = "xr-stand-slab";
    slab.receiveShadow = true;
    slab.scale.set(box.max.x - box.min.x, 1, maxZ - minZ);
    const cx = (box.min.x + box.max.x) / 2;
    const cz = (minZ + maxZ) / 2;
    const f = this.h.playfield.frontCenter;
    const floorY = f.y - room.floorDepth;
    const e = table.matrixWorld.elements;
    const floorLocal = (floorY - e[1] * cx - e[9] * cz - e[13]) / e[5];
    const hgt = sl.topY - floorLocal;
    slab.scale.y = hgt;
    slab.position.set(cx, sl.topY - hgt / 2, cz);
    table.add(slab);
    room.legs = room.legs ?? [];
    room.legs.push({ mesh: slab, topY: sl.topY });
    this.standParts.push(slab);
    this.slab = slab;
  }
  get active() {
    return this.session !== null;
  }
  get stanceName() {
    return this.h.stances[this.stanceIndex]?.name ?? "";
  }
  /** Render one frame: the table calls this in place of its composer while a session is active. */
  render() {
    this.h.renderer.render(this.h.scene, this.camera);
  }
  // ------------------------------------------------------------------ entering and leaving
  async addEnterButton() {
    const xr = navigator.xr;
    if (!xr) return;
    let ok = false;
    try {
      ok = await xr.isSessionSupported("immersive-vr");
    } catch {
      ok = false;
    }
    if (!ok) return;
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "ENTER VR";
    b.setAttribute("aria-label", "Play this table in VR");
    b.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:9999;padding:12px 18px;border-radius:10px;border:2px solid #7ff6ff;background:rgba(6,10,24,.86);color:#7ff6ff;font:700 15px/1 system-ui,sans-serif;letter-spacing:.12em;cursor:pointer;box-shadow:0 0 16px rgba(127,246,255,.45)";
    b.onclick = () => this.session ? this.session.end() : this.enter();
    document.body.appendChild(b);
    this.button = b;
    const params = new URLSearchParams(location.search);
    if (params.get("from") === "arcade") this.addArcadeLink();
    if (params.get("vr") === "1") {
      this.showBigPrompt();
      const offer = xr.offerSession;
      if (offer) {
        offer.call(xr, "immersive-vr", _XRKit.SESSION_INIT).then((session) => this.session ? session.end() : this.begin(session)).catch(() => {
        });
      }
    }
  }
  showBigPrompt() {
    const title = document.title.split(/[—|-]/)[0].trim() || "this table";
    const d = document.createElement("div");
    d.setAttribute("role", "dialog");
    d.setAttribute("aria-label", `Play ${title} in VR`);
    d.style.cssText = "position:fixed;inset:0;z-index:10000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:rgba(4,6,16,.78);backdrop-filter:blur(4px);font:600 16px/1.4 system-ui,sans-serif;color:#dff;text-align:center";
    const go = document.createElement("button");
    go.type = "button";
    go.textContent = `ENTER VR \xB7 ${title.toUpperCase()}`;
    go.style.cssText = "min-width:min(80vw,520px);padding:28px 36px;border-radius:22px;border:3px solid #7ff6ff;background:rgba(10,18,40,.95);color:#7ff6ff;font:800 clamp(20px,4vw,34px)/1.1 system-ui,sans-serif;letter-spacing:.08em;cursor:pointer;box-shadow:0 0 40px rgba(127,246,255,.5)";
    go.onclick = () => void this.enter();
    const hint = document.createElement("div");
    hint.textContent = "Pinch or tap to play in your headset. Hands: press the side buttons to flip, pull the knob to launch.";
    hint.style.cssText = "max-width:min(80vw,520px);opacity:.85";
    const flat = document.createElement("button");
    flat.type = "button";
    flat.textContent = "Play on the screen instead";
    flat.style.cssText = "background:none;border:0;color:#9fd;text-decoration:underline;font:600 15px system-ui,sans-serif;cursor:pointer";
    flat.onclick = () => this.hideBigPrompt();
    d.append(go, hint, flat);
    document.body.appendChild(d);
    this.bigPrompt = d;
  }
  hideBigPrompt() {
    this.bigPrompt?.remove();
    this.bigPrompt = null;
  }
  /** opened from Evo's Arcade: a way back on the flat page */
  addArcadeLink() {
    const a = document.createElement("a");
    a.href = new URL("../../?vr=1", location.href).href;
    a.textContent = "\u25C0 ARCADE";
    a.setAttribute("aria-label", "Back to Evo's Arcade");
    a.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:9999;padding:12px 16px;border-radius:10px;border:2px solid #ffd400;background:rgba(6,10,24,.86);color:#ffd400;font:700 15px/1 system-ui,sans-serif;letter-spacing:.1em;text-decoration:none";
    document.body.appendChild(a);
  }
  async enter() {
    const xr = navigator.xr;
    if (!xr || this.session) return;
    const session = await xr.requestSession("immersive-vr", _XRKit.SESSION_INIT);
    await this.begin(session);
  }
  async begin(session) {
    this.hideBigPrompt();
    const r = this.h.renderer;
    r.xr.enabled = true;
    r.xr.setReferenceSpaceType("local-floor");
    r.xr.setFramebufferScaleFactor(1);
    await r.xr.setSession(session);
    try {
      r.xr.setFoveation(1);
    } catch {
    }
    this.session = session;
    this.softenPoints(true);
    this.wrapBackground(true);
    this.shadowAuto = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    this.rig.visible = true;
    this.deck.visible = true;
    this.strip.visible = true;
    this.buildSlab();
    for (const o of this.standParts) o.visible = true;
    this.applyStance(this.stanceIndex);
    session.addEventListener("end", () => this.onEnd());
    session.addEventListener("selectstart", (e) => this.onSelect(e, true));
    session.addEventListener("selectend", (e) => this.onSelect(e, false));
    session.addEventListener("squeezestart", (e) => this.onSqueeze(e, true));
    session.addEventListener("squeezeend", (e) => this.onSqueeze(e, false));
    if (this.button) this.button.textContent = "EXIT VR";
    this.h.onActiveChange?.(true);
  }
  onEnd() {
    this.session = null;
    this.fitRoom(null);
    this.wrapBackground(false);
    this.rig.visible = false;
    this.h.renderer.xr.enabled = false;
    this.h.renderer.shadowMap.autoUpdate = this.shadowAuto;
    this.softenPoints(false);
    for (const side of ["left", "right"]) this.h.flipper(side, false);
    if (this.launchHeld) this.h.plunger(false);
    this.launchHeld = false;
    if (this.knobGrab) {
      this.knobGrab = null;
      if (this.h.plungerFire) this.h.plungerPull?.(null);
      else this.h.plunger(false);
    }
    for (const side of ["left", "right"]) {
      this.flipPressed[side] = false;
      this.flipHolds[side].clear();
    }
    this.closedBefore.clear();
    this.handState.clear();
    this.deck.visible = false;
    this.strip.visible = false;
    for (const o of this.standParts) o.visible = false;
    this.flipping.clear();
    this.pressedButton.clear();
    if (this.button) this.button.textContent = "ENTER VR";
    this.h.onActiveChange?.(false);
  }
  // ------------------------------------------------------------------ stances
  cycleStance() {
    this.pendingStance = (this.stanceIndex + 1) % this.h.stances.length;
    this.fadeTarget = 1;
  }
  applyStance(i) {
    const s = this.h.stances[i];
    if (!s) return;
    this.stanceIndex = i;
    const unitsPerM = this.h.playfield.width / s.playfieldWidthM;
    const f = this.h.playfield.frontCenter;
    const toward = (this.h.playfield.towardPlayer ?? new THREE3.Vector3(0, 0, 1)).clone().setY(0).normalize();
    this.rig.scale.setScalar(unitsPerM);
    this.rig.rotation.set(0, Math.atan2(toward.x, toward.z), 0);
    const frontH = Math.max(0.3, s.frontHeightM + this.heightOffsetM);
    this.rig.position.set(
      f.x + toward.x * s.standM * unitsPerM,
      f.y - frontH * unitsPerM,
      f.z + toward.z * s.standM * unitsPerM
    );
    const lengthM = (this.h.playfield.length ?? this.h.playfield.width * 1.7) / unitsPerM;
    const px = -(s.playfieldWidthM / 2 + 0.3);
    const pz = -(s.standM + Math.min(lengthM * 0.4, 0.75));
    this.panel.position.set(px, Math.max(frontH + 0.4, 1.1), pz);
    this.panel.rotation.set(-0.12, Math.atan2(-px, -pz) * 0.85, 0, "YXZ");
    this.panel.scale.setScalar(Math.min(1.6, Math.max(1, Math.hypot(px, pz) / 0.9)));
    this.placeDeck(s, frontH);
    this.rig.updateMatrixWorld(true);
    this.fitRoom(f.y - frontH * unitsPerM);
    s.apply?.();
    this.lastHudKey = "";
  }
  /** Scale the room about the table so its floor lands at floorY (world units); stretch the legs to meet it. */
  fitRoom(floorY) {
    const room = this.h.room;
    if (!room) return;
    const f = this.h.playfield.frontCenter;
    const origFloor = f.y - room.floorDepth;
    const k = floorY === null ? 1 : (f.y - floorY) / room.floorDepth;
    const pivot = new THREE3.Vector3(f.x, f.y, room.table.position.z);
    const objs = room.objects ? room.objects() : this.h.scene.children.filter((o) => !o.isLight && o !== room.table && o !== this.rig);
    for (const o of objs) {
      let orig = this.roomOrig.get(o);
      if (!orig) {
        orig = { p: o.position.clone(), s: o.scale.clone() };
        this.roomOrig.set(o, orig);
      }
      o.position.copy(orig.p).sub(pivot).multiplyScalar(k).add(pivot);
      o.scale.copy(orig.s).multiplyScalar(k);
    }
    const newFloor = f.y - room.floorDepth * k;
    for (const { mesh, topY } of room.legs ?? []) {
      let lo = this.legOrig.get(mesh);
      if (!lo) {
        lo = { y: mesh.position.y, sy: mesh.scale.y, h: 0 };
        this.legOrig.set(mesh, lo);
      }
      const parent = mesh.parent;
      let floorLocal = (wy) => wy;
      if (parent) {
        parent.updateMatrixWorld(true);
        const e = parent.matrixWorld.elements;
        floorLocal = (wy) => (wy - e[1] * mesh.position.x - e[9] * mesh.position.z - e[13]) / e[5];
      }
      const want = topY - floorLocal(newFloor);
      const had = topY - floorLocal(origFloor);
      mesh.scale.y = lo.sy * (want / had);
      mesh.position.y = topY - (topY - lo.y) * (want / had);
    }
    const fog = this.h.scene.fog;
    if (fog && "density" in fog) {
      if (this.fogDensity < 0) this.fogDensity = fog.density;
      fog.density = this.fogDensity / k;
    }
  }
  // ------------------------------------------------------------------ cabinet controls for hands
  /**
   * At a real-size cabinet the flipper buttons sit on the cabinet's sides and the knob on its front, like a real
   * machine. On bigger views the table is too wide to reach both sides, so the same controls stand on a small console
   * in front of the player at hand height.
   */
  placeDeck(s, frontH) {
    const unitsPerM = this.h.playfield.width / s.playfieldWidthM;
    const cabHalf = this.h.playfield.cabinetWidth ? this.h.playfield.cabinetWidth / 2 / unitsPerM : s.playfieldWidthM / 2 + 0.035;
    const onCabinet = cabHalf <= 0.5 && frontH >= 0.75 && frontH <= 1.1;
    if (onCabinet) {
      this.deckW = 2 * cabHalf;
      this.deck.position.set(0, frontH - 0.05, -(s.standM + 0.09));
      this.knobFaceZ = 0.09;
      this.deckBody.visible = false;
      this.deckPost.visible = false;
    } else {
      this.deckW = 0.6;
      const y = Math.min(1, Math.max(0.86, frontH - 0.02));
      this.deck.position.set(0, y, -Math.max(0.18, Math.min(s.standM - 0.1, 0.4)));
      this.knobFaceZ = 0.07;
      this.deckBody.visible = true;
      this.deckBody.scale.set(this.deckW, 1, 1);
      this.deckPost.visible = true;
      this.deckPost.scale.set(1, y, 1);
      this.deckPost.position.set(0, -y / 2, 0);
    }
    this.flipBtns.left.position.set(-this.deckW / 2 - 6e-3, 0, 0);
    this.flipBtns.right.position.set(this.deckW / 2 + 6e-3, 0, 0);
    this.knobRest.set(this.deckW / 2 - 0.07, onCabinet ? -0.05 : -5e-3, this.knobFaceZ + 0.04);
    this.knob.position.copy(this.knobRest);
    const eyeY = 1.6;
    const lengthM2 = (this.h.playfield.length ?? this.h.playfield.width * 1.7) / unitsPerM;
    if (onCabinet) this.strip.position.set(0, frontH + 0.03, -(s.standM + Math.min(0.08, lengthM2 * 0.065)));
    else this.strip.position.copy(this.deck.position).add(new THREE3.Vector3(0, 0.05, 0));
    const dist = Math.hypot(eyeY - this.strip.position.y, this.strip.position.z);
    this.strip.scale.setScalar(Math.min(1.6, Math.max(1, dist / 0.75)));
    this.strip.rotation.set(-Math.atan2(eyeY - this.strip.position.y, -this.strip.position.z), 0, 0);
  }
  /** fingertips, pinch point and palm of each tracked hand, rig-local metres */
  readHand(src, frame, ref, dt) {
    const hand = src.hand;
    const get = (name) => {
      const space = hand.get(name);
      const jp = space ? frame.getJointPose?.(space, ref) : null;
      return jp ? new THREE3.Vector3(jp.transform.position.x, jp.transform.position.y, jp.transform.position.z) : null;
    };
    const tips = _XRKit.TIP_JOINTS.map(get).filter((v) => !!v);
    const thumb = get("thumb-tip");
    const index = get("index-finger-tip");
    const palm = get("middle-finger-metacarpal") ?? get("wrist");
    let st = this.handState.get(src);
    if (!st) {
      st = { tips: [], pinch: null, palm: null, open: false, palmPrev: null, vz: 0, vy: 0, closed: false, strikeLow: null, strikeAt: 0 };
      this.handState.set(src, st);
    }
    st.tips = tips;
    st.pinch = thumb && index ? thumb.clone().add(index).multiplyScalar(0.5) : null;
    st.open = !!(thumb && index && thumb.distanceTo(index) > 0.05);
    if (palm && st.palmPrev && dt > 0) {
      const vz = (palm.z - st.palmPrev.z) / dt;
      const vy = (palm.y - st.palmPrev.y) / dt;
      st.vz = st.vz * 0.4 + vz * 0.6;
      st.vy = st.vy * 0.4 + vy * 0.6;
    }
    if (palm) {
      const fingers = ["index-finger-tip", "middle-finger-tip", "ring-finger-tip"].map(get).filter((v) => !!v);
      const curl = fingers.length ? fingers.reduce((t, f) => t + f.distanceTo(palm), 0) / fingers.length : 1;
      const pinchGap = thumb && index ? thumb.distanceTo(index) : 1;
      if (!st.closed && (curl < 0.07 || pinchGap < 0.022)) st.closed = true;
      else if (st.closed && curl > 0.085 && pinchGap > 0.04) st.closed = false;
    }
    if (dt > 0) st.palmPrev = palm ? palm.clone() : null;
    st.palm = palm;
  }
  /** a point in rig-local metres, in the deck's frame (the deck is never rotated) */
  toDeck(p) {
    return p.clone().sub(this.deck.position);
  }
  /** Flipper buttons: any fingertip pushed into a side button holds that flipper. */
  updateFlipButtons() {
    const half = this.deckW / 2;
    for (const side of ["left", "right"]) {
      const sign = side === "left" ? -1 : 1;
      let pressed = false;
      let near = false;
      for (const st of this.handState.values()) {
        for (const tip of st.tips) {
          const d = this.toDeck(tip);
          const out = sign * d.x - half;
          const onFace = Math.abs(d.y) < 0.034 && Math.abs(d.z) < 0.04;
          if (!onFace) continue;
          if (out < 0.06) near = true;
          if (out < (this.flipPressed[side] ? 0.022 : 8e-3) && out > -0.08) pressed = true;
        }
      }
      if (pressed !== this.flipPressed[side]) {
        this.flipPressed[side] = pressed;
        this.setFlip(side, "button", pressed);
        if (pressed) this.stats.buttonFlips[side]++;
      }
      const b = this.flipBtns[side];
      b.position.x = sign * (half + (pressed ? 1e-3 : 6e-3));
      this.flipBtnMats[side].emissiveIntensity = pressed ? 1.6 : near ? 0.8 : 0.35;
    }
  }
  /** A flipper is up while anything holds it: a controller trigger, a side button or a hand strike. */
  setFlip(side, source, down) {
    const holds = this.flipHolds[side];
    const was = holds.size > 0;
    if (down) holds.add(source);
    else holds.delete(source);
    const now = holds.size > 0;
    if (now === was) return;
    this.h.flipper(side, now);
    if (now) this.haptic("flipper_press", 1, side);
  }
  // lift the hand 4 cm from its lowest point to drop the flipper
  /**
   * Strike to flip: a quick downward tap of a hand flips that side's flipper, wherever the hand is (so it works
   * with the hand out of view on narrow-view glasses). The flipper stays up while the hand stays low and drops
   * when the hand lifts, so the ball can be cradled. Small, fast motions only: a slow lowering of the hands, a
   * forward shove or a hand holding the knob never flips.
   */
  updateStrikes() {
    const now = performance.now();
    for (const [src, st] of this.handState) {
      const side = this.handed(src);
      const key = `strike-${src.handedness}`;
      const p = st.palm;
      if (!p || this.knobGrab?.src === src) {
        if (st.strikeLow !== null) {
          st.strikeLow = null;
          this.setFlip(side, key, false);
        }
        continue;
      }
      if (st.strikeLow === null) {
        const down = -st.vy;
        if (down > _XRKit.STRIKE_SPEED && down > Math.abs(st.vz) * 1.3 && now - st.strikeAt > 120) {
          st.strikeLow = p.y;
          st.strikeAt = now;
          this.stats.strikes[side]++;
          this.setFlip(side, key, true);
        }
      } else {
        st.strikeLow = Math.min(st.strikeLow, p.y);
        if (p.y > st.strikeLow + _XRKit.STRIKE_RELEASE || st.vy > 0.5) {
          st.strikeLow = null;
          st.strikeAt = now;
          this.setFlip(side, key, false);
        }
      }
    }
  }
  /** Plunger knob: close a hand around it to take hold, draw back toward you, open the hand to fire. */
  knobPoint(st) {
    return st.palm ?? st.pinch;
  }
  updateKnobGrab() {
    const k = this.deck.position.clone().add(this.knobRest);
    k.z += 0.025;
    for (const [src, st] of this.handState) {
      const was = this.closedBefore.get(src) ?? false;
      this.closedBefore.set(src, st.closed);
      if (this.knobGrab?.src === src) {
        if (!st.closed) this.releaseKnob(src);
        continue;
      }
      if (!st.closed || was || this.knobGrab) continue;
      const pts = [st.palm, st.pinch, ...st.tips].filter((v) => !!v);
      if (!pts.length || Math.min(...pts.map((q) => q.distanceTo(k))) > 0.1) continue;
      if (!this.h.hud().playing) {
        this.h.start(1);
        continue;
      }
      const at = this.knobPoint(st);
      this.knobGrab = { src, startZ: at.z, pull: 0 };
      if (!this.h.plungerFire) this.h.plunger(true);
    }
  }
  releaseKnob(src) {
    const g = this.knobGrab;
    if (!g || g.src !== src) return false;
    this.knobGrab = null;
    this.knobSpring = g.pull;
    if (this.h.plungerFire) {
      if (g.pull > 0.08) {
        this.h.plungerFire(g.pull);
        this.stats.knobFires++;
        this.stats.lastPower = g.pull;
      } else this.h.plungerPull?.(null);
    } else {
      this.h.plunger(false);
    }
    return true;
  }
  // a full pull is 10 cm, about a real plunger's stroke
  updateKnob(dt) {
    const g = this.knobGrab;
    if (g) {
      const st = this.handState.get(g.src);
      const at = st ? this.knobPoint(st) : null;
      if (at) {
        g.pull = Math.max(0, Math.min(1, (at.z - g.startZ) / _XRKit.PULL_M));
        this.h.plungerPull?.(g.pull);
      }
      this.knob.position.z = this.knobRest.z + g.pull * _XRKit.PULL_M;
    } else if (this.knobSpring > 0) {
      this.knobSpring = Math.max(0, this.knobSpring - dt * 12);
      this.knob.position.z = this.knobRest.z + this.knobSpring * _XRKit.PULL_M;
    }
  }
  /** Palm shove: an open hand pushed quickly into the cabinet's front nudges the table (tilt rules still apply). */
  updateShove(dt) {
    this.shoveCooldown = Math.max(0, this.shoveCooldown - dt);
    const s = this.h.stances[this.stanceIndex];
    if (!s || this.shoveCooldown > 0) return;
    const frontH = Math.max(0.3, s.frontHeightM + this.heightOffsetM);
    const halfW = Math.min(s.playfieldWidthM / 2, 0.7) + 0.08;
    for (const [src, st] of this.handState) {
      if (!st.palm || !st.open || this.knobGrab?.src === src) continue;
      const p = st.palm;
      const atFront = p.z < -(s.standM - 0.14) && p.z > -(s.standM + 0.1) && p.y > frontH - 0.3 && p.y < frontH + 0.12 && Math.abs(p.x) < halfW;
      const atDeck = this.deckBody.visible && Math.abs(p.x) < this.deckW / 2 + 0.05 && Math.abs(p.y - this.deck.position.y) < 0.15 && Math.abs(p.z - this.deck.position.z) < 0.16;
      if ((atFront || atDeck) && st.vz < -1.1) {
        this.shoveCooldown = 0.7;
        this.stats.shoves++;
        this.h.nudge();
        return;
      }
    }
  }
  // ------------------------------------------------------------------ input
  handed(src) {
    return src.handedness === "left" ? "left" : "right";
  }
  onSelect(e, down) {
    const src = e.inputSource;
    if (src.hand) {
      if (down) {
        const hit = this.panelHit(e.frame, src);
        if (hit) {
          this.pressedButton.set(src, hit);
          this.pressPanel(hit, true);
        }
      } else {
        const b = this.pressedButton.get(src);
        if (b) {
          this.pressedButton.delete(src);
          this.pressPanel(b, false);
        }
      }
      return;
    }
    if (down) {
      const hit = this.panelHit(e.frame, src);
      if (hit) {
        this.pressedButton.set(src, hit);
        this.pressPanel(hit, true);
        return;
      }
      const side = this.handed(src);
      this.flipping.set(src, side);
      this.setFlip(side, `trigger-${src.handedness}`, true);
    } else {
      const b = this.pressedButton.get(src);
      if (b) {
        this.pressedButton.delete(src);
        this.pressPanel(b, false);
        return;
      }
      const side = this.flipping.get(src);
      if (side) {
        this.flipping.delete(src);
        this.setFlip(side, `trigger-${src.handedness}`, false);
      }
    }
  }
  onSqueeze(e, down) {
    if (e.inputSource.hand) return;
    if (this.handed(e.inputSource) === "right") {
      this.launch(down);
    } else if (down) {
      this.h.nudge();
    }
  }
  launch(down) {
    if (down) {
      if (!this.h.hud().playing) {
        this.h.start(1);
        return;
      }
      this.launchHeld = true;
      this.h.plunger(true);
    } else if (this.launchHeld) {
      this.launchHeld = false;
      this.h.plunger(false);
    }
  }
  pressPanel(id, down) {
    if (id === "launch") {
      this.launch(down);
      return;
    }
    if (!down) return;
    if (id === "start1") this.h.start(1);
    else if (id === "start2") this.h.start(2);
    else if (id === "nudge") this.h.nudge();
    else if (id === "rumble") this.cycleRumble();
    else if (id === "view") this.cycleStance();
    else if (id === "exit") this.session?.end();
    this.lastHudKey = "";
  }
  /** A/X: start or launch; B/Y: switch view; thumbstick press: back to your spot in this view. */
  pollButtons() {
    if (!this.session) return;
    for (const src of this.session.inputSources) {
      const gp = src.gamepad;
      if (!gp || src.hand) continue;
      const now = gp.buttons.map((b) => b.pressed);
      const prev = this.prevButtons.get(src) ?? [];
      const edge = (i) => now[i] && !prev[i];
      const release = (i) => !now[i] && prev[i];
      if (edge(BTN.a)) this.launch(true);
      if (release(BTN.a)) this.launch(false);
      if (edge(BTN.b)) this.cycleStance();
      if (edge(BTN.thumbstick)) {
        this.heightOffsetM = 0;
        this.applyStance(this.stanceIndex);
      }
      if (src.handedness === "left") {
        const y = gp.axes[3] ?? 0;
        const tilted = Math.abs(y) > 0.7;
        if (tilted && !this.stickTilted) {
          this.heightOffsetM = Math.max(-0.45, Math.min(0.45, this.heightOffsetM + (y < 0 ? 0.05 : -0.05)));
          this.applyStance(this.stanceIndex);
        }
        this.stickTilted = tilted;
      }
      this.prevButtons.set(src, now);
    }
  }
  softenPoints(on) {
    if (!on) {
      for (const [m, o] of this.pointsOrig) {
        m.size = o.size;
        m.map = o.map;
        m.depthWrite = o.depthWrite;
        m.transparent = o.transparent;
        m.needsUpdate = true;
      }
      this.pointsOrig.clear();
      return;
    }
    if (!this.dotTex) {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const g = c.getContext("2d");
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.45, "rgba(255,255,255,0.55)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      this.dotTex = new THREE3.CanvasTexture(c);
      this.dotTex.colorSpace = THREE3.SRGBColorSpace;
    }
    this.h.scene.traverse((o) => {
      const m = o.isPoints ? o.material : null;
      if (!m || !m.isPointsMaterial || m.map || this.pointsOrig.has(m)) return;
      this.pointsOrig.set(m, { size: m.size, map: m.map, depthWrite: m.depthWrite, transparent: m.transparent });
      m.map = this.dotTex;
      m.size *= 0.5;
      m.transparent = true;
      m.depthWrite = false;
      m.needsUpdate = true;
    });
  }
  isFlatPicture(b) {
    const t = b;
    return !!t && t.isTexture === true && !t.isCubeTexture && t.mapping !== THREE3.EquirectangularReflectionMapping && t.mapping !== THREE3.EquirectangularRefractionMapping;
  }
  wrapBackground(on) {
    const scene = this.h.scene;
    if (!on) {
      if (this.bgWall) {
        scene.remove(this.bgWall);
        this.roomOrig.delete(this.bgWall);
        this.bgWall.geometry.dispose();
        this.bgWall.material.dispose();
        this.bgWall = null;
        if (scene.background === this.bgColor) scene.background = this.bgSaved;
      }
      return;
    }
    if (!this.isFlatPicture(scene.background)) return;
    const tex = scene.background;
    const p = this.h.playfield;
    const len = p.length ?? p.width * 1.7;
    const toward = (p.towardPlayer ?? new THREE3.Vector3(0, 0, 1)).clone().setY(0).normalize();
    const img = tex.image;
    const aspect = img?.width && img?.height ? img.width / img.height : 16 / 9;
    const radius = len * 2.4;
    const arc = Math.PI * 1.15;
    const height = Math.min(radius * 1.6, radius * arc / aspect);
    const geo = new THREE3.CylinderGeometry(radius, radius, height, 64, 1, true, Math.PI - arc / 2, arc);
    const uv = geo.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    const mat = new THREE3.MeshBasicMaterial({ map: tex, side: THREE3.BackSide, fog: false, depthWrite: false, toneMapped: false });
    const wall = new THREE3.Mesh(geo, mat);
    wall.name = "xr-background-wall";
    wall.renderOrder = -10;
    const floorY = p.frontCenter.y - (this.h.room?.floorDepth ?? len * 0.2);
    const centre = p.frontCenter.clone().addScaledVector(toward, -len / 2);
    wall.position.set(centre.x, floorY + height / 2 - len * 0.15, centre.z);
    wall.rotation.y = Math.atan2(toward.x, toward.z);
    scene.add(wall);
    this.bgWall = wall;
    this.bgSaved = tex;
    this.bgColor.copy(this.averageColor(tex));
    scene.background = this.bgColor;
  }
  /** the table may swap its backdrop picture mid-game (a new city): keep it on the wall, not on the face */
  keepBackgroundWrapped() {
    const scene = this.h.scene;
    if (!this.bgWall || scene.background === this.bgColor) return;
    if (this.isFlatPicture(scene.background)) {
      this.bgWall.material.map = scene.background;
      this.bgWall.material.needsUpdate = true;
      this.bgSaved = scene.background;
      this.bgColor.copy(this.averageColor(scene.background));
      scene.background = this.bgColor;
    }
  }
  /** the picture's top edge colour, for the sky above the curved wall */
  averageColor(tex) {
    const c = new THREE3.Color(329228);
    try {
      const img = tex.image;
      if (!img || !img.width) return c;
      const cv = document.createElement("canvas");
      cv.width = 16;
      cv.height = 4;
      const g = cv.getContext("2d");
      g.drawImage(img, 0, 0, img.width, Math.max(1, img.height * 0.05), 0, 0, 16, 4);
      const d = g.getImageData(0, 0, 16, 4).data;
      let r = 0, gg = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) {
        r += d[i];
        gg += d[i + 1];
        b += d[i + 2];
      }
      const n = d.length / 4;
      c.setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE3.SRGBColorSpace);
    } catch {
    }
    return c;
  }
  /**
   * Rumble the controllers with one of the shared patterns, only while in VR. intensity scales the strength
   * (0.2..1.25, like Evoland's), side picks a hand. A stronger pattern already playing on a hand is not cut off
   * by a weaker one, and each pattern has a short cooldown so a spinner or a fast bumper rally stays a texture,
   * not a constant buzz.
   */
  haptic(pattern, intensity = 1, side = "both") {
    const session = this.session;
    if (!session || this.rumbleLevel === "OFF") return;
    const def = HAPTICS[pattern];
    if (!def) return;
    const now = performance.now();
    if (now - (this.hapticLast.get(pattern) ?? -1e9) < def.cooldownMs) return;
    this.hapticLast.set(pattern, now);
    const scale = Math.max(0.2, Math.min(1.25, intensity)) * (this.rumbleLevel === "LOW" ? 0.5 : 1);
    const total = def.steps.reduce((t, [, on, off]) => t + on + off, 0);
    let sent = false;
    for (const src of session.inputSources) {
      if (src.hand || !src.gamepad) continue;
      const hand = src.handedness === "left" ? "left" : "right";
      if (side !== "both" && side !== hand) continue;
      const busy = this.hapticBusy[hand];
      if (now < busy.until && def.priority < busy.priority) continue;
      busy.until = now + total;
      busy.priority = def.priority;
      sent = true;
      let t = 0;
      for (const [v, on, off] of def.steps) {
        const value = Math.min(1, v * scale);
        if (t === 0) this.pulse(src, value, on);
        else window.setTimeout(() => this.session && this.pulse(src, value, on), t);
        t += on + off;
      }
    }
    if (sent) this.hapticLog[pattern] = (this.hapticLog[pattern] ?? 0) + 1;
  }
  /**
   * Hook a table's own event methods (its sound calls fire at exactly the moments that should rumble) without
   * changing them: each named method still runs as before, then rumbles as mapped while in VR.
   */
  tap(target, map) {
    const obj = target;
    for (const [name, toPattern] of Object.entries(map)) {
      const orig = obj[name];
      if (typeof orig !== "function") {
        console.warn(`[xrkit] no ${name}() to rumble on`);
        continue;
      }
      obj[name] = (...args) => {
        const out = orig.apply(target, args);
        if (this.session) {
          try {
            const r = toPattern(...args);
            if (r) {
              if (Array.isArray(r)) this.haptic(r[0], r[1] ?? 1, r[2] ?? "both");
              else this.haptic(r);
            }
          } catch {
          }
        }
        return out;
      };
    }
  }
  cycleRumble() {
    this.rumbleLevel = this.rumbleLevel === "FULL" ? "LOW" : this.rumbleLevel === "LOW" ? "OFF" : "FULL";
    try {
      localStorage.setItem("xrkit:rumble", this.rumbleLevel);
    } catch {
    }
    this.haptic("bumper", 1, "both");
  }
  /** a short buzz on the controller (no-op for hands and runtimes without haptics) */
  pulse(src, strength, ms) {
    const act = src.gamepad?.hapticActuators?.[0];
    try {
      void act?.pulse?.(strength, ms);
    } catch {
    }
  }
  // ------------------------------------------------------------------ the panel
  panelHit(frame, src) {
    const ray = this.rayFor(frame, src);
    if (!ray) return null;
    return this.buttonAt(ray)?.id ?? null;
  }
  rayFor(frame, src) {
    const ref = this.h.renderer.xr.getReferenceSpace();
    if (!frame || !ref) return null;
    const pose = frame.getPose(src.targetRaySpace, ref);
    if (!pose) return null;
    this.tmpM.fromArray(pose.transform.matrix).premultiply(this.rig.matrixWorld);
    const o = new THREE3.Vector3().setFromMatrixPosition(this.tmpM);
    const d = new THREE3.Vector3(0, 0, -1).transformDirection(this.tmpM);
    return new THREE3.Ray(o, d);
  }
  buttonAt(ray) {
    this.raycaster.ray.copy(ray);
    const sh = this.strip.visible ? this.raycaster.intersectObject(this.strip, false) : [];
    if (sh.length && sh[0].uv) return { id: sh[0].uv.x >= _XRKit.STRIP_VIEW_U ? "view" : "", point: sh[0].point };
    const hits = this.raycaster.intersectObject(this.panel, false);
    if (!hits.length || !hits[0].uv) return null;
    const u = hits[0].uv.x * this.panelCanvas.width;
    const v = (1 - hits[0].uv.y) * this.panelCanvas.height;
    for (const b of this.panelButtons) {
      if (u >= b.x && u <= b.x + b.w && v >= b.y && v <= b.y + b.h) return { id: b.id, point: hits[0].point };
    }
    return { id: "", point: hits[0].point };
  }
  // ------------------------------------------------------------------ every frame (call from the table's loop)
  update() {
    if (!this.session) return;
    const frame = this.h.renderer.xr.getFrame();
    const ref = this.h.renderer.xr.getReferenceSpace();
    this.pollButtons();
    this.keepBackgroundWrapped();
    if (++this.shadowFrame % 4 === 0) this.h.renderer.shadowMap.needsUpdate = true;
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - this.lastUpdate) / 1e3));
    this.lastUpdate = now;
    this.fadeLevel += (this.fadeTarget - this.fadeLevel) * (1 - Math.exp(-dt * 16));
    if (this.pendingStance >= 0 && this.fadeLevel > 0.96) {
      this.applyStance(this.pendingStance);
      this.pendingStance = -1;
      this.fadeTarget = 0;
    }
    const fm = this.fade.material;
    fm.opacity = this.fadeLevel < 0.01 ? 0 : this.fadeLevel;
    this.fade.visible = fm.opacity > 0;
    let hover = null;
    this.cursor.visible = false;
    let i = 0;
    for (const src of this.session.inputSources) {
      if (i > 1) break;
      const line = this.rays[i];
      const spheres = this.handSpheres[i];
      line.visible = false;
      spheres.visible = false;
      if (frame && ref && src.hand) {
        this.readHand(src, frame, ref, dt);
        let n = 0;
        let tip = null;
        for (const [name, space] of src.hand.entries()) {
          const jp = frame.getJointPose?.(space, ref);
          if (!jp) continue;
          this.tmpM.fromArray(jp.transform.matrix);
          spheres.setMatrixAt(n++, this.tmpM);
          if (name === "index-finger-tip") tip = new THREE3.Vector3().setFromMatrixPosition(this.tmpM).applyMatrix4(this.rig.matrixWorld);
        }
        spheres.count = n;
        spheres.instanceMatrix.needsUpdate = true;
        spheres.visible = n > 0;
        if (tip) this.poke(src, tip);
      }
      const ray = this.rayFor(frame ?? void 0, src);
      if (ray) {
        const hit = this.buttonAt(ray);
        const local = this.rig.worldToLocal(ray.origin.clone());
        const dist = hit ? hit.point.distanceTo(ray.origin) / this.rig.scale.x : 0.35;
        const dir = ray.direction.clone().transformDirection(new THREE3.Matrix4().copy(this.rig.matrixWorld).invert());
        const end = local.clone().addScaledVector(dir, dist);
        line.geometry.setFromPoints([local, end]);
        line.matrix.identity();
        line.visible = !src.hand || !!hit;
        if (hit) {
          this.cursor.position.copy(this.rig.worldToLocal(hit.point.clone()));
          this.cursor.quaternion.copy(this.panel.quaternion);
          this.cursor.visible = true;
          if (hit.id) hover = hit.id;
        }
      }
      i++;
    }
    for (; i < 2; i++) {
      this.rays[i].visible = false;
      this.handSpheres[i].visible = false;
    }
    for (const src of [...this.handState.keys()]) {
      if (![...this.session.inputSources].includes(src)) {
        this.releaseKnob(src);
        this.setFlip(this.handed(src), `strike-${src.handedness}`, false);
        this.closedBefore.delete(src);
        this.handState.delete(src);
      }
    }
    this.updateFlipButtons();
    this.updateKnobGrab();
    this.updateStrikes();
    this.updateKnob(dt);
    this.updateShove(dt);
    if (hover !== this.hover) {
      this.hover = hover;
      this.lastHudKey = "";
    }
    const t = performance.now();
    if (t - this.lastHudDraw > 120) {
      this.lastHudDraw = t;
      this.drawPanel();
    }
  }
  /** A fingertip pressed into a panel button presses it (and lifting off releases it). */
  poke(src, tipWorld) {
    const local = this.panel.worldToLocal(tipWorld.clone());
    const key = src.handedness;
    const inside = Math.abs(local.x) < 0.32 && Math.abs(local.y) < 0.24;
    const u = (local.x / 0.64 + 0.5) * this.panelCanvas.width;
    const v = (0.5 - local.y / 0.48) * this.panelCanvas.height;
    const b = inside ? this.panelButtons.find((q) => u >= q.x && u <= q.x + q.w && v >= q.y && v <= q.y + q.h) : void 0;
    const armed = this.pokeArmed.get(key) ?? false;
    const pressing = !!b && local.z < 0.012 && local.z > -0.05;
    if (pressing && !armed) {
      this.pokeArmed.set(key, true);
      this.pressedButton.set(src, b.id);
      this.pressPanel(b.id, true);
    } else if (!pressing && armed && local.z > 0.02) {
      this.pokeArmed.set(key, false);
      const id = this.pressedButton.get(src);
      if (id) {
        this.pressedButton.delete(src);
        this.pressPanel(id, false);
      }
    }
  }
  drawPanel() {
    const hud = this.h.hud();
    const key = JSON.stringify(hud) + this.hover + this.stanceIndex + (this.handState.size > 0) + this.rumbleLevel;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    const c = this.panelCtx;
    const W = this.panelCanvas.width;
    const H = this.panelCanvas.height;
    const accent = hud.accent ?? "#7ff6ff";
    const display = this.h.fonts?.display ?? "system-ui, sans-serif";
    const body = this.h.fonts?.body ?? "system-ui, sans-serif";
    c.clearRect(0, 0, W, H);
    c.fillStyle = "rgba(6, 9, 22, 0.88)";
    this.round(c, 8, 8, W - 16, H - 16, 34);
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = accent;
    c.shadowColor = accent;
    c.shadowBlur = 18;
    c.stroke();
    c.shadowBlur = 0;
    c.textBaseline = "top";
    c.fillStyle = accent;
    c.font = `700 46px ${display}`;
    c.fillText(hud.title, 44, 34);
    c.fillStyle = "#ffffff";
    c.font = `700 92px ${display}`;
    c.fillText(hud.score, 44, 92);
    c.font = `600 34px ${body}`;
    let y = 206;
    for (const l of hud.lines.slice(0, 6)) {
      c.fillStyle = l.color ?? "#cfe6ff";
      c.fillText(this.fit(c, l.text, W - 88), 44, y);
      y += 44;
    }
    if (hud.message) {
      c.fillStyle = "#ffd400";
      c.font = `700 38px ${display}`;
      c.fillText(this.fit(c, hud.message, W - 88), 44, Math.max(y + 6, 478));
    }
    const playing = hud.playing;
    const defs = playing ? [
      { id: "launch", label: "LAUNCH" },
      { id: "nudge", label: "NUDGE" },
      { id: "view", label: "VIEW" },
      { id: "rumble", label: `RUMBLE
${this.rumbleLevel}` },
      { id: "exit", label: "EXIT\nVR" }
    ] : [
      { id: "start1", label: "START 1P" },
      { id: "start2", label: "2P" },
      { id: "view", label: "VIEW" },
      { id: "rumble", label: `RUMBLE
${this.rumbleLevel}` },
      { id: "exit", label: "EXIT\nVR" }
    ];
    const bw = (W - 88 - (defs.length - 1) * 16) / defs.length;
    this.panelButtons = defs.map((d, k) => ({ ...d, x: 44 + k * (bw + 16), y: H - 150, w: bw, h: 104 }));
    for (const b of this.panelButtons) {
      const hot = this.hover === b.id;
      c.fillStyle = hot ? accent : "rgba(255,255,255,0.08)";
      this.round(c, b.x, b.y, b.w, b.h, 20);
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = accent;
      c.stroke();
      c.fillStyle = hot ? "#05070e" : "#ffffff";
      c.font = `700 32px ${display}`;
      c.textBaseline = "middle";
      c.textAlign = "center";
      const parts = b.label.split("\n");
      if (parts.length > 1) {
        c.font = `700 26px ${display}`;
        c.fillText(this.fit(c, parts[0], b.w - 14), b.x + b.w / 2, b.y + b.h / 2 - 17);
        c.font = `700 30px ${display}`;
        c.fillText(this.fit(c, parts[1], b.w - 14), b.x + b.w / 2, b.y + b.h / 2 + 19);
      } else c.fillText(this.fit(c, b.label, b.w - 14), b.x + b.w / 2, b.y + b.h / 2);
      c.textAlign = "left";
      c.textBaseline = "top";
    }
    c.fillStyle = "rgba(207,230,255,0.75)";
    c.font = `500 24px ${body}`;
    const help = this.handState.size ? "HANDS: STRIKE DOWN TO FLIP \xB7 GRAB AND PULL THE KNOB \xB7 PALM-PUSH TO NUDGE" : "TRIGGERS: FLIP   RIGHT GRIP: LAUNCH   LEFT GRIP: NUDGE";
    c.fillText(this.fit(c, `VIEW: ${this.stanceName.toUpperCase()}   ${help}`, W - 88), 44, H - 40);
    this.panelTex.needsUpdate = true;
    this.drawStrip(hud, accent, display, body);
  }
  /** score, ball and the current callout, big enough to read at a glance (about 3° tall text at arm's length) */
  drawStrip(hud, accent, display, body) {
    const c = this.stripCtx;
    const W = this.stripCanvas.width;
    const H = this.stripCanvas.height;
    const vx = W * _XRKit.STRIP_VIEW_U;
    c.clearRect(0, 0, W, H);
    const text = (t, x, y, font, color, maxW, align = "left") => {
      c.font = font;
      c.textAlign = align;
      const fitted = this.fit(c, t, maxW);
      c.lineJoin = "round";
      c.lineWidth = 12;
      c.strokeStyle = "rgba(2, 3, 10, 0.92)";
      c.strokeText(fitted, x, y);
      c.fillStyle = color;
      c.fillText(fitted, x, y);
      c.textAlign = "left";
    };
    c.textBaseline = "middle";
    text(hud.score, 24, H * 0.36, `700 88px ${display}`, "#ffffff", vx * 0.55);
    if (hud.message) text(hud.message, 24, H * 0.8, `700 46px ${display}`, "#ffd400", vx - 48);
    else if (hud.lines[0]) text(hud.lines[0].text, 24, H * 0.8, `600 42px ${body}`, hud.lines[0].color ?? "#cfe6ff", vx - 48);
    const side = hud.playing ? hud.lines[1] : { text: hud.title, color: accent };
    if (side && !hud.message) text(side.text, vx - 24, H * 0.36, `600 38px ${body}`, side.color ?? accent, vx * 0.4, "right");
    const hot = this.hover === "view";
    c.fillStyle = hot ? accent : "rgba(5, 7, 18, 0.55)";
    this.round(c, vx, 24, W - vx - 20, H - 48, 22);
    c.fill();
    c.strokeStyle = accent;
    c.lineWidth = 4;
    c.stroke();
    c.fillStyle = hot ? "#05070e" : "#ffffff";
    c.font = `700 44px ${display}`;
    c.textAlign = "center";
    c.fillText("VIEW", vx + (W - vx - 20) / 2, H / 2);
    c.textAlign = "left";
    c.textBaseline = "top";
    this.stripTex.needsUpdate = true;
  }
  fit(c, t, w) {
    if (c.measureText(t).width <= w) return t;
    let s = t;
    while (s.length > 1 && c.measureText(s + "\u2026").width > w) s = s.slice(0, -1);
    return s + "\u2026";
  }
  round(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
};
_XRKit.STRIP_W = 0.36;
_XRKit.STRIP_H = 0.072;
_XRKit.STRIP_VIEW_U = 0.8;
_XRKit.SESSION_INIT = { optionalFeatures: ["local-floor", "hand-tracking"] };
_XRKit.TIP_JOINTS = ["thumb-tip", "index-finger-tip", "middle-finger-tip", "ring-finger-tip"];
_XRKit.STRIKE_SPEED = 0.9;
// m/s downward: a quick tap of the hand, not a swing
_XRKit.STRIKE_RELEASE = 0.04;
_XRKit.PULL_M = 0.1;
var XRKit = _XRKit;

// tables-src/prismatic/src/main.ts
import * as THREE4 from "three";
var PrismaticPinballApp = class {
  constructor(canvas, hudCanvas, stageEl, initialSave) {
    this.leaderboard = [];
    this.paused = false;
    this.lastTimestamp = 0;
    this.accumulator = 0;
    this.hudSyncTimer = 0;
    this.prevGamepadLeft = false;
    this.prevGamepadRight = false;
    this.prevGamepadPlunge = false;
    this.prevGamepadNudge = false;
    this.howtoTimer = null;
    this.canvas = canvas;
    this.stageEl = stageEl;
    this.leaderboard = sanitizeLeaderboard(initialSave.leaderboard);
    this.audio = new PrismAudioEngine();
    this.audio.setOptions({
      sfxEnabled: initialSave.remix.sfxEnabled,
      bgmEnabled: initialSave.remix.bgmEnabled,
      voiceEnabled: initialSave.remix.voiceoversEnabled,
      ambientVolume: initialSave.remix.ambientVolume ?? 0.72
    });
    this.engine = new PinballTableEngine(
      this.audio,
      initialSave.upgrades,
      initialSave.remix,
      initialSave.highScore,
      initialSave.lifetimeCredits,
      () => this.saveProgress()
    );
    this.engine.unlockedArtTier = initialSave.unlockedArtTier || 0;
    this.renderer3d = new PrismaticTableRenderer3D(canvas, hudCanvas, this.engine);
    this.ui = new ArcadeUIController(this.engine, {
      onStartGame: (players) => this.startNewGame(players),
      onUnlockAudio: () => this.audio.unlock(),
      onBuyUpgrade: (key) => this.buyUpgrade(key),
      onUpdateRemix: () => this.onRemixChanged(),
      onRegisterCustomArt: (art) => {
        this.renderer3d.registerArtTexture(art);
        this.renderer3d.render(this.engine);
      },
      onSelectMode: (modeId) => this.selectGameMode(modeId),
      onTriggerMeteorStorm: () => {
        this.audio.unlock();
        this.engine.triggerMeteorStorm();
        this.ui.syncHUD();
      },
      onTriggerVideoMode: () => this.engine.triggerVideoModeManual(),
      onTriggerPrismaticSource: () => {
        this.engine.activatePrismaticSource(false);
        this.ui.syncHUD();
      },
      onTriggerWizardMode: () => {
        this.audio.unlock();
        this.engine.activateRetroWizardMode(false);
        this.ui.syncHUD();
      },
      onCycleCity: () => this.cycleCity(),
      onCycleCamera: () => this.cycleCameraView(),
      onFlipperInput: (side, pressed) => this.engine.setFlipper(side, pressed),
      onPlungerInput: (charging) => this.engine.setPlungerCharge(charging),
      onNudgeInput: () => this.engine.nudgeTable(),
      onGetLeaderboard: () => this.leaderboard,
      onSaveLeaderboardScore: (initials, score) => this.saveLeaderboardScore(initials, score),
      onCaptureTableSnapshot: () => this.renderer3d.captureTableSouvenirSnapshot(this.engine)
    });
    this.engine.onModeChanged = () => {
      this.ui.applyVisualTheme();
      this.ui.syncHUD();
    };
    this.renderer3d.onArtImageLoaded = (artId, img) => {
      this.ui.onTextureImageLoaded(artId, img);
    };
    this.renderer3d.forEachLoadedArtImage((artId, img) => {
      this.ui.onTextureImageLoaded(artId, img);
    });
    this.resizeViewport();
    window.addEventListener("resize", () => {
      this.resizeViewport();
      this.ui.repaintAllArtCanvases();
    });
    this.bindKeyboardAndCanvasPointer();
    registerAutoSave(() => this.buildSavePayload());
    this.registerWindowGameHandle();
    this.setUpXR();
    this.renderer3d.glRenderer.setAnimationLoop((ts) => this.loop(ts));
  }
  /** VR: the XR kit (tables-src/xrkit) with PRISMATIC's playfield, room, controls and score panel. */
  setUpXR() {
    const r3 = this.renderer3d;
    const BOARD_W2 = 10.8;
    const xr = new XRKit({
      renderer: r3.glRenderer,
      scene: r3.threeScene,
      playfield: { frontCenter: new THREE4.Vector3(0, 0, 9), width: BOARD_W2, length: 18 },
      room: {
        floorDepth: 3.65,
        table: r3.tableRoot,
        legs: r3.cabinetLegs.map((mesh) => ({ mesh, topY: -1.8 }))
      },
      stances: [
        { name: "Cabinet", playfieldWidthM: 0.51, frontHeightM: 0.9, standM: 0.24 },
        // sized and placed so the whole table sits inside the Meta VR Glasses' recommended 58° x 54° view
        { name: "Tabletop", playfieldWidthM: 1.2, frontHeightM: 0.8, standM: 0.95 },
        { name: "Overlook", playfieldWidthM: 2.2, frontHeightM: 0.5, standM: 0.2 }
      ],
      flipper: (side, down) => {
        this.audio.unlock();
        this.engine.setFlipper(side, down);
      },
      plunger: (down) => {
        if (this.engine.screen === "playing") this.engine.setPlungerCharge(down);
      },
      // hand plunger: the knob's pull is the table's own plunger pull (its skill-shot sweet spot included)
      plungerPull: (pull) => {
        if (this.engine.screen !== "playing" || !this.engine.balls.some((b) => b.inPlunger)) return;
        this.engine.plungerCharging = false;
        this.engine.plungerPull = pull === null ? 0 : Math.max(0.16, pull);
      },
      plungerFire: (power) => {
        if (this.engine.screen !== "playing") return;
        this.engine.plungerCharging = false;
        this.engine.plungerPull = Math.max(0.16, power);
        this.engine.releasePlunger();
      },
      nudge: () => this.engine.nudgeTable(),
      start: (players) => {
        if (this.engine.screen !== "playing") this.startNewGame(players);
      },
      hud: () => {
        const e = this.engine;
        const p = e.activePlayer;
        const mode = GAME_MODES.find((m) => m.id === e.activeModeId);
        const t = e.telemetry;
        const pop = e.popups.length ? e.popups[e.popups.length - 1].text : "";
        return {
          title: e.playerCount === 2 ? `PRISMATIC  P${e.activePlayerIndex + 1}` : "PRISMATIC",
          score: p.score.toLocaleString("en-US"),
          accent: "#7ff6ff",
          playing: e.screen === "playing",
          lines: e.screen === "playing" ? [
            { text: `BALL ${p.ball}/${p.maxBalls}   ${p.multiplier}X   ${mode ? mode.name.toUpperCase() : ""}`, color: "#ffd400" },
            { text: `VAULT ${p.vaultOpen ? "OPEN" : `${p.vaultRampHits} RAMPS`}   LOCKS ${p.locksLit}/3`, color: "#39ff14" },
            { text: `PORTAL ${Math.round(p.portalCharge)}%   SOURCE ${Math.round(p.prismaticCharge)}%`, color: "#7ff6ff" },
            { text: `WIZARD ${t.wizardProgress}/6 MODES${t.wizardModeReady ? "  READY" : ""}`, color: "#ff6fd3" }
          ] : [
            { text: e.screen === "gameover" ? "GAME OVER" : "ART & DESIGN BY EVO", color: "#ffd400" },
            { text: "START: PANEL, A BUTTON OR PULL THE KNOB", color: "#cfe6ff" },
            { text: "B / Y: SWITCH VIEW", color: "#cfe6ff" }
          ],
          message: pop
        };
      },
      onActiveChange: (active) => {
        document.body.classList.toggle("in-xr", active);
      },
      fonts: { display: "Audiowide, system-ui, sans-serif", body: '"Chakra Petch", system-ui, sans-serif' }
    });
    this.renderer3d.xr = xr;
    const tel = () => this.engine.telemetry;
    xr.tap(this.audio, {
      playBumper: () => "bumper",
      playBouncerKick: () => "bumper",
      playMeteorSmash: () => "bumper",
      playSlingshot: () => "slingshot",
      playTarget: (_i, isDrop) => isDrop ? "drop_target" : "target",
      playPopTargetHit: () => "target",
      playRollover: () => "rollover",
      playSpinnerTick: () => "spinner",
      playRailStrike: (speed, panX) => speed > 500 ? ["rail", Math.min(1.2, speed / 1e3), panX < 0 ? "left" : "right"] : null,
      playPlungerLaunch: (power) => ["launch", 0.5 + power * 0.6, "right"],
      playAutoPlungerSolenoid: () => ["launch", 0.8, "right"],
      playRampSweep: () => "ramp",
      playPortalWarp: () => "ramp",
      playLockChime: () => "lock",
      playMagneticHoldCapture: () => "lock",
      playTrapDoorChime: () => "lock",
      playSideLaneSave: () => "ball_save",
      playNudge: (tilt) => tilt ? "tilt" : tel().tiltWarnings >= 2 ? "tilt_warning" : "nudge",
      playDrain: (kind) => kind === "multiball" ? ["drain", 0.5] : "drain",
      playSkillShotFanfare: (isSuper) => ["skill_shot", isSuper ? 1.2 : 1],
      playMouthChomp: () => "jackpot",
      playPrismaticSource: () => "jackpot",
      playBonusFanfare: () => ["jackpot", 0.7],
      playExtraBallFanfare: () => "extra_ball",
      playMultiballFanfare: () => "multiball",
      playWizardModeFanfare: () => "multiball"
    });
  }
  saveLeaderboardScore(rawInitials, rawScore) {
    const score = Math.max(0, Math.floor(Number.isFinite(rawScore) ? rawScore : 0));
    const entry = {
      id: `lb_${Date.now()}_${Math.floor(Math.random() * 1e4)}`,
      initials: sanitizeInitials(rawInitials),
      score,
      timestamp: Date.now()
    };
    this.leaderboard = [...this.leaderboard, entry].sort((a, b) => b.score !== a.score ? b.score - a.score : b.timestamp - a.timestamp).slice(0, MAX_LEADERBOARD_ENTRIES);
    if (score > this.engine.highScore) {
      this.engine.highScore = score;
    }
    this.saveProgress();
    return this.leaderboard.find((e) => e.id === entry.id) ?? null;
  }
  buildSavePayload() {
    return {
      schemaVersion: 1,
      highScore: this.engine.highScore,
      lifetimeCredits: 0,
      unlockedArtTier: this.engine.getEffectiveArtTier(),
      upgrades: { ...DEFAULT_UPGRADES },
      remix: { ...this.engine.remix },
      leaderboard: this.leaderboard.map((e) => ({ ...e }))
    };
  }
  saveProgress() {
    persistSavedData(this.buildSavePayload());
  }
  applyHydratedSave(saved) {
    this.engine.highScore = Math.max(this.engine.highScore, saved.highScore);
    this.engine.unlockedArtTier = Math.max(this.engine.unlockedArtTier, saved.unlockedArtTier || 0);
    this.leaderboard = sanitizeLeaderboard(saved.leaderboard);
    this.engine.remix = { ...this.engine.remix, ...saved.remix };
    this.audio.setOptions({
      sfxEnabled: this.engine.remix.sfxEnabled,
      bgmEnabled: this.engine.remix.bgmEnabled,
      voiceEnabled: this.engine.remix.voiceoversEnabled,
      ambientVolume: this.engine.remix.ambientVolume ?? 0.72
    });
    this.ui.applyVisualTheme();
    this.ui.renderTycoonList();
    this.ui.renderLeaderboardList();
    this.ui.syncHUD();
  }
  onRemixChanged() {
    this.audio.setOptions({
      sfxEnabled: this.engine.remix.sfxEnabled,
      bgmEnabled: this.engine.remix.bgmEnabled,
      voiceEnabled: this.engine.remix.voiceoversEnabled,
      ambientVolume: this.engine.remix.ambientVolume ?? 0.72
    });
    this.saveProgress();
  }
  buyUpgrade(key) {
    const def = TYCOON_UPGRADES.find((u) => u.key === key);
    if (!def) return;
    const lvl = this.engine.upgrades[key];
    if (lvl >= def.maxLevel) return;
    const cost = getUpgradeCost(def, lvl);
    if (this.engine.lifetimeCredits < cost) return;
    const prevArtTier = this.engine.getEffectiveArtTier();
    this.engine.lifetimeCredits -= cost;
    this.engine.upgrades[key] = lvl + 1;
    this.engine.applyUpgrades(this.engine.upgrades);
    const newArtTier = this.engine.getEffectiveArtTier();
    this.audio.playRockRiff();
    if (newArtTier > prevArtTier) {
      this.engine.triggerCallout(
        `${def.name} LVL ${lvl + 1}`,
        `NEW BACKGLASS DECAL & CABINET ART UNLOCKED!`,
        def.accent
      );
    } else {
      this.engine.triggerCallout(
        `${def.name} LVL ${lvl + 1}`,
        "UPGRADE INSTALLED",
        def.accent
      );
    }
    this.saveProgress();
    this.ui.syncHUD();
  }
  showHowToPrompt() {
    const el = document.getElementById("howto-prompt");
    if (!el) return;
    const isCoarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
    const grid = document.getElementById("howto-grid");
    if (grid) {
      grid.innerHTML = isCoarse ? `<div><kbd>L / R</kbd> Flippers</div><div><kbd>HOLD LAUNCH</kbd> Skill Shot</div><div><kbd>NUDGE</kbd> Table Bump</div><div><kbd>L / R</kbd> Cycle Top Lanes</div>` : `<div><kbd>Z</kbd>/<kbd>/</kbd> or <kbd>\u2190</kbd><kbd>\u2192</kbd> Flip</div><div><kbd>HOLD SPACE</kbd> Skill Shot</div><div><kbd>SHIFT</kbd> Nudge Table</div><div><kbd>FLIPPERS</kbd> Cycle Top Lanes</div>`;
    }
    let bonuses = document.getElementById("howto-bonuses");
    if (!bonuses) {
      bonuses = document.createElement("div");
      bonuses.id = "howto-bonuses";
      bonuses.className = "howto-bonuses";
      el.appendChild(bonuses);
    }
    bonuses.innerHTML = [
      `<div class="howto-bonus-row"><span class="howto-tag gold">B-A-L-L-S</span><span>Left drop bank: <strong>+12K Dispersion Bonus</strong>, opens Grotto &amp; Hidden Cave, advances Extra Ball.</span></div>`,
      `<div class="howto-bonus-row"><span class="howto-tag cyan">S-T-E-E-L</span><span>Right bank: <strong>+15K Reflection Bonus</strong>, <strong>charges Portals 100%</strong>, opens Grotto &amp; advances Extra Ball.</span></div>`,
      `<div class="howto-bonus-row"><span class="howto-tag lime">E-V-O</span><span>Top lanes: <strong>+10K Refraction Bonus</strong>, <strong>+1X Multiplier</strong> (up to 8X), +30% Source &amp; opens Grotto.</span></div>`,
      `<div class="howto-bonus-row"><span class="howto-tag gold">4 POP-UPS</span><span>2 hits each near flippers build speed &amp; shatter (+6K\u201310K); clear all 4 for <strong>+20K Prism Matrix Clear</strong>!</span></div>`,
      `<div class="howto-bonus-row"><span class="howto-tag pink">MULTIBALL &amp; WIZARD</span><span>Hit ramps \u2192 open <strong>Vault</strong> &amp; lock 3 balls (3-Ball Multiball), or warp lit <strong>Portals</strong> (2/4-Ball). Clear modes, ramps, portals &amp; missions, then shoot <strong>Crystal Jaws</strong> for <strong>4-Ball Wizard Mode</strong>!</span></div>`
    ].join("");
    el.classList.remove("hidden");
    if (this.howtoTimer !== null) window.clearTimeout(this.howtoTimer);
    this.howtoTimer = window.setTimeout(() => {
      el.classList.add("hidden");
      this.howtoTimer = null;
    }, 10500);
  }
  hideHowToPrompt() {
    const el = document.getElementById("howto-prompt");
    if (el) el.classList.add("hidden");
    if (this.howtoTimer !== null) {
      window.clearTimeout(this.howtoTimer);
      this.howtoTimer = null;
    }
  }
  startNewGame(players) {
    this.audio.unlock();
    this.engine.startNewGame(players);
    this.renderer3d.startArrivalIntro(this.engine.time);
    this.showHowToPrompt();
    const dismissBtn = document.getElementById("howto-dismiss-btn");
    if (dismissBtn && !dismissBtn.dataset.bound) {
      dismissBtn.dataset.bound = "1";
      dismissBtn.addEventListener("click", () => this.hideHowToPrompt());
    }
    this.ui.applyVisualTheme();
    this.ui.renderTycoonList();
    this.ui.syncHUD();
  }
  selectGameMode(modeId) {
    this.audio.unlock();
    this.engine.setGameMode(modeId, true);
    this.ui.applyVisualTheme();
    this.ui.syncHUD();
  }
  cycleCity() {
    const idx = EVO_ART_CATALOG.findIndex((a) => a.id === this.engine.remix.cityId);
    const next = EVO_ART_CATALOG[(idx + 1) % EVO_ART_CATALOG.length];
    this.engine.remix.cityId = next.id;
    this.ui.applyVisualTheme();
    this.engine.triggerCallout(next.title, next.cityBonusLabel, next.accentColor);
    this.saveProgress();
  }
  cycleBackglass() {
    const idx = EVO_ART_CATALOG.findIndex((a) => a.id === this.engine.remix.backglassId);
    const next = EVO_ART_CATALOG[(idx + 1) % EVO_ART_CATALOG.length];
    this.engine.remix.backglassId = next.id;
    this.ui.applyVisualTheme();
    this.saveProgress();
  }
  cycleWireframeArt() {
    const idx = WIREFRAME_ART_CATALOG.findIndex((w) => w.id === this.engine.remix.wireframeArtId);
    const next = WIREFRAME_ART_CATALOG[(idx + 1) % WIREFRAME_ART_CATALOG.length];
    this.engine.remix.wireframeArtId = next.id;
    this.engine.triggerCallout(`3D WIREFRAME: ${next.title}`, next.subtitle, next.gridColor);
    this.saveProgress();
  }
  cycleCameraView() {
    const mode = this.renderer3d.cycleCameraMode();
    const camBtn = document.getElementById("cam-mode-btn");
    if (camBtn) {
      camBtn.textContent = `CAM ${mode.toUpperCase()}`;
    }
    this.engine.triggerCallout(`CAM: ${mode.toUpperCase()}`, "3D VIEW", "#00e5ff");
  }
  resizeViewport() {
    const rect = this.stageEl.getBoundingClientRect();
    const w = Math.max(120, Math.floor(rect.width || window.innerWidth));
    const h = Math.max(120, Math.floor(rect.height || window.innerHeight));
    this.renderer3d.resize(w, h);
  }
  bindKeyboardAndCanvasPointer() {
    window.addEventListener("keydown", (e) => {
      if (this.engine.screen === "gameover") return;
      if (document.activeElement && document.activeElement.tagName === "INPUT") return;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      this.audio.unlock();
      if (e.code === "ArrowLeft" || e.code === "KeyZ" || e.code === "KeyA") {
        this.engine.setFlipper("left", true);
      } else if (e.code === "ArrowRight" || e.code === "Slash" || e.code === "KeyD") {
        this.engine.setFlipper("right", true);
      } else if (e.code === "Space" || e.code === "ArrowDown" || e.code === "Enter") {
        if (this.engine.screen === "title") {
          this.startNewGame();
        } else if (this.engine.screen === "playing") {
          this.engine.setPlungerCharge(true);
        }
      } else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "ArrowUp") {
        if (!e.repeat) this.engine.nudgeTable();
      } else if (e.code === "KeyC" && !e.repeat) {
        this.cycleCity();
      } else if (e.code === "KeyM" && !e.repeat) {
        this.engine.cycleGameMode();
      } else if (e.code === "KeyV" && !e.repeat) {
        this.engine.triggerVideoModeManual();
      } else if (e.code === "KeyX" && !e.repeat) {
        this.cycleCameraView();
      } else if (e.code === "KeyP" && !e.repeat) {
        if (this.engine.screen === "playing") {
          this.engine.activatePrismaticSource(false);
          this.ui.syncHUD();
        }
      } else if (e.code === "KeyW" && !e.repeat) {
        if (this.engine.screen === "playing") {
          this.engine.activateRetroWizardMode(false);
          this.ui.syncHUD();
        }
      } else if (e.code === "KeyS" && !e.repeat) {
        if (this.engine.screen === "playing") {
          this.engine.triggerMeteorStorm();
          this.ui.syncHUD();
        }
      } else if (!e.repeat && e.code.startsWith("Digit")) {
        const idx = parseInt(e.code.replace("Digit", ""), 10) - 1;
        if (idx >= 0 && idx < GAME_MODES.length) {
          this.selectGameMode(GAME_MODES[idx].id);
        }
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyZ" || e.code === "KeyA") {
        this.engine.setFlipper("left", false);
      } else if (e.code === "ArrowRight" || e.code === "Slash" || e.code === "KeyD") {
        this.engine.setFlipper("right", false);
      } else if (e.code === "Space" || e.code === "ArrowDown" || e.code === "Enter") {
        this.engine.setPlungerCharge(false);
        this.hideHowToPrompt();
      }
    });
    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.engine.screen !== "playing" || this.ui.isDrawerOpen()) return;
      this.audio.unlock();
      const rect = this.canvas.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      if (this.engine.balls.some((b) => b.inPlunger) && rx > 0.78 && ry > 0.6) {
        this.engine.setPlungerCharge(true);
        return;
      }
      if (rx < 0.5) {
        this.engine.setFlipper("left", true);
      } else {
        this.engine.setFlipper("right", true);
      }
    });
    const releaseCanvasPointers = () => {
      if (this.engine.plungerCharging) this.engine.setPlungerCharge(false);
      this.engine.setFlipper("left", false);
      this.engine.setFlipper("right", false);
    };
    this.canvas.addEventListener("pointerup", releaseCanvasPointers);
    this.canvas.addEventListener("pointercancel", releaseCanvasPointers);
  }
  pollHardwareGamepad() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads?.[0];
    if (!gp) return;
    const leftDown = Boolean(gp.buttons[4]?.pressed || gp.buttons[6]?.pressed || gp.buttons[14]?.pressed || (gp.axes[0] ?? 0) < -0.45);
    const rightDown = Boolean(gp.buttons[5]?.pressed || gp.buttons[7]?.pressed || gp.buttons[15]?.pressed || (gp.axes[0] ?? 0) > 0.45);
    const plungeDown = Boolean(gp.buttons[0]?.pressed || gp.buttons[13]?.pressed);
    const nudgeDown = Boolean(gp.buttons[2]?.pressed || gp.buttons[3]?.pressed);
    if (leftDown !== this.prevGamepadLeft) {
      this.prevGamepadLeft = leftDown;
      this.engine.setFlipper("left", leftDown);
    }
    if (rightDown !== this.prevGamepadRight) {
      this.prevGamepadRight = rightDown;
      this.engine.setFlipper("right", rightDown);
    }
    if (plungeDown !== this.prevGamepadPlunge) {
      this.prevGamepadPlunge = plungeDown;
      this.engine.setPlungerCharge(plungeDown);
    }
    if (nudgeDown && !this.prevGamepadNudge) {
      this.engine.nudgeTable();
    }
    this.prevGamepadNudge = nudgeDown;
  }
  loop(ts) {
    if (this.lastTimestamp === 0) this.lastTimestamp = ts;
    const dt = Math.min((ts - this.lastTimestamp) / 1e3, 0.05);
    this.lastTimestamp = ts;
    this.pollHardwareGamepad();
    if (!this.paused && !this.ui.isDrawerOpen()) {
      const fixedStep = 1 / 60;
      this.accumulator += dt;
      while (this.accumulator >= fixedStep) {
        this.engine.step(fixedStep);
        this.accumulator -= fixedStep;
      }
    }
    this.renderer3d.render(this.engine);
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.ui.syncHUD();
    }
  }
  buildStateSnapshot() {
    const p = this.engine.activePlayer;
    return {
      screen: this.engine.screen,
      score: p.score,
      lives: Math.max(0, p.maxBalls - p.ball + 1),
      player: {
        activePlayer: this.engine.activePlayerIndex + 1,
        playerCount: this.engine.playerCount,
        ballX: Math.round(this.engine.ball.x),
        ballY: Math.round(this.engine.ball.y),
        ballsInPlay: this.engine.balls.length,
        inPlunger: this.engine.ball.inPlunger,
        ballSaverTimer: Number(this.engine.telemetry.ballSaverTimer.toFixed(2)),
        multiballBuildupTimer: Number(this.engine.telemetry.multiballBuildupTimer.toFixed(2)),
        speedMph: this.engine.telemetry.ballSpeedMph,
        multiplier: p.multiplier,
        multiballMultiplier: this.engine.telemetry.multiballMultiplier,
        physicsModifier: this.engine.telemetry.physicsModifier,
        physicsModifierLabel: this.engine.telemetry.physicsModifierLabel,
        mouthOpen: this.engine.centerpiece.mouthOpen,
        mouthShots: this.engine.centerpiece.mouthShots,
        extraBallsEarned: p.extraBallsEarned,
        maxBalls: p.maxBalls,
        extraBallLit: p.ebLit,
        extraBallStatusText: this.engine.telemetry.extraBallStatusText,
        credits: this.engine.lifetimeCredits,
        comboChain: this.engine.telemetry.comboChain,
        portalCharge: Math.round(p.portalCharge),
        totalRampHits: p.totalRampHits,
        vaultRampHits: p.vaultRampHits,
        vaultOpen: p.vaultOpen,
        locksLit: p.locksLit,
        multiballMode: this.engine.telemetry.multiballMode,
        flipperPowerMode: this.engine.telemetry.flipperPowerMode,
        flipperPowerMult: this.engine.telemetry.flipperPowerMult,
        prismaticCharge: Math.round(p.prismaticCharge),
        prismaticSourceActive: this.engine.telemetry.prismaticSourceActive,
        wizardModeActive: this.engine.telemetry.wizardModeActive,
        wizardModeReady: this.engine.telemetry.wizardModeReady,
        wizardProgress: this.engine.telemetry.wizardProgress,
        wizardJackpots: this.engine.telemetry.wizardJackpots,
        prismLightIntensity: Number(this.engine.telemetry.prismLightIntensity.toFixed(3)),
        prismVictoryLit: this.engine.telemetry.prismVictoryLit,
        topperEventKind: this.engine.telemetry.topperEventKind,
        popTargetsRemaining: this.engine.popTargets.filter((pt) => pt.active).length,
        sidePostsActive: [this.engine.sideLanePosts[0].active, this.engine.sideLanePosts[1].active],
        activeMode: this.engine.activeModeId,
        skillShotActive: this.engine.telemetry.skillShotActive,
        skillShotStreak: p.skillShotStreak,
        precisionSkillShots: p.precisionSkillShots,
        secretsUnlocked: this.engine.easterEggs.getUnlockedIds(),
        spinnerSpins: this.engine.spinner.totalSpins,
        meteorStormActive: this.engine.meteorStorm.active,
        stormCombo: this.engine.meteorStorm.stormCombo,
        evoLit: [...p.evoLit],
        ballsLit: [...p.ballsLit],
        steelLit: [...p.steelLit],
        activeMission: this.engine.activeMission ? this.engine.activeMission.title : null,
        cavesFound: p.cavesDiscovered.filter(Boolean).length,
        cluesFound: p.cluesFound.filter(Boolean).length,
        boardCollectedCount: countBoardCollected(p.boardCollected),
        videoModeActive: this.engine.videoMode.active,
        cityId: this.engine.remix.cityId,
        backglassId: this.engine.remix.backglassId,
        wireframeArtId: this.engine.remix.wireframeArtId,
        clearTableMode: Boolean(this.engine.remix.clearTableMode),
        clearTableProgress: Number(this.engine.clearTableProgress.toFixed(3)),
        cameraMode: this.renderer3d.cameraMode,
        magneticHoldActive: this.engine.magneticHold.capturedBallId !== null,
        magneticHoldCaptures: this.engine.magneticHold.captures
      },
      highScore: this.engine.highScore,
      upgrades: { ...this.engine.upgrades }
    };
  }
  registerWindowGameHandle() {
    const self = this;
    window.game = {
      get state() {
        return self.buildStateSnapshot();
      },
      sim(seconds) {
        const steps = Math.max(1, Math.round(seconds * 60));
        for (let i = 0; i < steps; i++) {
          self.engine.step(1 / 60);
        }
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      startNewGame(players) {
        self.startNewGame(players);
      },
      setGameMode(modeId) {
        self.selectGameMode(modeId);
        self.renderer3d.render(self.engine);
      },
      triggerMeteorStorm() {
        self.engine.triggerMeteorStorm();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerVideoMode() {
        self.engine.triggerVideoModeManual();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerMultiball(count = 3) {
        self.engine.launchMultiball(count);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerPrismaticSource() {
        self.engine.activatePrismaticSource(true);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerWizardMode() {
        self.engine.activateRetroWizardMode(true);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      completeWizardVictory() {
        self.engine.completeWizardVictory();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerTopperShow(kind) {
        self.engine.triggerTopperShow(kind, 4);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      hitPopTargetTest(idx = 0) {
        self.engine.hitPopTargetTest(idx);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      openCreatureMouth() {
        self.engine.openCreatureMouth(18, true);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      lightExtraBallChallenge() {
        self.engine.lightExtraBallChallenge();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      shootCreatureMouthTest() {
        self.engine.shootCreatureMouthTest();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerMagneticHoldTest() {
        self.engine.triggerMagneticHoldTest();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      triggerGameOverTest() {
        self.engine.screen = "gameover";
        self.engine.players[0].score = Math.max(self.engine.players[0].score, 42500);
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      cycleCity() {
        self.cycleCity();
      },
      cycleBackglass() {
        self.cycleBackglass();
      },
      cycleWireframeArt() {
        self.cycleWireframeArt();
        self.renderer3d.render(self.engine);
      },
      toggleClearTableMode() {
        self.engine.remix.clearTableMode = !self.engine.remix.clearTableMode;
        self.engine.clearTableProgress = self.engine.remix.clearTableMode ? 1 : 0;
        self.onRemixChanged();
        self.renderer3d.render(self.engine);
        self.ui.syncHUD();
      },
      cycleCameraView() {
        self.cycleCameraView();
      },
      getArtPackage() {
        return buildArtPackageManifest(self.engine.remix);
      },
      getUnlockedSecrets() {
        return self.engine.easterEggs.getUnlockedIds();
      }
    };
  }
};
async function boot() {
  const canvas = document.getElementById("pinball-canvas");
  const hudCanvas = document.getElementById("hud-canvas");
  const stageEl = document.getElementById("playfield-stage");
  if (!canvas || !hudCanvas || !stageEl) return;
  const fallbackSave = {
    schemaVersion: 1,
    highScore: 5e4,
    lifetimeCredits: 0,
    unlockedArtTier: 0,
    upgrades: { ...DEFAULT_UPGRADES },
    remix: { ...DEFAULT_REMIX },
    leaderboard: DEFAULT_LEADERBOARD.map((e) => ({ ...e }))
  };
  const app = new PrismaticPinballApp(canvas, hudCanvas, stageEl, fallbackSave);
  loadSavedData().then((saved) => {
    app.applyHydratedSave(saved);
  }).catch(() => {
  });
}
boot();
