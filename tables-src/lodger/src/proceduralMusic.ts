/**
 * Original procedural Web Audio music tracks for Lodger Pinball:
 *  1. StaticElectricalTrack  — Eerie, tense, pulsing synth-and-static track with crackly
 *     electrical buzzes, low bass pulses, and unsettling harmonic swells for static &
 *     electrical gameplay moments.
 *  2. BetweenGamesLoungeTrack — Dreamy, moody, slow-tempo Pacific Northwest lounge-noir
 *     theme with warm vibraphone/electric piano chords, soft brushed percussion, and a
 *     haunting sustained synth pad for Game Over and title/attract screens between games.
 *
 * Both tracks manage their own AudioNode graphs, lookahead schedulers, and fade-out
 * teardowns so transitions are seamless with zero overlapping instances or dangling oscillators.
 */

function createNoiseBuffer(ctx: AudioContext, durationSec: number, mode: 'white' | 'pink' | 'crackle'): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);

  if (mode === 'white') {
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  } else if (mode === 'pink') {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.95 * b2 + w * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.08) * 1.6));
    }
  } else {
    // Electrical crackle & static hiss
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      lp = lp * 0.72 + w * 0.28;
      const r = Math.random();
      if (r < 0.0022) {
        data[i] = (Math.random() * 2 - 1) * 0.95;
      } else if (r < 0.012) {
        data[i] = (Math.random() * 2 - 1) * 0.35;
      } else {
        data[i] = lp * 0.14;
      }
    }
  }
  return buf;
}

abstract class BaseProceduralTrack {
  protected ctx: AudioContext | null = null;
  protected masterGain: GainNode | null = null;
  protected running = false;
  protected targetVolume = 0.3;
  protected tempoScale = 1.0;

  protected persistentNodes: AudioNode[] = [];
  protected persistentSources: AudioScheduledSourceNode[] = [];
  protected activeVoices = new Set<AudioScheduledSourceNode>();

  protected schedulerId: number | null = null;
  protected fadeCleanupTimer: number | null = null;
  protected nextStepTime = 0;
  protected stepIndex = 0;

  public isRunning(): boolean {
    return this.running;
  }

  public setTempoScale(scale: number): void {
    this.tempoScale = Math.max(0.5, Math.min(2.0, scale));
  }

  public setVolume(volume: number, rampSec = 0.2): void {
    this.targetVolume = Math.max(0, Math.min(1, volume));
    if (!this.ctx || !this.masterGain || !this.running) return;
    try {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(Math.max(0.0001, this.targetVolume), now, Math.max(0.02, rampSec * 0.35));
    } catch {
      // Ignore AudioParam scheduling issues
    }
  }

  public start(ctx: AudioContext, volume: number, fadeInSec = 0.35): void {
    this.targetVolume = Math.max(0, Math.min(1, volume));

    // If we were mid-fade-out, cancel teardown and ramp back up smoothly
    if (this.fadeCleanupTimer !== null) {
      window.clearTimeout(this.fadeCleanupTimer);
      this.fadeCleanupTimer = null;
    }

    if (this.running && this.ctx === ctx && this.masterGain) {
      this.setVolume(this.targetVolume, fadeInSec);
      if (this.schedulerId === null) {
        this.nextStepTime = ctx.currentTime + 0.06;
        this.startScheduler();
      }
      return;
    }

    // Ensure any previous context/graph is torn down before starting fresh
    this.teardownImmediate();

    this.ctx = ctx;
    this.running = true;
    this.stepIndex = 0;

    try {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(Math.max(0.0001, this.targetVolume), now + Math.max(0.05, fadeInSec));
      master.connect(ctx.destination);
      this.masterGain = master;

      this.buildGraph(ctx, master, now);

      this.nextStepTime = now + 0.05;
      this.startScheduler();
    } catch {
      this.teardownImmediate();
    }
  }

