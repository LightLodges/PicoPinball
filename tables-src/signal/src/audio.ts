import { Howl, Howler } from 'howler';
import { CityBeatConfig } from './types';

export type SfxKey =
  | 'flipper_up'
  | 'flipper_down'
  | 'bumper'
  | 'slingshot'
  | 'plunger'
  | 'spray_can'
  | 'target'
  | 'comm_relay'
  | 'shield_on'
  | 'shield_bounce'
  | 'multiball'
  | 'city_switch'
  | 'drain'
  | 'nudge'
  | 'click';

const SFX_FILES: Record<SfxKey, { src: string; volume: number }> = {
  flipper_up: { src: 'assets/audio/sfx_flipper_up.wav', volume: 0.45 },
  flipper_down: { src: 'assets/audio/sfx_flipper_down.wav', volume: 0.3 },
  bumper: { src: 'assets/audio/sfx_bumper.wav', volume: 0.55 },
  slingshot: { src: 'assets/audio/sfx_slingshot.wav', volume: 0.45 },
  plunger: { src: 'assets/audio/sfx_plunger.wav', volume: 0.55 },
  spray_can: { src: 'assets/audio/sfx_spray_can.wav', volume: 0.6 },
  target: { src: 'assets/audio/sfx_target.wav', volume: 0.5 },
  comm_relay: { src: 'assets/audio/sfx_comm_relay.wav', volume: 0.65 },
  shield_on: { src: 'assets/audio/sfx_shield_on.wav', volume: 0.65 },
  shield_bounce: { src: 'assets/audio/sfx_shield_bounce.wav', volume: 0.55 },
  multiball: { src: 'assets/audio/sfx_multiball.wav', volume: 0.7 },
  city_switch: { src: 'assets/audio/sfx_city_switch.wav', volume: 0.7 },
  drain: { src: 'assets/audio/sfx_drain.wav', volume: 0.5 },
  nudge: { src: 'assets/audio/sfx_nudge.wav', volume: 0.6 },
  click: { src: 'assets/audio/sfx_click.wav', volume: 0.4 },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Minor pentatonic / Dorian hip-hop intervals
const SCALE_INTERVALS = [0, 3, 5, 7, 10, 12, 15, 17];

export type CivicBuildingSfx = 'tv_station' | 'courthouse' | 'police_station';

export class AudioManager {
  private sfx: Partial<Record<SfxKey, Howl>> = {};
  private unlocked = false;
  private muted = false;

  // Web Audio API Layered Stem Hip-Hop Engine
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private stemGains: GainNode[] = [];
  private noiseBuffer: AudioBuffer | null = null;
  private schedulerId: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private activeStems = 1; // 1..6 (1 = base loop, 6 = full stems)
  private beatConfig: CityBeatConfig = { bpm: 92, rootMidi: 41, groove: 'boombap' };
  private lastScratchTime = 0;

  // Subtle City-Specific Ambient Soundscape Engine
  private ambientGain: GainNode | null = null;
  private ambientBedFilter: BiquadFilterNode | null = null;
  private ambientBedGain: GainNode | null = null;
  private ambientBedSource: AudioBufferSourceNode | null = null;
  private ambientCityId = 'oakland';
  private ambientCueTimerId: number | null = null;
  private lastCivicSfxTime: Record<CivicBuildingSfx, number> = {
    tv_station: 0,
    courthouse: 0,
    police_station: 0,
  };

  constructor(initialMuted = false) {
    this.muted = initialMuted;
    Howler.mute(this.muted);
  }

  public preload(): void {
    if (Object.keys(this.sfx).length > 0) return;
    (Object.keys(SFX_FILES) as SfxKey[]).forEach((key) => {
      const cfg = SFX_FILES[key];
      this.sfx[key] = new Howl({
        src: [cfg.src],
        volume: cfg.volume,
        preload: true,
      });
    });
  }

  private initStemEngine(): void {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = (Howler.ctx as AudioContext | null) || new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.32;
      this.masterGain.connect(this.ctx.destination);

      // 6 stem buses: 0=Drums(Base), 1=Bass, 2=Hats, 3=Keys, 4=Horns, 5=VocalChop
      this.stemGains = [];
      for (let i = 0; i < 6; i++) {
        const g = this.ctx.createGain();
        g.gain.value = i < this.activeStems ? 1.0 : 0.0;
        g.connect(this.masterGain);
        this.stemGains.push(g);
      }

      // Create reusable 2-second white-noise buffer for snares, hi-hats, vinyl scratches & city ambience
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2.0, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      // Subtle city-specific ambient soundscape bus (independent of stem buses, gentle level)
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.muted ? 0 : 0.14;
      this.ambientGain.connect(this.ctx.destination);

      this.ambientBedFilter = this.ctx.createBiquadFilter();
      this.ambientBedFilter.type = 'bandpass';
      this.ambientBedFilter.frequency.value = 340;
      this.ambientBedFilter.Q.value = 0.7;

      this.ambientBedGain = this.ctx.createGain();
      this.ambientBedGain.gain.value = 0.18;

      this.ambientBedSource = this.ctx.createBufferSource();
      this.ambientBedSource.buffer = this.noiseBuffer;
      this.ambientBedSource.loop = true;
      this.ambientBedSource.connect(this.ambientBedFilter);
      this.ambientBedFilter.connect(this.ambientBedGain);
      this.ambientBedGain.connect(this.ambientGain);
      this.ambientBedSource.start();

      this.applyCityAmbienceTone(this.ambientCityId);
      this.scheduleNextCityAmbienceCue();

      this.nextStepTime = this.ctx.currentTime + 0.06;
      this.currentStep = 0;
      this.schedulerId = window.setInterval(() => this.scheduleLoop(), 25);
    } catch {
      // Ignore audio init errors in restricted environments
    }
  }

  public unlockAndStartBgm(): void {
    if (
      this.unlocked &&
      this.ctx &&
      this.ctx.state === 'running' &&
      (!Howler.ctx || Howler.ctx.state === 'running')
    ) {
      return;
    }
    this.preload();
    this.unlocked = true;
    this.initStemEngine();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (Howler.ctx && Howler.ctx.state === 'suspended') {
      Howler.ctx.resume().catch(() => {});
    }
    this.syncStemVolumes();
  }

  public setCityBeat(beat: CityBeatConfig): void {
    this.beatConfig = { ...beat };
  }

  public setCityAmbience(cityId: string): void {
    this.ambientCityId = cityId;
    this.applyCityAmbienceTone(cityId);
  }

  private applyCityAmbienceTone(cityId: string): void {
    if (!this.ctx || !this.ambientBedFilter || !this.ambientBedGain) return;
    const now = this.ctx.currentTime;
    const profiles: Record<string, { freq: number; q: number; level: number }> = {
      oakland: { freq: 290, q: 0.85, level: 0.2 }, // Cool East Bay harbor air
      'los-angeles': { freq: 420, q: 0.65, level: 0.16 }, // Warm dusk coastal breeze
      atlanta: { freq: 520, q: 0.75, level: 0.15 }, // Warm summer evening air
      minneapolis: { freq: 620, q: 1.05, level: 0.18 }, // Crisp lakeside wind
      baltimore: { freq: 310, q: 0.9, level: 0.19 }, // Waterfront harbor breeze
      miami: { freq: 460, q: 0.55, level: 0.22 }, // Soft ocean surf bed
      barcelona: { freq: 390, q: 0.7, level: 0.16 }, // Warm Mediterranean evening plaza air
      medellin: { freq: 560, q: 0.8, level: 0.17 }, // Mountain valley evening breeze
    };
    const p = profiles[cityId] ?? profiles.oakland;
    this.ambientBedFilter.frequency.setTargetAtTime(p.freq, now, 0.35);
    this.ambientBedFilter.Q.setTargetAtTime(p.q, now, 0.35);
    this.ambientBedGain.gain.setTargetAtTime(p.level, now, 0.35);
  }

  private scheduleNextCityAmbienceCue(): void {
    if (this.ambientCueTimerId !== null) {
      clearTimeout(this.ambientCueTimerId);
    }
    const delayMs = 5200 + Math.random() * 3600;
    this.ambientCueTimerId = window.setTimeout(() => {
      this.triggerCitySignatureSound();
      this.scheduleNextCityAmbienceCue();
    }, delayMs);
  }

  /** Plays a subtle, atmospheric city-specific ambient sound texture matching the active city */
  private triggerCitySignatureSound(): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.ambientGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const cityId = this.ambientCityId;

    if (cityId === 'oakland') {
      // Distant bay foghorn fifth (deep warm low-passed sawtooth)
      for (const freq of [98, 146.83]) {
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        filt.type = 'lowpass';
        filt.frequency.value = 260;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.55);
        g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.ambientGain);
        osc.start(now);
        osc.stop(now + 2.35);
      }
    } else if (cityId === 'miami') {
      // Gentle rhythmic ocean surf swell
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(240, now);
        filt.frequency.linearRampToValueAtTime(720, now + 1.1);
        filt.frequency.exponentialRampToValueAtTime(220, now + 2.6);
        filt.Q.value = 0.9;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 1.0);
        g.gain.exponentialRampToValueAtTime(0.001, now + 2.7);
        src.connect(filt);
        filt.connect(g);
        g.connect(this.ambientGain);
        src.start(now);
        src.stop(now + 2.75);
      }
    } else if (cityId === 'baltimore' || cityId === 'barcelona') {
      // Resonant harbor buoy bell (Baltimore) or warm plaza cathedral chime (Barcelona)
      const baseFreq = cityId === 'baltimore' ? 329.63 : 392.0;
      const partials = [1, 2.02, 2.98];
      partials.forEach((mult, idx) => {
        if (!this.ctx || !this.ambientGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * mult, now);
        const amp = idx === 0 ? 0.14 : idx === 1 ? 0.06 : 0.03;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.9 - idx * 0.35);
        osc.connect(g);
        g.connect(this.ambientGain);
        osc.start(now);
        osc.stop(now + 2.0);
      });
    } else if (cityId === 'minneapolis') {
      // Crisp stone-arch winter wind chime shimmer
      [587.33, 880, 1174.66].forEach((freq, idx) => {
        if (!this.ctx || !this.ambientGain) return;
        const t0 = now + idx * 0.14;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.08, t0 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.15);
        osc.connect(g);
        g.connect(this.ambientGain);
        osc.start(t0);
        osc.stop(t0 + 1.2);
      });
    } else if (cityId === 'medellin') {
      // Soft mountain valley evening bird chirp + breeze
      [1320, 1760, 1568].forEach((freq, idx) => {
        if (!this.ctx || !this.ambientGain) return;
        const t0 = now + idx * 0.12;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.14, t0 + 0.08);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.075, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
        osc.connect(g);
        g.connect(this.ambientGain);
        osc.start(t0);
        osc.stop(t0 + 0.12);
      });
    } else if (cityId === 'atlanta') {
      // Warm evening transit hum + gentle cicada shimmer
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.linearRampToValueAtTime(123.47, now + 1.4);
      filt.type = 'lowpass';
      filt.frequency.value = 340;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.5);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.ambientGain);
      osc.start(now);
      osc.stop(now + 1.85);
    } else {
      // Los Angeles: warm dusk boulevard sunset swell
      for (const freq of [220, 277.18, 329.63]) {
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filt.type = 'lowpass';
        filt.frequency.value = 700;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.065, now + 0.45);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.ambientGain);
        osc.start(now);
        osc.stop(now + 1.8);
      }
    }
  }

  public setActiveStems(count: number): void {
    const clamped = Math.max(1, Math.min(6, Math.round(count)));
    if (clamped === this.activeStems) return;
    this.activeStems = clamped;
    this.syncStemVolumes();
  }

  public getActiveStems(): number {
    return this.activeStems;
  }

  private syncStemVolumes(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.32, now, 0.05);
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(this.muted ? 0 : 0.14, now, 0.08);
    }
    for (let i = 0; i < this.stemGains.length; i++) {
      const target = i < this.activeStems ? 1.0 : 0.0;
      this.stemGains[i].gain.setTargetAtTime(target, now, 0.14);
    }
  }

  private scheduleLoop(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const stepDur = 60 / this.beatConfig.bpm / 4; // 16th note duration
    const lookahead = 0.11;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      // Add subtle hip-hop swing on odd 16th steps
      const swing = this.currentStep % 2 === 1 ? stepDur * 0.12 : 0;
      this.scheduleStep(this.currentStep, this.nextStepTime + swing, stepDur);
      this.nextStepTime += stepDur;
      this.currentStep = (this.currentStep + 1) % 32; // 2-bar loop
    }
  }

  private scheduleStep(step: number, time: number, stepDur: number): void {
    const s16 = step % 16;
    const bar = Math.floor(step / 16);
    const { groove, rootMidi } = this.beatConfig;

    // --- STEM 0: BASE DRUM LOOP (Kick + Snare) ---
    let kick = false;
    let snare = false;
    if (groove === 'boombap') {
      kick = s16 === 0 || s16 === 7 || s16 === 10 || (bar === 1 && s16 === 14);
      snare = s16 === 4 || s16 === 12;
    } else if (groove === 'gfunk') {
      kick = s16 === 0 || s16 === 6 || s16 === 10;
      snare = s16 === 4 || s16 === 12;
    } else if (groove === 'trap') {
      kick = s16 === 0 || s16 === 6 || s16 === 11 || (bar === 1 && s16 === 14);
      snare = s16 === 8;
    } else if (groove === 'club') {
      kick = s16 === 0 || s16 === 3 || s16 === 6 || s16 === 10 || s16 === 12;
      snare = s16 === 4 || s16 === 12;
    } else {
      // latin hip-hop
      kick = s16 === 0 || s16 === 3 || s16 === 8 || s16 === 11;
      snare = s16 === 4 || s16 === 12 || (bar === 1 && s16 === 15);
    }

    if (kick) this.trigKick(time, groove === 'trap' ? 0.85 : 0.72);
    if (snare) this.trigSnare(time, 0.52);

    // --- STEM 1: BASSLINE ---
    if (this.activeStems >= 2) {
      const bassSteps = groove === 'trap' ? [0, 6, 11] : [0, 3, 7, 10, 14];
      if (bassSteps.includes(s16)) {
        const deg =
          s16 === 0 ? 0 : s16 === 10 ? 3 : bar === 1 && s16 >= 11 ? 4 : s16 === 7 ? 2 : 0;
        const note = rootMidi + SCALE_INTERVALS[deg % SCALE_INTERVALS.length];
        this.trigBass(time, midiToFreq(note), stepDur * (groove === 'trap' ? 3.2 : 1.9));
      }
    }

    // --- STEM 2: HI-HATS & PERCUSSION ---
    if (this.activeStems >= 3) {
      const hatHit =
        groove === 'trap'
          ? s16 % 2 === 0 || (bar === 1 && s16 >= 12) || s16 === 7
          : s16 % 2 === 0 || s16 === 15;
      if (hatHit) {
        const open = s16 === 14 || (groove === 'club' && s16 === 6);
        this.trigHat(time, open ? 0.14 : 0.045, open ? 0.24 : 0.18);
      }
    }

    // --- STEM 3: WARM SYNTH / RHODES KEYS ---
    if (this.activeStems >= 4) {
      if (s16 === 0 || s16 === 6 || (bar === 1 && s16 === 12)) {
        const chordRoot = rootMidi + 12 + (bar === 1 && s16 >= 12 ? 5 : s16 === 6 ? 3 : 0);
        this.trigKeysChord(time, chordRoot, stepDur * 3.4);
      }
    }

    // --- STEM 4: BRASS / HORN STABS ---
    if (this.activeStems >= 5) {
      if ((bar === 0 && (s16 === 0 || s16 === 10)) || (bar === 1 && (s16 === 4 || s16 === 14))) {
        const hornNote = rootMidi + 24 + (s16 === 14 ? 7 : s16 === 10 ? 3 : 0);
        this.trigHorn(time, midiToFreq(hornNote), stepDur * 1.6);
      }
    }

    // --- STEM 5: VOCAL CHOP / LEAD RIFF ---
    if (this.activeStems >= 6) {
      const riffMap: Record<number, number> = {
        2: 4,
        5: 5,
        8: 3,
        11: 2,
        14: 0,
      };
      const deg = riffMap[s16];
      if (deg !== undefined) {
        const chopNote = rootMidi + 24 + SCALE_INTERVALS[deg] + (bar === 1 ? 12 : 0);
        this.trigVocalChop(time, midiToFreq(chopNote), stepDur * 1.4);
      }
    }
  }

  private trigKick(time: number, gainAmt: number): void {
    if (!this.ctx || !this.stemGains[0]) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
    osc.connect(g);
    g.connect(this.stemGains[0]);
    osc.start(time);
    osc.stop(time + 0.25);
  }

  private trigSnare(time: number, gainAmt: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.stemGains[0]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.stemGains[0]);
    src.start(time);
    src.stop(time + 0.15);

    // Body snap
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(115, time + 0.06);
    og.gain.setValueAtTime(gainAmt * 0.55, time);
    og.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    osc.connect(og);
    og.connect(this.stemGains[0]);
    osc.start(time);
    osc.stop(time + 0.09);
  }

  private trigBass(time: number, freq: number, dur: number): void {
    if (!this.ctx || !this.stemGains[1]) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + dur);
    g.gain.setValueAtTime(0.42, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.stemGains[1]);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private trigHat(time: number, dur: number, gainAmt: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.stemGains[2]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainAmt, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.stemGains[2]);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private trigKeysChord(time: number, rootMidi: number, dur: number): void {
    if (!this.ctx || !this.stemGains[3]) return;
    const intervals = [0, 3, 7, 10];
    for (const iv of intervals) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(rootMidi + iv), time);
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.11, time + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, time + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.stemGains[3]);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }
  }

  private trigHorn(time: number, freq: number, dur: number): void {
    if (!this.ctx || !this.stemGains[4]) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(750, time + dur);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.18, time + 0.018);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.stemGains[4]);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private trigVocalChop(time: number, freq: number, dur: number): void {
    if (!this.ctx || !this.stemGains[5]) return;
    const osc = this.ctx.createOscillator();
    const formant = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.04, time + dur * 0.5);
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(1150, time);
    formant.Q.value = 3.2;
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.16, time + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(formant);
    formant.connect(g);
    g.connect(this.stemGains[5]);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  /** Realistic DJ vinyl scratch triggered by the Left Orbit Spinner! */
  public playDjScratch(intensity = 1.0): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastScratchTime < 0.055) return;
    this.lastScratchTime = now;

    const clamped = Math.max(0.4, Math.min(1.5, intensity));
    const dur = 0.085;

    // Pitch-swept sawtooth vinyl chirp
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    const up = Math.random() > 0.45;
    const startF = up ? 340 * clamped : 1380 * clamped;
    const midF = up ? 1480 * clamped : 310 * clamped;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(midF, now + dur * 0.65);
    osc.frequency.exponentialRampToValueAtTime(startF * 0.8, now + dur);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750, now);
    filter.Q.value = 2.4;

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.01);

    // Subtle vinyl grit noise burst
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const nFilt = this.ctx.createBiquadFilter();
      nFilt.type = 'bandpass';
      nFilt.frequency.setValueAtTime(2800, now);
      nFilt.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
      nSrc.connect(nFilt);
      nFilt.connect(ng);
      ng.connect(this.masterGain);
      nSrc.start(now);
      nSrc.stop(now + dur + 0.01);
    }
  }

  private lastRadioSquelchTime = 0;

  /** Subtle, warm Signal App handheld radio squelch + encrypted comms chime */
  public playRadioSquelch(kind: 'incoming' | 'alert' | 'crew' | 'city' = 'incoming'): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastRadioSquelchTime < 0.35) return;
    this.lastRadioSquelchTime = now;

    // 1. Soft bandpass radio air burst (kept light and warm)
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const nFilt = this.ctx.createBiquadFilter();
      nFilt.type = 'bandpass';
      nFilt.frequency.setValueAtTime(kind === 'alert' ? 2000 : kind === 'city' ? 1850 : 2200, now);
      nFilt.Q.value = kind === 'city' ? 1.8 : 2.4;
      const ng = this.ctx.createGain();
      const noisePeak = kind === 'city' ? 0.045 : 0.075;
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(noisePeak, now + 0.008);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
      nSrc.connect(nFilt);
      nFilt.connect(ng);
      ng.connect(this.masterGain);
      nSrc.start(now);
      nSrc.stop(now + 0.055);
    }

    // 2. Warm comms chime tones
    const notes =
      kind === 'alert'
        ? [622, 466, 622]
        : kind === 'crew'
          ? [659.25, 880, 1046.5]
          : kind === 'city'
            ? [440, 554.37, 659.25]
            : [659.25, 880];

    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t0 = now + 0.02 + idx * 0.042;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = kind === 'alert' ? 'square' : kind === 'city' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      const peak = kind === 'alert' ? 0.06 : kind === 'city' ? 0.065 : 0.08;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.058);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.065);
    });
  }

  /** Dramatic two-tone Red Alert / Warden security klaxon cue */
  public playRedAlertCue(): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [520, 390, 520];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t0 = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, t0 + 0.095);
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.095);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.1);
    });
  }

  /** Distinct architectural landmark SFX for the back civic row: TV Station, Courthouse, and Police Station */
  public playCivicSfx(building: CivicBuildingSfx): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCivicSfxTime[building] < 0.65) return;
    this.lastCivicSfxTime[building] = now;

    if (building === 'tv_station') {
      // Sleek 3-note broadcast studio ON-AIR ident chime (G4 -> C5 -> E5) + crisp carrier blip
      const notes = [392.0, 523.25, 659.25];
      notes.forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const t0 = now + idx * 0.085;
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        overtone.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        overtone.frequency.setValueAtTime(freq * 2, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.16, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
        osc.connect(g);
        overtone.connect(g);
        g.connect(this.masterGain);
        osc.start(t0);
        overtone.start(t0);
        osc.stop(t0 + 0.3);
        overtone.stop(t0 + 0.3);
      });
    } else if (building === 'courthouse') {
      // Authoritative wooden judge's gavel double-knock + deep marble hall resonance
      [0, 0.16].forEach((offset, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const t0 = now + offset;
        const woodOsc = this.ctx.createOscillator();
        const woodGain = this.ctx.createGain();
        woodOsc.type = 'triangle';
        woodOsc.frequency.setValueAtTime(idx === 0 ? 220 : 205, t0);
        woodOsc.frequency.exponentialRampToValueAtTime(86, t0 + 0.055);
        woodGain.gain.setValueAtTime(0.32, t0);
        woodGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
        woodOsc.connect(woodGain);
        woodGain.connect(this.masterGain);
        woodOsc.start(t0);
        woodOsc.stop(t0 + 0.12);

        if (this.noiseBuffer) {
          const snapSrc = this.ctx.createBufferSource();
          snapSrc.buffer = this.noiseBuffer;
          const snapFilt = this.ctx.createBiquadFilter();
          snapFilt.type = 'bandpass';
          snapFilt.frequency.setValueAtTime(1150, t0);
          snapFilt.Q.value = 1.8;
          const snapGain = this.ctx.createGain();
          snapGain.gain.setValueAtTime(0.24, t0);
          snapGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.045);
          snapSrc.connect(snapFilt);
          snapFilt.connect(snapGain);
          snapGain.connect(this.masterGain);
          snapSrc.start(t0);
          snapSrc.stop(t0 + 0.05);
        }
      });

      // Subtle marble-hall low resonance tail
      const hallOsc = this.ctx.createOscillator();
      const hallGain = this.ctx.createGain();
      hallOsc.type = 'sine';
      hallOsc.frequency.setValueAtTime(130.81, now + 0.16);
      hallGain.gain.setValueAtTime(0.001, now + 0.16);
      hallGain.gain.linearRampToValueAtTime(0.08, now + 0.2);
      hallGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      hallOsc.connect(hallGain);
      hallGain.connect(this.masterGain);
      hallOsc.start(now + 0.16);
      hallOsc.stop(now + 0.64);
    } else {
      // Official Police Station precinct dispatch chirp + brief lowpass-smoothed patrol yelp
      const beepOsc = this.ctx.createOscillator();
      const beepGain = this.ctx.createGain();
      beepOsc.type = 'sine';
      beepOsc.frequency.setValueAtTime(1180, now);
      beepGain.gain.setValueAtTime(0.001, now);
      beepGain.gain.linearRampToValueAtTime(0.11, now + 0.008);
      beepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      beepOsc.connect(beepGain);
      beepGain.connect(this.masterGain);
      beepOsc.start(now);
      beepOsc.stop(now + 0.06);

      const sirenOsc = this.ctx.createOscillator();
      const sirenFilt = this.ctx.createBiquadFilter();
      const sirenGain = this.ctx.createGain();
      sirenOsc.type = 'sawtooth';
      sirenOsc.frequency.setValueAtTime(640, now + 0.065);
      sirenOsc.frequency.exponentialRampToValueAtTime(960, now + 0.2);
      sirenOsc.frequency.exponentialRampToValueAtTime(600, now + 0.36);
      sirenFilt.type = 'lowpass';
      sirenFilt.frequency.value = 1450;
      sirenGain.gain.setValueAtTime(0.001, now + 0.065);
      sirenGain.gain.linearRampToValueAtTime(0.12, now + 0.09);
      sirenGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      sirenOsc.connect(sirenFilt);
      sirenFilt.connect(sirenGain);
      sirenGain.connect(this.masterGain);
      sirenOsc.start(now + 0.065);
      sirenOsc.stop(now + 0.4);
    }
  }

  private lastSubwaySfxTime = 0;
  private lastSubwayExitSfxTime = 0;
  private lastTraversalSfxTime = 0;
  private lastCityTravelSfxTime = 0;

  /** Creates a stereo-panned output bus (with smooth pan sweep if panEnd is given) connected to masterGain */
  private createPannedBus(
    panStart: number,
    panEnd?: number,
    panDur = 0.35,
    startTime?: number,
  ): AudioNode | null {
    if (!this.ctx || !this.masterGain) return null;
    const now = startTime ?? this.ctx.currentTime;
    const clampedStart = Math.max(-0.85, Math.min(0.85, panStart));
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(clampedStart, now);
      if (typeof panEnd === 'number') {
        const clampedEnd = Math.max(-0.85, Math.min(0.85, panEnd));
        panner.pan.linearRampToValueAtTime(clampedEnd, now + Math.max(0.04, panDur));
      }
      panner.connect(this.masterGain);
      return panner;
    }
    return this.masterGain;
  }

  /**
   * Underground subway getaway sequence:
   * - Stereo-panned tunnel air whoosh + deep sub-bass train rumble
   * - Metallic rail bogie clacks
   * - Screeching train wheel-on-rail brakes/turn
   * - Muffled underground radio chatter through tunnel concrete
   */
  public playSubwayWhoosh(side: 'left' | 'right' = 'left'): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastSubwaySfxTime < 0.48) return;
    this.lastSubwaySfxTime = now;

    // Left subway runs left -> left inlane; right subway runs right -> upper left orbit
    const panStart = side === 'left' ? -0.35 : 0.45;
    const panEnd = side === 'left' ? -0.68 : -0.52;
    const bus = this.createPannedBus(panStart, panEnd, 0.64, now) ?? this.masterGain;

    // 1. Tunnel air whoosh (bandpass-swept noise)
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(160, now);
      bp.frequency.exponentialRampToValueAtTime(980, now + 0.24);
      bp.frequency.exponentialRampToValueAtTime(220, now + 0.62);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.38, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.66);

      src.connect(bp);
      bp.connect(g);
      g.connect(bus);
      src.start(now);
      src.stop(now + 0.68);
    }

    // 2. Deep underground train rumble (sub-bass sweep)
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(58, now);
    sub.frequency.exponentialRampToValueAtTime(102, now + 0.22);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.58);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.3, now + 0.1);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    sub.connect(subGain);
    subGain.connect(bus);
    sub.start(now);
    sub.stop(now + 0.62);

    // 3. Double metallic rail clack ("ka-chunk!")
    for (const offset of [0.05, 0.2]) {
      const clack = this.ctx.createOscillator();
      const cGain = this.ctx.createGain();
      clack.type = 'square';
      clack.frequency.setValueAtTime(340, now + offset);
      clack.frequency.exponentialRampToValueAtTime(110, now + offset + 0.055);
      cGain.gain.setValueAtTime(0.001, now + offset);
      cGain.gain.linearRampToValueAtTime(0.14, now + offset + 0.006);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);
      clack.connect(cGain);
      cGain.connect(bus);
      clack.start(now + offset);
      clack.stop(now + offset + 0.07);
    }

    // 4. Screeching train wheel-on-rail flange harmonics (cleanly bandpassed, non-harsh)
    const screechStart = now + 0.1;
    const screechDur = 0.44;
    const screechFilter = this.ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.setValueAtTime(2480, screechStart);
    screechFilter.frequency.exponentialRampToValueAtTime(1920, screechStart + screechDur);
    screechFilter.Q.value = 5.5;

    const screechGain = this.ctx.createGain();
    screechGain.gain.setValueAtTime(0.001, screechStart);
    screechGain.gain.linearRampToValueAtTime(0.095, screechStart + 0.07);
    screechGain.gain.setValueAtTime(0.08, screechStart + 0.24);
    screechGain.gain.exponentialRampToValueAtTime(0.001, screechStart + screechDur);

    screechFilter.connect(screechGain);
    screechGain.connect(bus);

    const screechPartials = [
      { f0: 2180, f1: 1760, type: 'sawtooth' as OscillatorType, amp: 0.55 },
      { f0: 2890, f1: 2340, type: 'sine' as OscillatorType, amp: 0.45 },
    ];
    for (const p of screechPartials) {
      const osc = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(p.f0, screechStart);
      osc.frequency.exponentialRampToValueAtTime(p.f1, screechStart + screechDur);
      pg.gain.value = p.amp;
      osc.connect(pg);
      pg.connect(screechFilter);
      osc.start(screechStart);
      osc.stop(screechStart + screechDur + 0.02);
    }

    // 5. Muffled underground radio chatter (syllabic formant bursts through tunnel lowpass)
    const radioBus = this.ctx.createBiquadFilter();
    radioBus.type = 'lowpass';
    radioBus.frequency.value = 1150;
    radioBus.Q.value = 0.9;

    const radioMaster = this.ctx.createGain();
    radioMaster.gain.value = 0.22;
    radioBus.connect(radioMaster);
    radioMaster.connect(bus);

    const syllables = [
      { offset: 0.08, dur: 0.075, pitch: 155, formant: 620 },
      { offset: 0.175, dur: 0.06, pitch: 178, formant: 860 },
      { offset: 0.255, dur: 0.09, pitch: 148, formant: 540 },
      { offset: 0.37, dur: 0.065, pitch: 168, formant: 780 },
      { offset: 0.46, dur: 0.08, pitch: 142, formant: 600 },
    ];
    for (const syl of syllables) {
      const t0 = now + syl.offset;
      const vox = this.ctx.createOscillator();
      const formant = this.ctx.createBiquadFilter();
      const vg = this.ctx.createGain();
      vox.type = 'sawtooth';
      vox.frequency.setValueAtTime(syl.pitch, t0);
      vox.frequency.linearRampToValueAtTime(syl.pitch * 0.9, t0 + syl.dur);
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(syl.formant, t0);
      formant.Q.value = 3.6;
      vg.gain.setValueAtTime(0.001, t0);
      vg.gain.linearRampToValueAtTime(0.75, t0 + 0.014);
      vg.gain.exponentialRampToValueAtTime(0.001, t0 + syl.dur);
      vox.connect(formant);
      formant.connect(vg);
      vg.connect(radioBus);
      vox.start(t0);
      vox.stop(t0 + syl.dur + 0.01);
    }

    // Soft muffled walkie-talkie static crackle & end-squelch
    if (this.noiseBuffer) {
      const staticSrc = this.ctx.createBufferSource();
      staticSrc.buffer = this.noiseBuffer;
      const staticBp = this.ctx.createBiquadFilter();
      staticBp.type = 'bandpass';
      staticBp.frequency.value = 920;
      staticBp.Q.value = 2.0;
      const staticGain = this.ctx.createGain();
      staticGain.gain.setValueAtTime(0.001, now + 0.06);
      staticGain.gain.linearRampToValueAtTime(0.14, now + 0.12);
      staticGain.gain.setValueAtTime(0.1, now + 0.5);
      staticGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      staticSrc.connect(staticBp);
      staticBp.connect(staticGain);
      staticGain.connect(radioBus);
      staticSrc.start(now + 0.06);
      staticSrc.stop(now + 0.6);
    }
  }

  /** Directional cue when emerging from a hidden subway ramp so the player knows where the ball feeds */
  public playSubwayExit(side: 'left' | 'right', destination: 'inlane' | 'orbit'): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastSubwayExitSfxTime < 0.35) return;
    this.lastSubwayExitSfxTime = now;

    const panStart = destination === 'inlane' ? -0.68 : -0.5;
    const panEnd = destination === 'inlane' ? -0.58 : -0.1;
    const bus = this.createPannedBus(panStart, panEnd, 0.24, now) ?? this.masterGain;

    // Air-vent release pop
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(destination === 'inlane' ? 760 : 520, now);
      bp.frequency.exponentialRampToValueAtTime(destination === 'inlane' ? 320 : 1650, now + 0.16);
      bp.Q.value = 1.8;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.24, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      nSrc.start(now);
      nSrc.stop(now + 0.2);
    }

    // Directional pitch contour: descending for left-inlane flipper drop, ascending for upper orbit escape
    const freqs = destination === 'inlane' ? [587.33, 440.0] : [440.0, 659.25, 880.0];
    freqs.forEach((freq, idx) => {
      if (!this.ctx) return;
      const t0 = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(side === 'left' ? 0.14 : 0.15, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      osc.connect(g);
      g.connect(bus);
      osc.start(t0);
      osc.stop(t0 + 0.15);
    });
  }

  /** Ascending directional whoosh when the ball climbs the left or right elevated ramp */
  public playRampClimb(side: 'left' | 'right'): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastTraversalSfxTime < 0.14) return;
    this.lastTraversalSfxTime = now;

    const pan = side === 'left' ? -0.62 : 0.62;
    const bus = this.createPannedBus(pan, pan * 0.7, 0.26, now) ?? this.masterGain;

    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340, now);
      bp.frequency.exponentialRampToValueAtTime(1480, now + 0.24);
      bp.Q.value = 2.0;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.22, now + 0.05);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      nSrc.start(now);
      nSrc.stop(now + 0.28);
    }

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(740, now + 0.22);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /** Cross-table stereo warp whoosh when the ball pierces a back-wall ramp portal to the opposite wall */
  public playWallPortalWarp(side: 'left' | 'right'): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastTraversalSfxTime < 0.12) return;
    this.lastTraversalSfxTime = now;

    // Left ramp warps from back-left -> right wall; right ramp warps from back-right -> left wall
    const panStart = side === 'left' ? -0.75 : 0.75;
    const panEnd = side === 'left' ? 0.75 : -0.75;
    const bus = this.createPannedBus(panStart, panEnd, 0.26, now) ?? this.masterGain;

    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(480, now);
      bp.frequency.exponentialRampToValueAtTime(1950, now + 0.13);
      bp.frequency.exponentialRampToValueAtTime(620, now + 0.28);
      bp.Q.value = 2.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.26, now + 0.06);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      nSrc.start(now);
      nSrc.stop(now + 0.3);
    }

    // Shimmering dimensional phase chirp
    [523.25, 783.99].forEach((freq, idx) => {
      if (!this.ctx) return;
      const t0 = now + idx * 0.04;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.45, t0 + 0.18);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
      osc.connect(g);
      g.connect(bus);
      osc.start(t0);
      osc.stop(t0 + 0.22);
    });
  }

  /** Directional wireform exit whoosh panned to the destination flipper inlane */
  public playRampExitWhoosh(side: 'left' | 'right'): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastTraversalSfxTime < 0.12) return;
    this.lastTraversalSfxTime = now;

    // Left ramp exits on RIGHT wall -> right inlane; right ramp exits on LEFT wall -> left inlane
    const exitPan = side === 'left' ? 0.68 : -0.68;
    const bus = this.createPannedBus(exitPan, exitPan * 0.85, 0.22, now) ?? this.masterGain;

    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, now);
      bp.frequency.exponentialRampToValueAtTime(380, now + 0.22);
      bp.Q.value = 1.9;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.24, now + 0.03);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      nSrc.start(now);
      nSrc.stop(now + 0.26);
    }

    // Crisp descending inlane drop cue
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(392, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /** Fast directional stereo sweep across the upper arch when ripping a left or right orbit */
  public playOrbitWhoosh(side: 'left' | 'right', speed = 500): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastTraversalSfxTime < 0.16) return;
    this.lastTraversalSfxTime = now;

    const panStart = side === 'left' ? -0.7 : 0.7;
    const panEnd = side === 'left' ? 0.55 : -0.55;
    const bus = this.createPannedBus(panStart, panEnd, 0.22, now) ?? this.masterGain;
    const intensity = Math.max(0.6, Math.min(1.25, speed / 520));

    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420 * intensity, now);
      bp.frequency.exponentialRampToValueAtTime(1550 * intensity, now + 0.11);
      bp.frequency.exponentialRampToValueAtTime(480, now + 0.22);
      bp.Q.value = 1.7;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.18 * intensity, now + 0.05);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      nSrc.start(now);
      nSrc.stop(now + 0.25);
    }
  }

  /** Directional solenoid kickout cue when a 2-second ball hold releases back into play */
  public playHoldKickout(zone: 'vault' | 'fridge' | 'portal'): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const panStart = zone === 'fridge' ? -0.58 : zone === 'vault' ? 0.58 : 0.35;
    const panEnd = zone === 'fridge' ? 0.12 : -0.22;
    const bus = this.createPannedBus(panStart, panEnd, 0.18, now) ?? this.masterGain;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Portal travel whoosh + rising city-handoff chord when transitioning between cities */
  public playCityPortalTravel(isPreview = false): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - this.lastCityTravelSfxTime < 0.5) return;
    this.lastCityTravelSfxTime = now;

    const bus = this.createPannedBus(-0.55, 0.55, 0.48, now) ?? this.masterGain;

    // 1. Dimensional portal travel air sweep
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(260, now);
      bp.frequency.exponentialRampToValueAtTime(1850, now + 0.24);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.52);
      bp.Q.value = 1.9;
      const ng = this.ctx.createGain();
      const peak = isPreview ? 0.18 : 0.3;
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(peak, now + 0.1);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      nSrc.start(now);
      nSrc.stop(now + 0.56);
    }

    // 2. Rising city-handoff arrival chord
    const notes = isPreview ? [587.33, 880.0] : [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const t0 = now + 0.08 + idx * 0.065;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(isPreview ? 0.09 : 0.13, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(g);
      g.connect(bus);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  /**
   * Celebratory urban hip-hop audio suite for City Clear, Portal Handoff, Wizard Mode / Every Block Lit, and High Score.
   * Layers punchy brass/synth fanfare stabs, hype DJ airhorn, crowd cheer swell, and stereo firework pops & crackles.
   */
  public playCelebrationSfx(tier: 'city_clear' | 'portal_handoff' | 'wizard_win' | 'high_score'): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const rootMidi = this.beatConfig.rootMidi + 24; // Bright horn register

    // 1. Punchy Brass / Synth Fanfare Stabs
    const stabs: Array<{ offset: number; intervals: number[]; dur: number; gain: number }> =
      tier === 'wizard_win'
        ? [
            { offset: 0.0, intervals: [0, 7, 12], dur: 0.24, gain: 0.24 },
            { offset: 0.16, intervals: [4, 7, 12], dur: 0.22, gain: 0.24 },
            { offset: 0.32, intervals: [5, 9, 14], dur: 0.24, gain: 0.26 },
            { offset: 0.48, intervals: [7, 11, 14, 19], dur: 0.32, gain: 0.28 },
            { offset: 0.72, intervals: [0, 4, 7, 12, 16], dur: 0.85, gain: 0.32 },
          ]
        : tier === 'high_score'
          ? [
              { offset: 0.0, intervals: [0, 4, 7], dur: 0.22, gain: 0.22 },
              { offset: 0.18, intervals: [5, 9, 12], dur: 0.22, gain: 0.24 },
              { offset: 0.36, intervals: [7, 11, 14], dur: 0.24, gain: 0.25 },
              { offset: 0.56, intervals: [0, 4, 7, 12, 14], dur: 0.78, gain: 0.28 },
            ]
          : tier === 'portal_handoff'
            ? [
                { offset: 0.0, intervals: [0, 7, 12], dur: 0.2, gain: 0.22 },
                { offset: 0.15, intervals: [4, 7, 14], dur: 0.22, gain: 0.24 },
                { offset: 0.32, intervals: [7, 12, 16], dur: 0.52, gain: 0.26 },
              ]
            : [
                { offset: 0.0, intervals: [0, 4, 7], dur: 0.18, gain: 0.21 },
                { offset: 0.14, intervals: [5, 9, 12], dur: 0.2, gain: 0.23 },
                { offset: 0.3, intervals: [7, 12, 16], dur: 0.48, gain: 0.26 },
              ];

    for (const stab of stabs) {
      this.trigBrassFanfareStab(now + stab.offset, rootMidi, stab.intervals, stab.dur, stab.gain);
    }

    // 2. Signature Urban Hip-Hop DJ Airhorn (rhythmic hype taps)
    if (tier === 'wizard_win') {
      this.trigAirhornBlast(now + 0.06, 0.14, 0.17, -0.25);
      this.trigAirhornBlast(now + 0.24, 0.14, 0.18, 0.25);
      this.trigAirhornBlast(now + 0.44, 0.46, 0.21, 0.0);
    } else if (tier === 'city_clear' || tier === 'portal_handoff') {
      this.trigAirhornBlast(now + 0.08, 0.13, 0.15, -0.2);
      this.trigAirhornBlast(now + 0.26, 0.28, 0.17, 0.2);
    } else {
      this.trigAirhornBlast(now + 0.14, 0.34, 0.16, 0.0);
    }

    // 3. Block-Party Crowd Cheer Swell
    const cheerDur = tier === 'wizard_win' ? 2.4 : tier === 'high_score' ? 1.9 : 1.45;
    const cheerLevel = tier === 'wizard_win' ? 0.32 : tier === 'high_score' ? 0.26 : 0.22;
    this.trigCrowdCheer(now + 0.12, cheerDur, cheerLevel);

    // 4. Shimmering Uplifting Synth Arpeggio Sparkle
    const arpNotes =
      tier === 'wizard_win'
        ? [0, 4, 7, 12, 16, 19, 24]
        : [0, 4, 7, 12, 16];
    arpNotes.forEach((iv, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t0 = now + 0.1 + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(rootMidi + 12 + iv), t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });

    // 5. Staggered Stereo Firework Pops & Crackles
    const fwSchedule: Array<{ offset: number; pan: number; intensity: number }> =
      tier === 'wizard_win'
        ? [
            { offset: 0.18, pan: -0.62, intensity: 1.0 },
            { offset: 0.46, pan: 0.58, intensity: 1.05 },
            { offset: 0.78, pan: 0.0, intensity: 1.15 },
            { offset: 1.14, pan: -0.45, intensity: 0.95 },
            { offset: 1.48, pan: 0.48, intensity: 1.1 },
          ]
        : tier === 'high_score'
          ? [
              { offset: 0.2, pan: -0.5, intensity: 0.95 },
              { offset: 0.56, pan: 0.5, intensity: 1.0 },
              { offset: 0.94, pan: 0.0, intensity: 1.05 },
            ]
          : [
              { offset: 0.16, pan: -0.48, intensity: 0.92 },
              { offset: 0.48, pan: 0.52, intensity: 0.98 },
            ];

    for (const fw of fwSchedule) {
      this.scheduleFireworkPop(now + fw.offset, fw.pan, fw.intensity);
    }
  }

  /** Play a single stereo-panned firework mortar pop + sparkling crackle burst */
  public playFireworkBurstSfx(pan = 0, intensity = 0.9): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    this.scheduleFireworkPop(this.ctx.currentTime, pan, intensity);
  }

  private trigBrassFanfareStab(
    startTime: number,
    rootMidi: number,
    intervals: number[],
    dur: number,
    gainAmt: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const bus = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, startTime);
    filter.frequency.exponentialRampToValueAtTime(1150, startTime + dur);
    filter.Q.value = 1.6;

    bus.gain.setValueAtTime(0.001, startTime);
    bus.gain.linearRampToValueAtTime(gainAmt, startTime + 0.02);
    bus.gain.setValueAtTime(gainAmt * 0.82, startTime + dur * 0.65);
    bus.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    filter.connect(bus);
    bus.connect(this.masterGain);

    for (const iv of intervals) {
      const freq = midiToFreq(rootMidi + iv);
      // Slight dual-oscillator detune for fat brass section width
      for (const detune of [-7, 7]) {
        const osc = this.ctx.createOscillator();
        const og = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, startTime);
        osc.detune.setValueAtTime(detune, startTime);
        og.gain.value = 1 / (intervals.length * 1.9);
        osc.connect(og);
        og.connect(filter);
        osc.start(startTime);
        osc.stop(startTime + dur + 0.03);
      }
    }
  }

  private trigAirhornBlast(startTime: number, dur: number, gainAmt: number, pan: number): void {
    if (!this.ctx || !this.masterGain) return;
    const bus = this.createPannedBus(pan, pan, dur, startTime) ?? this.masterGain;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1350, startTime);
    filter.Q.value = 1.9;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(gainAmt, startTime + 0.015);
    g.gain.setValueAtTime(gainAmt * 0.9, startTime + dur * 0.78);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    filter.connect(g);
    g.connect(bus);

    // Classic hip-hop/reggae airhorn pitch-up attack on slightly detuned high saws
    for (const [f0, f1] of [
      [415, 494],
      [422, 502],
      [622, 740],
    ]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f0, startTime);
      osc.frequency.exponentialRampToValueAtTime(f1, startTime + 0.038);
      osc.frequency.setValueAtTime(f1, startTime + dur * 0.85);
      osc.connect(filter);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.02);
    }
  }

  private trigCrowdCheer(startTime: number, dur: number, level: number): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return;
    const formants = [
      { freq: 720, q: 1.4, pan: -0.42, amp: 0.42 },
      { freq: 1320, q: 1.8, pan: 0.0, amp: 0.36 },
      { freq: 2350, q: 2.1, pan: 0.42, amp: 0.24 },
    ];
    for (const f of formants) {
      const bus = this.createPannedBus(f.pan, f.pan * 0.6, dur, startTime) ?? this.masterGain;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f.freq * 0.85, startTime);
      bp.frequency.linearRampToValueAtTime(f.freq * 1.15, startTime + dur * 0.28);
      bp.frequency.linearRampToValueAtTime(f.freq * 0.92, startTime + dur);
      bp.Q.value = f.q;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, startTime);
      g.gain.linearRampToValueAtTime(level * f.amp, startTime + Math.min(0.26, dur * 0.22));
      g.gain.setValueAtTime(level * f.amp * 0.78, startTime + dur * 0.58);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

      src.connect(bp);
      bp.connect(g);
      g.connect(bus);
      src.start(startTime);
      src.stop(startTime + dur + 0.03);
    }
  }

  private scheduleFireworkPop(startTime: number, pan: number, intensity: number): void {
    if (!this.ctx || !this.masterGain) return;
    const bus = this.createPannedBus(pan, pan, 0.55, startTime) ?? this.masterGain;
    const amp = Math.max(0.5, Math.min(1.3, intensity));

    // 1. Deep mortar shell thump
    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(148, startTime);
    thump.frequency.exponentialRampToValueAtTime(38, startTime + 0.14);
    tg.gain.setValueAtTime(0.001, startTime);
    tg.gain.linearRampToValueAtTime(0.32 * amp, startTime + 0.008);
    tg.gain.exponentialRampToValueAtTime(0.001, startTime + 0.19);
    thump.connect(tg);
    tg.connect(bus);
    thump.start(startTime);
    thump.stop(startTime + 0.21);

    // 2. Crisp shell burst pop
    if (this.noiseBuffer) {
      const popSrc = this.ctx.createBufferSource();
      popSrc.buffer = this.noiseBuffer;
      const popFilt = this.ctx.createBiquadFilter();
      popFilt.type = 'bandpass';
      popFilt.frequency.setValueAtTime(1650, startTime);
      popFilt.frequency.exponentialRampToValueAtTime(480, startTime + 0.18);
      popFilt.Q.value = 0.9;
      const popG = this.ctx.createGain();
      popG.gain.setValueAtTime(0.001, startTime);
      popG.gain.linearRampToValueAtTime(0.34 * amp, startTime + 0.007);
      popG.gain.exponentialRampToValueAtTime(0.001, startTime + 0.22);
      popSrc.connect(popFilt);
      popFilt.connect(popG);
      popG.connect(bus);
      popSrc.start(startTime);
      popSrc.stop(startTime + 0.24);

      // 3. Sparkling crackle micro-pops trailing after the burst
      const crackleCount = 7;
      for (let i = 0; i < crackleCount; i++) {
        const ct = startTime + 0.08 + i * 0.042 + Math.random() * 0.03;
        const cSrc = this.ctx.createBufferSource();
        cSrc.buffer = this.noiseBuffer;
        const cFilt = this.ctx.createBiquadFilter();
        cFilt.type = 'highpass';
        cFilt.frequency.value = 3400 + Math.random() * 2600;
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.001, ct);
        cg.gain.linearRampToValueAtTime((0.11 + Math.random() * 0.08) * amp, ct + 0.004);
        cg.gain.exponentialRampToValueAtTime(0.001, ct + 0.036);
        cSrc.connect(cFilt);
        cFilt.connect(cg);
        cg.connect(bus);
        cSrc.start(ct);
        cSrc.stop(ct + 0.045);
      }
    }
  }

  private lastGoldSparkTime = 0;

  /** Crisp electric crackle + golden sparkle burst SFX for Gold Spraycan flipper explosions */
  public playGoldFlipperSpark(intensity = 1.0): void {
    if (!this.unlocked || this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastGoldSparkTime < 0.09) return;
    this.lastGoldSparkTime = now;

    const amp = Math.max(0.65, Math.min(1.4, intensity));

    // 1. Crisp electric crackle burst (bandpass-swept white noise)
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const nFilt = this.ctx.createBiquadFilter();
      nFilt.type = 'bandpass';
      nFilt.frequency.setValueAtTime(3800, now);
      nFilt.frequency.exponentialRampToValueAtTime(8200, now + 0.065);
      nFilt.Q.value = 1.7;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.28 * amp, now + 0.006);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      nSrc.connect(nFilt);
      nFilt.connect(ng);
      ng.connect(this.masterGain);
      nSrc.start(now);
      nSrc.stop(now + 0.095);
    }

    // 2. Rapid golden metallic sparkle shimmer arpeggio
    const sparkleFreqs = [1760, 2349.3, 3135.9, 3951.1];
    sparkleFreqs.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t0 = now + idx * 0.017;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * (0.97 + Math.random() * 0.06), t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.08, t0 + 0.08);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime((0.15 - idx * 0.02) * amp, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.125);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.135);
    });

    // 3. Punchy explosive snap body
    const popOsc = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    popOsc.type = 'triangle';
    popOsc.frequency.setValueAtTime(280, now);
    popOsc.frequency.exponentialRampToValueAtTime(92, now + 0.045);
    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.2 * amp, now + 0.004);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    popOsc.connect(popGain);
    popGain.connect(this.masterGain);
    popOsc.start(now);
    popOsc.stop(now + 0.058);
  }

  public playSfx(key: SfxKey, rateJitter = 0): void {
    if (!this.unlocked || this.muted) return;
    const sound = this.sfx[key];
    if (!sound) return;
    const id = sound.play();
    if (rateJitter > 0) {
      const rate = 1 + (Math.random() * 2 - 1) * rateJitter;
      sound.rate(rate, id);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
    this.syncStemVolumes();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public dispose(): void {
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.ambientCueTimerId !== null) {
      clearTimeout(this.ambientCueTimerId);
      this.ambientCueTimerId = null;
    }
    if (this.ambientBedSource) {
      try {
        this.ambientBedSource.stop();
      } catch {
        // Already stopped
      }
      this.ambientBedSource = null;
    }
  }
}