  public stop(fadeOutSec = 0.35): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }

    if (!this.running && !this.masterGain) return;

    if (this.fadeCleanupTimer !== null) {
      window.clearTimeout(this.fadeCleanupTimer);
      this.fadeCleanupTimer = null;
    }

    const fade = Math.max(0.02, fadeOutSec);
    if (this.ctx && this.masterGain) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      } catch {
        // Ignore fade errors
      }
    }

    this.fadeCleanupTimer = window.setTimeout(() => {
      this.fadeCleanupTimer = null;
      this.teardownImmediate();
    }, Math.ceil((fade + 0.08) * 1000));
  }

  public teardownImmediate(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (this.fadeCleanupTimer !== null) {
      window.clearTimeout(this.fadeCleanupTimer);
      this.fadeCleanupTimer = null;
    }

    for (const src of this.persistentSources) {
      try {
        src.stop();
      } catch {
        // Already stopped
      }
      try {
        src.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
    this.persistentSources.length = 0;

    for (const voice of this.activeVoices) {
      try {
        voice.stop();
      } catch {
        // Already stopped
      }
      try {
        voice.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
    this.activeVoices.clear();

    for (const node of this.persistentNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
    this.persistentNodes.length = 0;

    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Ignore disconnect error
      }
      this.masterGain = null;
    }

    this.running = false;
  }

  protected trackPersistentNode<T extends AudioNode>(node: T): T {
    this.persistentNodes.push(node);
    return node;
  }

  protected trackPersistentSource<T extends AudioScheduledSourceNode>(src: T): T {
    this.persistentSources.push(src);
    return src;
  }

  protected trackVoice<T extends AudioScheduledSourceNode>(src: T, cleanupNodes?: AudioNode[]): T {
    this.activeVoices.add(src);
    src.onended = () => {
      this.activeVoices.delete(src);
      try {
        src.disconnect();
      } catch {
        // Ignore
      }
      if (cleanupNodes) {
        for (const n of cleanupNodes) {
          try {
            n.disconnect();
          } catch {
            // Ignore
          }
        }
      }
    };
    return src;
  }

  private startScheduler(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
    }
    const lookaheadSec = 0.22;
    this.schedulerId = window.setInterval(() => {
      if (!this.running || !this.ctx || !this.masterGain) return;
      if (this.ctx.state === 'suspended') return;
      const now = this.ctx.currentTime;
      // Prevent runaway catch-up if tab was backgrounded
      if (this.nextStepTime < now - 0.35) {
        this.nextStepTime = now + 0.04;
      }
      while (this.nextStepTime < now + lookaheadSec) {
        this.scheduleStep(this.ctx, this.stepIndex, this.nextStepTime);
        this.nextStepTime += this.getStepDurationSec();
        this.stepIndex = (this.stepIndex + 1) % this.getPatternLength();
      }
    }, 75);
  }

  protected abstract buildGraph(ctx: AudioContext, master: GainNode, now: number): void;
  protected abstract getStepDurationSec(): number;
  protected abstract getPatternLength(): number;
  protected abstract scheduleStep(ctx: AudioContext, step: number, time: number): void;
}

/**
 * Track 1: "High-Voltage Static" — Eerie, tense, pulsing synth-and-static track
 * with crackly electrical buzzes, low bass pulses, and unsettling harmonic swells.
 * Key: F# Phrygian / minor @ ~104 BPM (16th-note step grid, 32-step 2-bar loop).
 */
export class StaticElectricalTrack extends BaseProceduralTrack {
  private busSynth: GainNode | null = null;
  private busFx: GainNode | null = null;
  private sparkNoiseBuf: AudioBuffer | null = null;

  // F# Phrygian pulsing bassline (Hz), 0 = rest
  private readonly bassPattern: number[] = [
    46.25, 0, 46.25, 46.25, 49.0, 0, 46.25, 0,
    46.25, 0, 55.0, 0, 49.0, 46.25, 41.2, 0,
    46.25, 0, 46.25, 46.25, 51.91, 0, 49.0, 0,
    46.25, 0, 61.74, 0, 55.0, 49.0, 46.25, 0,
  ];

  // Unsettling harmonic swell voicings (minor 2nd / tritone / diminished clusters)
  private readonly swellChords: number[][] = [
    [185.0, 261.63, 392.0],   // F#3, C4 (tritone), G4 (b9)
    [196.0, 277.18, 369.99],  // G3, C#4 (tritone), F#4
    [164.81, 246.94, 349.23], // E3, B3, F4 (unsettling b9)
    [185.0, 220.0, 311.13],   // F#3, A3, D#4 (diminished tension)
  ];

  private swellIndex = 0;

  protected getStepDurationSec(): number {
    // 104 BPM 16th-note step
    return (60 / (104 * this.tempoScale)) / 4;
  }

  protected getPatternLength(): number {
    return 32;
  }

  protected buildGraph(ctx: AudioContext, master: GainNode, now: number): void {
    this.swellIndex = 0;
    this.sparkNoiseBuf = createNoiseBuffer(ctx, 1.5, 'white');

    // Main synth bus + eerie slapback delay
    const synthBus = this.trackPersistentNode(ctx.createGain());
    synthBus.gain.value = 0.85;
    synthBus.connect(master);
    this.busSynth = synthBus;

    const fxBus = this.trackPersistentNode(ctx.createGain());
    fxBus.gain.value = 0.72;
    this.busFx = fxBus;

    const delay = this.trackPersistentNode(ctx.createDelay(0.6));
    delay.delayTime.value = 0.215;
    const fb = this.trackPersistentNode(ctx.createGain());
    fb.gain.value = 0.34;
    const delayFilter = this.trackPersistentNode(ctx.createBiquadFilter());
    delayFilter.type = 'bandpass';
    delayFilter.frequency.value = 1050;
    delayFilter.Q.value = 0.9;

    fxBus.connect(master);
    fxBus.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(fb);
    fb.connect(delay);
    delayFilter.connect(master);

    // 1. Continuous crackly electrical static bed
    const crackleBuf = createNoiseBuffer(ctx, 3.0, 'crackle');
    const crackleSrc = this.trackPersistentSource(ctx.createBufferSource());
    crackleSrc.buffer = crackleBuf;
    crackleSrc.loop = true;

    const crackleBp = this.trackPersistentNode(ctx.createBiquadFilter());
    crackleBp.type = 'bandpass';
    crackleBp.frequency.value = 2300;
    crackleBp.Q.value = 1.1;

    const crackleLfo = this.trackPersistentSource(ctx.createOscillator());
    crackleLfo.type = 'sine';
    crackleLfo.frequency.value = 0.37;
    const crackleLfoGain = this.trackPersistentNode(ctx.createGain());
    crackleLfoGain.gain.value = 780;
    crackleLfo.connect(crackleLfoGain);
    crackleLfoGain.connect(crackleBp.frequency);

    const crackleGain = this.trackPersistentNode(ctx.createGain());
    crackleGain.gain.value = 0.24;

    crackleSrc.connect(crackleBp);
    crackleBp.connect(crackleGain);
    crackleGain.connect(master);
    crackleSrc.start(now);
    crackleLfo.start(now);

    // 2. Tense 60Hz / 120Hz electrical mains hum with slow pulsing tremolo
    const humBus = this.trackPersistentNode(ctx.createGain());
    humBus.gain.value = 0.14;
    const humLp = this.trackPersistentNode(ctx.createBiquadFilter());
    humLp.type = 'lowpass';
    humLp.frequency.value = 210;
    humLp.connect(humBus);
    humBus.connect(master);

    const hum60 = this.trackPersistentSource(ctx.createOscillator());
    hum60.type = 'sine';
    hum60.frequency.value = 60.0;
    const hum120 = this.trackPersistentSource(ctx.createOscillator());
    hum120.type = 'sawtooth';
    hum120.frequency.value = 120.4;
    const hum120Gain = this.trackPersistentNode(ctx.createGain());
    hum120Gain.gain.value = 0.28;

    const humTrem = this.trackPersistentSource(ctx.createOscillator());
    humTrem.type = 'sine';
    humTrem.frequency.value = 1.75;
    const humTremGain = this.trackPersistentNode(ctx.createGain());
    humTremGain.gain.value = 0.05;
    humTrem.connect(humTremGain);
    humTremGain.connect(humBus.gain);

    hum60.connect(humLp);
    hum120.connect(hum120Gain);
    hum120Gain.connect(humLp);
    hum60.start(now);
    hum120.start(now);
    humTrem.start(now);
  }

  protected scheduleStep(ctx: AudioContext, step: number, time: number): void {
    const stepDur = this.getStepDurationSec();

    // 1. Pulsing analog sub/saw bass
    const bassFreq = this.bassPattern[step];
    if (bassFreq > 0 && this.busSynth) {
      this.triggerBassPulse(ctx, bassFreq, time, stepDur * 1.45, step % 4 === 0 ? 0.52 : 0.36);
    }

    // 2. Crackly electrical buzz bursts on tense syncopated steps
    if (step === 2 || step === 7 || step === 11 || step === 18 || step === 23 || step === 29) {
      const intense = step === 11 || step === 29;
      this.triggerElectricalBuzz(ctx, time, intense ? 0.14 : 0.075, intense ? 0.24 : 0.14);
    }

    // 3. Unsettling harmonic swell every 16 steps (1 bar)
    if (step === 0 || step === 16) {
      const chord = this.swellChords[this.swellIndex % this.swellChords.length];
      this.swellIndex += 1;
      this.triggerHarmonicSwell(ctx, chord, time, stepDur * 14.5);
    }

    // 4. Subtle high-voltage ticking pulse on off-beat 8ths
    if (step % 4 === 2 && this.busFx) {
      this.triggerStaticTick(ctx, time, step % 8 === 6 ? 0.11 : 0.07);
    }
  }

  private triggerBassPulse(
    ctx: AudioContext,
    freq: number,
    time: number,
    dur: number,
    peakGain: number
  ): void {
    if (!this.busSynth) return;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 4.2;
    lp.frequency.setValueAtTime(420, time);
    lp.frequency.exponentialRampToValueAtTime(115, time + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.65;

    osc.connect(lp);
    sub.connect(subGain);
    subGain.connect(lp);
    lp.connect(env);
    env.connect(this.busSynth);

    this.trackVoice(osc, [lp, env, subGain]);
    this.trackVoice(sub);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.03);
    sub.stop(time + dur + 0.03);
  }

  private triggerElectricalBuzz(ctx: AudioContext, time: number, dur: number, peakGain: number): void {
    if (!this.busFx || !this.sparkNoiseBuf) return;

    // Bandpass noise burst
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = this.sparkNoiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800 + Math.random() * 2400, time);
    bp.Q.value = 3.2;

    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.0001, time);
    nEnv.gain.linearRampToValueAtTime(peakGain, time + 0.006);
    nEnv.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    nSrc.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(this.busFx);
    this.trackVoice(nSrc, [bp, nEnv]);

    // Crackle buzz FM oscillator
    const carrier = ctx.createOscillator();
    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(180 + Math.random() * 140, time);
    const mod = ctx.createOscillator();
    mod.type = 'square';
    mod.frequency.setValueAtTime(60, time);
    const modGain = ctx.createGain();
    modGain.gain.value = 95;
    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    const cEnv = ctx.createGain();
    cEnv.gain.setValueAtTime(0.0001, time);
    cEnv.gain.linearRampToValueAtTime(peakGain * 0.45, time + 0.008);
    cEnv.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 520;

    carrier.connect(hp);
    hp.connect(cEnv);
    cEnv.connect(this.busFx);
    this.trackVoice(carrier, [hp, cEnv, modGain]);
    this.trackVoice(mod);

    const offset = Math.random() * 0.8;
    nSrc.start(time, offset, dur + 0.02);
    carrier.start(time);
    mod.start(time);
    carrier.stop(time + dur + 0.02);
    mod.stop(time + dur + 0.02);
  }

  private triggerStaticTick(ctx: AudioContext, time: number, peakGain: number): void {
    if (!this.busFx || !this.sparkNoiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.sparkNoiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4600;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0008, time + 0.032);

    src.connect(hp);
    hp.connect(env);
    env.connect(this.busFx);
    this.trackVoice(src, [hp, env]);
    src.start(time, Math.random() * 0.9, 0.04);
  }

  private triggerHarmonicSwell(ctx: AudioContext, freqs: number[], time: number, dur: number): void {
    if (!this.busFx) return;

    const swellFilter = ctx.createBiquadFilter();
    swellFilter.type = 'lowpass';
    swellFilter.Q.value = 2.6;
    swellFilter.frequency.setValueAtTime(240, time);
    swellFilter.frequency.exponentialRampToValueAtTime(1180, time + dur * 0.58);
    swellFilter.frequency.exponentialRampToValueAtTime(260, time + dur);

    const swellEnv = ctx.createGain();
    swellEnv.gain.setValueAtTime(0.0001, time);
    swellEnv.gain.linearRampToValueAtTime(0.24, time + dur * 0.48);
    swellEnv.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    swellFilter.connect(swellEnv);
    swellEnv.connect(this.busFx);

    // Subtle warped-tape pitch LFO shared by this swell's oscillators
    const vib = ctx.createOscillator();
    vib.type = 'sine';
    vib.frequency.value = 3.9;
    const vibGain = ctx.createGain();
    vibGain.gain.value = 2.2;
    vib.connect(vibGain);
    this.trackVoice(vib, [vibGain, swellFilter, swellEnv]);
    vib.start(time);
    vib.stop(time + dur + 0.06);

    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], time);
      osc.detune.setValueAtTime((i - 1) * 7, time);
      vibGain.connect(osc.frequency);
      const voiceGain = ctx.createGain();
      voiceGain.gain.value = i === 0 ? 0.34 : 0.28;
      osc.connect(voiceGain);
      voiceGain.connect(swellFilter);
      this.trackVoice(osc, [voiceGain]);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    }
  }
}

/**
 * Track 2: "Midnight Pine Lounge" — Dreamy, moody, slow-tempo Pacific Northwest
 * ambient / lounge-noir theme for Game Over and title/attract screens between games.
 * Features warm vibraphone / electric piano chords, soft brushed percussion, and a
 * haunting sustained synth pad.
 * Key: D minor 9 / lounge-noir @ ~68 BPM (8th-note step grid, 32-step 4-bar loop).
 */
export class BetweenGamesLoungeTrack extends BaseProceduralTrack {
  private chordBus: GainNode | null = null;
  private percBus: GainNode | null = null;
  private padBus: GainNode | null = null;
  private brushNoiseBuf: AudioBuffer | null = null;

  // 4-bar lounge-noir chord progression (Hz): Dm9 -> Bbmaj7#11 -> Gm9 -> A7b9
  private readonly chords: Array<{ bass: number; pad: number[]; keys: number[]; melody: number[] }> = [
    {
      bass: 73.42, // D2
      pad: [146.83, 220.0, 261.63, 329.63], // D3, A3, C4, E4
      keys: [293.66, 349.23, 440.0, 523.25, 659.25], // D4, F4, A4, C5, E5
      melody: [659.25, 0, 0, 587.33, 523.25, 0, 440.0, 0],
    },
    {
      bass: 58.27, // Bb1
      pad: [116.54, 174.61, 220.0, 293.66], // Bb2, F3, A3, D4
      keys: [233.08, 293.66, 349.23, 440.0, 659.25], // Bb3, D4, F4, A4, E5
      melody: [0, 0, 523.25, 0, 440.0, 0, 349.23, 0],
    },
    {
      bass: 98.0, // G2
      pad: [196.0, 233.08, 293.66, 349.23], // G3, Bb3, D4, F4
      keys: [293.66, 349.23, 440.0, 466.16, 587.33], // D4, F4, A4, Bb4, D5
      melody: [587.33, 0, 523.25, 0, 466.16, 0, 440.0, 0],
    },
    {
      bass: 55.0, // A1
      pad: [110.0, 164.81, 220.0, 277.18], // A2, E3, A3, C#4
      keys: [220.0, 277.18, 329.63, 392.0, 466.16], // A3, C#4, E4, G4, Bb4
      melody: [0, 0, 466.16, 0, 440.0, 0, 329.63, 0],
    },
  ];

  protected getStepDurationSec(): number {
    // 68 BPM 8th-note step (~0.441s)
    return (60 / (68 * this.tempoScale)) / 2;
  }

  protected getPatternLength(): number {
    return 32; // 4 bars of 8 eighth-notes
  }

  protected buildGraph(ctx: AudioContext, master: GainNode, now: number): void {
    this.brushNoiseBuf = createNoiseBuffer(ctx, 2.0, 'pink');

    // Warm lounge reverb-like twin-tap tape delay for vibraphone & pad
    const chordBus = this.trackPersistentNode(ctx.createGain());
    chordBus.gain.value = 0.78;
    this.chordBus = chordBus;

    const padBus = this.trackPersistentNode(ctx.createGain());
    padBus.gain.value = 0.62;
    this.padBus = padBus;

    const percBus = this.trackPersistentNode(ctx.createGain());
    percBus.gain.value = 0.45;
    percBus.connect(master);
    this.percBus = percBus;

    const delayL = this.trackPersistentNode(ctx.createDelay(1.0));
    delayL.delayTime.value = 0.34;
    const delayR = this.trackPersistentNode(ctx.createDelay(1.0));
    delayR.delayTime.value = 0.51;
    const fb = this.trackPersistentNode(ctx.createGain());
    fb.gain.value = 0.32;
    const wetLp = this.trackPersistentNode(ctx.createBiquadFilter());
    wetLp.type = 'lowpass';
    wetLp.frequency.value = 1650;
    const wetGain = this.trackPersistentNode(ctx.createGain());
    wetGain.gain.value = 0.42;

    chordBus.connect(master);
    padBus.connect(master);
    chordBus.connect(delayL);
    padBus.connect(delayL);
    delayL.connect(wetLp);
    delayL.connect(delayR);
    delayR.connect(wetLp);
    delayR.connect(fb);
    fb.connect(delayL);
    wetLp.connect(wetGain);
    wetGain.connect(master);

    // Subtle haunting low D2 ambient bed sustaining continuously underneath
    const bedOsc = this.trackPersistentSource(ctx.createOscillator());
    bedOsc.type = 'sine';
    bedOsc.frequency.value = 73.42; // D2
    const bedOsc5 = this.trackPersistentSource(ctx.createOscillator());
    bedOsc5.type = 'triangle';
    bedOsc5.frequency.value = 110.0; // A2
    const bedFilter = this.trackPersistentNode(ctx.createBiquadFilter());
    bedFilter.type = 'lowpass';
    bedFilter.frequency.value = 240;
    const bedGain = this.trackPersistentNode(ctx.createGain());
    bedGain.gain.value = 0.14;

    const breathLfo = this.trackPersistentSource(ctx.createOscillator());
    breathLfo.type = 'sine';
    breathLfo.frequency.value = 0.14;
    const breathGain = this.trackPersistentNode(ctx.createGain());
    breathGain.gain.value = 0.04;
    breathLfo.connect(breathGain);
    breathGain.connect(bedGain.gain);

    bedOsc.connect(bedFilter);
    bedOsc5.connect(bedFilter);
    bedFilter.connect(bedGain);
    bedGain.connect(master);
    bedOsc.start(now);
    bedOsc5.start(now);
    breathLfo.start(now);
  }

  protected scheduleStep(ctx: AudioContext, step: number, time: number): void {
    const stepDur = this.getStepDurationSec();
    const bar = Math.floor(step / 8);
    const beatInBar = step % 8; // 0..7 eighth-notes
    const chord = this.chords[bar];

    // Slight lounge jazz swing on odd eighth-notes
    const swungTime = beatInBar % 2 === 1 ? time + stepDur * 0.16 : time;

    // 1. Sustained haunting synth pad at the top of each bar
    if (beatInBar === 0) {
      this.triggerSustainedPad(ctx, chord.pad, time, stepDur * 8.4);
      // Warm upright-bass-style root note on beat 1
      this.triggerLoungeBass(ctx, chord.bass, time, stepDur * 3.8, 0.38);
      // Lush electric piano / vibraphone rolled chord on beat 1
      for (let i = 0; i < chord.keys.length; i++) {
        this.triggerElectricPianoNote(
          ctx,
          chord.keys[i],
          time + i * 0.038,
          stepDur * 4.8,
          i === 0 ? 0.14 : 0.115
        );
      }
    }

    // 2. Gentle chord comp / vibraphone shimmer on beat 3.5 (step 5)
    if (beatInBar === 5) {
      this.triggerLoungeBass(ctx, chord.bass * 1.5, swungTime, stepDur * 2.2, 0.22);
      for (let i = 1; i < Math.min(4, chord.keys.length); i++) {
        this.triggerElectricPianoNote(ctx, chord.keys[i], swungTime + i * 0.03, stepDur * 2.8, 0.085);
      }
    }

    // 3. Lonely dreamy vibraphone melody notes
    const melFreq = chord.melody[beatInBar];
    if (melFreq > 0) {
      this.triggerElectricPianoNote(ctx, melFreq, swungTime, stepDur * 3.6, 0.15, true);
    }

    // 4. Soft brushed percussion: ride brush shuffle + soft snare brush on beats 2 & 4
    if (beatInBar === 0 || beatInBar === 3 || beatInBar === 4 || beatInBar === 6 || beatInBar === 7) {
      const accent = beatInBar === 0 || beatInBar === 4 ? 0.11 : 0.075;
      this.triggerBrushHat(ctx, swungTime, accent);
    }
    if (beatInBar === 2 || beatInBar === 6) {
      this.triggerBrushSnare(ctx, time, 0.15);
    }
    if (beatInBar === 0 || beatInBar === 5) {
      this.triggerSoftKick(ctx, swungTime, beatInBar === 0 ? 0.24 : 0.15);
    }
  }

  private triggerSustainedPad(ctx: AudioContext, freqs: number[], time: number, dur: number): void {
    if (!this.padBus) return;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(340, time);
    lp.frequency.linearRampToValueAtTime(640, time + dur * 0.45);
    lp.frequency.linearRampToValueAtTime(380, time + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.22, time + dur * 0.28);
    env.gain.setValueAtTime(0.22, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    lp.connect(env);
    env.connect(this.padBus);

    // Slow dreamy tape warble
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 2.8;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 1.1;
    lfo.connect(lfoGain);
    this.trackVoice(lfo, [lfoGain, lp, env]);
    lfo.start(time);
    lfo.stop(time + dur + 0.08);

    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freqs[i], time);
      osc.detune.setValueAtTime((i - 1.5) * 4.5, time);
      lfoGain.connect(osc.frequency);

      const g = ctx.createGain();
      g.gain.value = 0.25;
      osc.connect(g);
      g.connect(lp);
      this.trackVoice(osc, [g]);
      osc.start(time);
      osc.stop(time + dur + 0.06);
    }
  }

  private triggerElectricPianoNote(
    ctx: AudioContext,
    freq: number,
    time: number,
    dur: number,
    peakGain: number,
    vibraphoneBell = false
  ): void {
    if (!this.chordBus) return;

    // Fundamental warm tone
    const fund = ctx.createOscillator();
    fund.type = 'sine';
    fund.frequency.setValueAtTime(freq, time);

    // Soft bell/tine overtone (3x for vibraphone shimmer, 2x for electric piano warmth)
    const tine = ctx.createOscillator();
    tine.type = 'sine';
    tine.frequency.setValueAtTime(freq * (vibraphoneBell ? 3.0 : 2.0), time);

    const tineGain = ctx.createGain();
    tineGain.gain.setValueAtTime(0.0001, time);
    tineGain.gain.linearRampToValueAtTime(peakGain * (vibraphoneBell ? 0.28 : 0.22), time + 0.008);
    tineGain.gain.exponentialRampToValueAtTime(0.0005, time + dur * 0.35);

    // Main envelope with classic lounge tremolo
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    const trem = ctx.createOscillator();
    trem.type = 'sine';
    trem.frequency.value = 4.6;
    const tremDepth = ctx.createGain();
    tremDepth.gain.value = peakGain * 0.16;
    trem.connect(tremDepth);
    tremDepth.connect(env.gain);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = vibraphoneBell ? 2600 : 1850;

    fund.connect(env);
    tine.connect(tineGain);
    tineGain.connect(lp);
    env.connect(lp);
    lp.connect(this.chordBus);

    this.trackVoice(fund, [env, lp, tineGain, tremDepth]);
    this.trackVoice(tine);
    this.trackVoice(trem);

    fund.start(time);
    tine.start(time);
    trem.start(time);
    fund.stop(time + dur + 0.05);
    tine.stop(time + dur * 0.4 + 0.05);
    trem.stop(time + dur + 0.05);
  }

  private triggerLoungeBass(ctx: AudioContext, freq: number, time: number, dur: number, peakGain: number): void {
    if (!this.chordBus) return;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(280, time);
    lp.frequency.exponentialRampToValueAtTime(120, time + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc.connect(lp);
    lp.connect(env);
    env.connect(this.chordBus);

    this.trackVoice(osc, [lp, env]);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  private triggerBrushHat(ctx: AudioContext, time: number, peakGain: number): void {
    if (!this.percBus || !this.brushNoiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.brushNoiseBuf;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0008, time + 0.11);

    src.connect(hp);
    hp.connect(env);
    env.connect(this.percBus);
    this.trackVoice(src, [hp, env]);
    src.start(time, Math.random() * 1.2, 0.13);
  }

  private triggerBrushSnare(ctx: AudioContext, time: number, peakGain: number): void {
    if (!this.percBus || !this.brushNoiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.brushNoiseBuf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2800;
    bp.Q.value = 0.85;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.045);
    env.gain.exponentialRampToValueAtTime(0.0008, time + 0.28);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.percBus);
    this.trackVoice(src, [bp, env]);
    src.start(time, Math.random() * 1.1, 0.3);
  }

  private triggerSoftKick(ctx: AudioContext, time: number, peakGain: number): void {
    if (!this.percBus) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.11);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0008, time + 0.18);

    osc.connect(env);
    env.connect(this.percBus);
    this.trackVoice(osc, [env]);
    osc.start(time);
    osc.stop(time + 0.2);
  }
}
