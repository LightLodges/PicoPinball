import { LightingMode, ParkStatus } from './types';

// Cinematic 16-bar dynamic theme-park soundtrack synthesizer.
// Combines an epic movie-soundtrack melody (Section A fanfare + Section B soaring bridge),
// a driving layered beat (sub+click kick, snare+clap, hi-hats, 16th shaker, phrase timpani/toms),
// lush detuned string/synth pads, brass ensemble + glockenspiel lead, and procedural hall reverb + stereo delay.
// Smoothly adapts tempo, harmony, and instrumentation across Daytime, Golden Sunset, Storm,
// Open Late, Coaster Ramps, Fright Night, Graduate Day, and VIP Coaster Rush!
export class DynamicRideMusic {
  private ctx: AudioContext | null = null;
  private outGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private running = false;
  private timerId: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;

  private mode: LightingMode = 'afternoon';
  private parkStatus: ParkStatus = 'normal';
  private onRamp = false;
  private isBoarding = false;
  private comboCount = 0;
  private rampEnergy = 0; // smoothed 0..1 energy boost
  private muted = false;
  private ducked = false;
  private lastGainTarget = -1;

  // 16-bar Heroic Major Theme Park Progression (256 16th-note steps)
  // Section A (Bars 0-7): Classic uplifting cinematic park fanfare (C -> G/B -> Am7 -> Fmaj7 -> Dm7 -> G7 -> Em7 -> G7sus4)
  // Section B (Bars 8-15): Soaring movie-soundtrack bridge & triumphant climax (Fmaj7 -> G6 -> Em7 -> Am7 -> Dm9 -> Em7 -> Fmaj7 -> G7)
  private readonly majorRoots = [
    48, 43, 45, 41, 38, 43, 40, 43, // Section A
    41, 43, 40, 45, 38, 40, 41, 43, // Section B
  ];
  private readonly majorChords: number[][] = [
    // Section A
    [60, 64, 67, 71, 74], // Cmaj9
    [59, 62, 67, 71],     // G/B
    [57, 60, 64, 67, 71], // Am9
    [53, 57, 60, 64, 67], // Fmaj9
    [50, 53, 57, 60, 64], // Dm9
    [55, 59, 62, 65, 69], // G9
    [52, 55, 59, 62, 67], // Em7
    [55, 60, 62, 67],     // G7sus4 -> lift!
    // Section B (Soaring Bridge)
    [53, 57, 60, 64, 69], // Fmaj7(13)
    [55, 59, 62, 64, 67], // G6
    [52, 55, 59, 64, 67], // Em7
    [57, 60, 64, 67, 72], // Am7
    [50, 53, 57, 60, 64], // Dm9
    [52, 55, 59, 62, 64], // Em7
    [53, 57, 60, 64, 67], // Fmaj9
    [55, 59, 62, 65, 67], // G7 turnaround
  ];

  // Golden Sunset warm Lydian/Maj9 voicings (dreamy sunlit glow over the park)
  private readonly sunsetChords: number[][] = [
    [60, 64, 67, 71, 74], // Cmaj9
    [59, 62, 66, 71],     // Bm7 / Gmaj7 glow
    [57, 60, 64, 69, 71], // Am9
    [53, 57, 60, 64, 71], // Fmaj7#11 (cinematic wonder!)
    [50, 53, 57, 60, 64], // Dm9
    [55, 59, 62, 64, 69], // G13
    [52, 55, 59, 64, 67], // Em7
    [55, 60, 62, 64, 69], // G13sus4
    [53, 57, 60, 64, 71], // Fmaj7#11
    [55, 59, 62, 64, 69], // G13
    [52, 55, 59, 62, 67], // Em7
    [57, 60, 64, 67, 71], // Am9
    [50, 53, 57, 60, 64], // Dm9
    [52, 55, 59, 64, 67], // Em7
    [53, 57, 60, 64, 69], // Fmaj9
    [55, 59, 62, 67, 71], // Gmaj/7 lift
  ];

  // 16-bar Fright Night Dramatic Twilight Adventure Progression (C minor / theatrical gothic coaster)
  private readonly minorRoots = [
    48, 46, 44, 43, 41, 44, 43, 43, // Section A
    44, 46, 48, 43, 41, 44, 42, 43, // Section B
  ];
  private readonly minorChords: number[][] = [
    // Section A
    [60, 63, 67, 70, 74], // Cm9
    [58, 62, 65, 67, 70], // Bb6
    [56, 60, 63, 67, 70], // Abmaj9
    [55, 59, 62, 65, 68], // G7b9
    [53, 56, 60, 63, 67], // Fm9
    [56, 60, 63, 67],     // Abmaj7
    [55, 59, 62, 65],     // G7
    [55, 59, 62, 67],     // G
    // Section B
    [56, 60, 63, 67, 72], // Abmaj7
    [58, 62, 65, 70],     // Bb
    [60, 63, 67, 72],     // Cm
    [55, 58, 62, 67],     // Gm
    [53, 56, 60, 63, 67], // Fm9
    [56, 60, 63, 67],     // Abmaj7
    [54, 57, 60, 63],     // F#dim7 (cinematic tension!)
    [55, 59, 62, 65, 68], // G7b9 resolution
  ];

  // 16-bar Epic Movie-Soundtrack Major Lead Melody (128 eighth-note slots; 0 = rest)
  private readonly majorMelody: number[] = [
    // === Section A: Iconic Heroic Park Fanfare ===
    // Bar 0 (Cmaj9)
    72, 0, 76, 79, 84, 0, 79, 76,
    // Bar 1 (G/B)
    74, 0, 79, 83, 79, 0, 74, 0,
    // Bar 2 (Am9)
    72, 0, 76, 79, 81, 0, 79, 76,
    // Bar 3 (Fmaj9)
    77, 0, 76, 74, 72, 0, 74, 76,
    // Bar 4 (Dm9)
    74, 0, 77, 81, 86, 0, 81, 77,
    // Bar 5 (G9)
    79, 0, 83, 86, 84, 0, 79, 0,
    // Bar 6 (Em7)
    83, 0, 84, 86, 88, 0, 86, 83,
    // Bar 7 (G7sus4 lift)
    84, 0, 83, 79, 86, 0, 79, 0,

    // === Section B: Soaring Cinematic Bridge ===
    // Bar 8 (Fmaj7)
    81, 0, 84, 88, 86, 0, 84, 81,
    // Bar 9 (G6)
    83, 0, 86, 91, 88, 0, 86, 0,
    // Bar 10 (Em7)
    83, 0, 86, 88, 84, 0, 83, 79,
    // Bar 11 (Am7)
    81, 0, 84, 88, 84, 0, 81, 0,
    // Bar 12 (Dm9)
    77, 0, 81, 84, 86, 0, 84, 81,
    // Bar 13 (Em7)
    79, 0, 83, 86, 88, 0, 86, 83,
    // Bar 14 (Fmaj9)
    84, 0, 88, 91, 88, 0, 84, 81,
    // Bar 15 (G7 grand turnaround)
    86, 0, 83, 86, 91, 0, 86, 0,
  ];

  // 16-bar Fright Night Dramatic Minor Lead Melody (128 eighth-note slots)
  private readonly minorMelody: number[] = [
    // === Section A ===
    // Bar 0 (Cm9)
    72, 0, 75, 79, 84, 0, 79, 75,
    // Bar 1 (Bb6)
    74, 0, 77, 82, 79, 0, 74, 0,
    // Bar 2 (Abmaj9)
    72, 0, 75, 79, 80, 0, 79, 75,
    // Bar 3 (G7b9)
    79, 0, 78, 79, 83, 0, 79, 0,
    // Bar 4 (Fm9)
    77, 0, 80, 84, 87, 0, 84, 80,
    // Bar 5 (Abmaj7)
    79, 0, 80, 84, 82, 0, 79, 0,
    // Bar 6 (G7)
    80, 0, 79, 75, 74, 0, 75, 79,
    // Bar 7 (G)
    83, 0, 79, 74, 79, 0, 0, 0,

    // === Section B: Theatrical Phantom Chase ===
    // Bar 8 (Abmaj7)
    80, 0, 84, 87, 86, 0, 84, 80,
    // Bar 9 (Bb)
    82, 0, 86, 89, 86, 0, 82, 0,
    // Bar 10 (Cm)
    84, 0, 87, 91, 87, 0, 84, 79,
    // Bar 11 (Gm)
    82, 0, 79, 77, 79, 0, 0, 0,
    // Bar 12 (Fm9)
    80, 0, 84, 87, 89, 0, 87, 84,
    // Bar 13 (Abmaj7)
    84, 0, 87, 84, 80, 0, 79, 0,
    // Bar 14 (F#dim7)
    81, 0, 84, 87, 84, 0, 81, 78,
    // Bar 15 (G7b9 climax)
    83, 0, 86, 89, 86, 0, 83, 0,
  ];

  // Subtle counter-melody horn/bell motif played on Section B or high-energy modes (per bar, 4 quarter notes)
  private readonly majorCounter: number[] = [
    67, 0, 72, 0,  71, 0, 67, 0,  69, 0, 72, 0,  65, 0, 69, 0,
    69, 0, 74, 0,  71, 0, 74, 0,  76, 0, 79, 0,  74, 0, 79, 0,
    72, 0, 76, 0,  74, 0, 79, 0,  76, 0, 79, 0,  72, 0, 76, 0,
    74, 0, 77, 0,  76, 0, 79, 0,  77, 0, 81, 0,  79, 0, 83, 0,
  ];

  public init(ctx: AudioContext, destination: AudioNode, muted: boolean): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.muted = muted;

    this.outGain = ctx.createGain();
    this.outGain.gain.value = muted ? 0 : 0.48;

    // Warm studio master EQ: gentle bass warmth + sparkling air
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 110;
    lowShelf.gain.value = 2.5;

    const highShelf = ctx.createBiquadFilter();
    highShelf.type = 'highshelf';
    highShelf.frequency.value = 6200;
    highShelf.gain.value = 2.0;

    this.outGain.connect(lowShelf);
    lowShelf.connect(highShelf);
    highShelf.connect(destination);

    // Dry bus
    this.dryBus = ctx.createGain();
    this.dryBus.gain.value = 1.0;
    this.dryBus.connect(this.outGain);

    // Procedural Hall Reverb Bus (lush cinematic space for pads, brass, bells & claps)
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.28;
    const convolver = ctx.createConvolver();
    convolver.buffer = this.createHallImpulseResponse(ctx, 1.35, 2.8);
    const revFilter = ctx.createBiquadFilter();
    revFilter.type = 'lowpass';
    revFilter.frequency.value = 4200;
    this.reverbSend.connect(convolver);
    convolver.connect(revFilter);
    revFilter.connect(this.outGain);

    // Stereo Shimmer Delay Bus (dotted-8th echo for lead bells & coaster arps)
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.22;
    const delayL = ctx.createDelay(1.0);
    const delayR = ctx.createDelay(1.0);
    delayL.delayTime.value = 0.34;
    delayR.delayTime.value = 0.46;
    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.26;
    fbR.gain.value = 0.24;
    const dFilter = ctx.createBiquadFilter();
    dFilter.type = 'lowpass';
    dFilter.frequency.value = 3400;

    this.delaySend.connect(dFilter);
    dFilter.connect(delayL);
    dFilter.connect(delayR);
    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);

    const panL = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const panR = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panL && panR) {
      panL.pan.value = -0.55;
      panR.pan.value = 0.55;
      delayL.connect(panL);
      delayR.connect(panR);
      panL.connect(this.outGain);
      panR.connect(this.outGain);
    } else {
      delayL.connect(this.outGain);
      delayR.connect(this.outGain);
    }

    // Pre-generate white noise buffer for snares, claps, hi-hats, shakers & cymbals
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = buf;
  }

  private createHallImpulseResponse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const t = i / length;
        // Smooth early-reflection swell + exponential tail
        const env = Math.pow(1 - t, decay) * (i < rate * 0.015 ? i / (rate * 0.015) : 1);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return impulse;
  }

  public start(): void {
    if (this.running || !this.ctx) return;
    this.running = true;
    this.stepIndex = 0;
    this.nextStepTime = this.ctx.currentTime + 0.06;
    this.timerId = window.setInterval(() => this.scheduler(), 25);
  }

  public stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncGain();
  }

  public setDucking(ducked: boolean): void {
    this.ducked = ducked;
    this.syncGain();
  }

  public setState(
    mode: LightingMode,
    onRamp: boolean,
    comboCount: number,
    parkStatus: ParkStatus,
    isBoarding: boolean
  ): void {
    const changed =
      this.mode !== mode ||
      this.onRamp !== onRamp ||
      this.comboCount !== comboCount ||
      this.parkStatus !== parkStatus ||
      this.isBoarding !== isBoarding;
    if (onRamp || mode !== 'afternoon') {
      this.rampEnergy = 1.0;
    }
    if (!changed) return;
    this.mode = mode;
    this.onRamp = onRamp;
    this.comboCount = comboCount;
    this.parkStatus = parkStatus;
    this.isBoarding = isBoarding;
    this.syncGain();
  }

  private syncGain(): void {
    if (!this.outGain || !this.ctx) return;
    const isHighMode = this.mode !== 'afternoon' || this.parkStatus === 'open_late';
    const base = this.muted ? 0 : isHighMode ? 0.56 : this.onRamp ? 0.52 : 0.46;
    const target = this.ducked ? base * 0.45 : base;
    if (Math.abs(target - this.lastGainTarget) < 0.0005) return;
    this.lastGainTarget = target;
    this.outGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  private getBpm(): number {
    if (this.mode === 'tycoon_rush') return 142;
    if (this.mode === 'graduate_day') return 138;
    if (this.mode === 'fright_night') return 134;
    if (this.parkStatus === 'open_late') return 136;
    if (this.parkStatus === 'storm') return 133;
    if (this.onRamp || this.rampEnergy > 0.35) return 132;
    if (this.parkStatus === 'sunset') return 124;
    return 128;
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private scheduler(): void {
    if (!this.ctx || !this.running) return;
    if (this.ctx.state !== 'running') return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const now = this.ctx.currentTime;
    const lookAhead = 0.12;
    // Prevent catch-up storm after tab switches, GC pauses, or AudioContext clock jumps
    if (this.nextStepTime < now - 0.18) {
      this.nextStepTime = now + 0.04;
    }

    let stepsScheduled = 0;
    while (this.nextStepTime < now + lookAhead && stepsScheduled < 4) {
      this.scheduleStep(this.stepIndex, this.nextStepTime);
      const secondsPerBeat = 60 / this.getBpm();
      this.nextStepTime += secondsPerBeat * 0.25; // 16th-note grid
      this.stepIndex = (this.stepIndex + 1) % 256; // Full 16-bar A+B soundtrack
      if (!this.onRamp && this.mode === 'afternoon') {
        this.rampEnergy = Math.max(0, this.rampEnergy - 0.028);
      }
      stepsScheduled++;
    }
  }

  private scheduleStep(step: number, time: number): void {
    if (this.muted || !this.ctx || !this.dryBus) return;

    const bar = Math.floor(step / 16); // 0..15
    const stepInBar = step % 16; // 0..15
    const isSectionB = bar >= 8;
    const isFright = this.mode === 'fright_night';
    const isMultiball = this.mode !== 'afternoon';
    const isTycoon = this.mode === 'tycoon_rush';
    const isSunset = this.parkStatus === 'sunset' && !isMultiball;
    const isOpenLate = this.parkStatus === 'open_late';
    const isStorm = this.parkStatus === 'storm';
    const highEnergy =
      isMultiball || isOpenLate || isStorm || this.rampEnergy > 0.25 || this.comboCount >= 2;

    const transpose = isTycoon ? 2 : 0; // VIP Coaster Rush lifts up to triumphant D Major!
    const roots = isFright ? this.minorRoots : this.majorRoots;
    const chords = isFright ? this.minorChords : isSunset ? this.sunsetChords : this.majorChords;
    const melody = isFright ? this.minorMelody : this.majorMelody;
    const rootMidi = roots[bar] + transpose;
    const chord = chords[bar].map((n) => n + transpose);

    const stepDur = (60 / this.getBpm()) * 0.25;

    // 1. STRONG DRIVING BEAT: Layered Sub + Punch Kick Drum
    const isKick =
      stepInBar === 0 ||
      stepInBar === 4 ||
      stepInBar === 8 ||
      stepInBar === 12 ||
      (bar % 2 === 1 && stepInBar === 14) ||
      (highEnergy && stepInBar === 10 && bar % 2 === 0);
    if (isKick) {
      const kickAccent = stepInBar === 0 ? 1.0 : stepInBar === 14 ? 0.76 : 0.9;
      this.playKick(time, kickAccent * (this.isBoarding ? 0.72 : 1.0));
    }

    // 2. LAYERED SNARE + STADIUM CLAP on beats 2 & 4 + crisp fills on bars 7 & 15
    if (stepInBar === 4 || stepInBar === 12) {
      this.playSnare(time, isMultiball ? 0.94 : isSunset ? 0.72 : 0.84, highEnergy || isSectionB);
    } else if ((bar === 7 || bar === 15) && (stepInBar === 14 || stepInBar === 15)) {
      this.playSnare(time, 0.62, false);
    } else if (highEnergy && bar % 4 === 3 && stepInBar === 15) {
      this.playSnare(time, 0.45, false);
    }

    // 3. DRIVING HI-HATS & 16TH-NOTE SHAKER / TAMBOURINE GROOVE
    if (highEnergy || isSectionB) {
      const isOpen = stepInBar === 2 || stepInBar === 6 || stepInBar === 10 || stepInBar === 14;
      this.playHiHat(time, isOpen ? 0.30 : 0.14, isOpen ? 0.095 : 0.032);
      // Shimmering tambourine/shaker accent on offbeats in Section B or Multiball
      if (stepInBar % 2 === 1 && (isMultiball || isOpenLate || isSectionB)) {
        this.playShaker(time, isMultiball ? 0.15 : 0.10);
      }
    } else if (stepInBar % 2 === 0) {
      const isOffbeat = stepInBar % 4 === 2;
      this.playHiHat(time, isOffbeat ? 0.25 : 0.13, isOffbeat ? 0.07 : 0.03);
    }

    // 4. CINEMATIC CRASH CYMBALS & TIMPANI / TOM PHRASE FILLS
    if ((bar === 0 || bar === 8) && stepInBar === 0) {
      this.playCrash(time, isMultiball ? 0.30 : 0.18);
    } else if ((bar === 4 || bar === 12) && stepInBar === 0 && (isMultiball || isOpenLate)) {
      this.playCrash(time, 0.22);
    }

    // Cinematic Timpani / Orchestral Tom roll into Section B (bar 7) and into Bar 0 (bar 15)
    if ((bar === 7 || bar === 15) && (stepInBar === 12 || stepInBar === 13 || stepInBar === 14 || stepInBar === 15)) {
      const tomMidi = rootMidi + (stepInBar === 12 ? 7 : stepInBar === 13 ? 5 : stepInBar === 14 ? 2 : 0);
      this.playTimpani(time, this.midiToFreq(tomMidi), 0.24, isMultiball ? 0.42 : 0.30);
    } else if (isStorm && bar % 2 === 0 && (stepInBar === 0 || stepInBar === 6)) {
      this.playTimpani(time, this.midiToFreq(rootMidi), 0.38, 0.28);
    }

    // 5. PUNCHY LAYERED OCTAVE BASSLINE (sub sine + resonant pluck, pumping groove)
    const bassPattern: Array<{ step: number; oct: number; dur: number; accent: number }> = [
      { step: 0, oct: 0, dur: stepDur * 1.8, accent: 1.0 },
      { step: 2, oct: 12, dur: stepDur * 1.1, accent: 0.78 },
      { step: 4, oct: 0, dur: stepDur * 1.6, accent: 0.92 },
      { step: 6, oct: 12, dur: stepDur * 1.2, accent: 0.82 },
      { step: 8, oct: 0, dur: stepDur * 1.8, accent: 1.0 },
      { step: 10, oct: 7, dur: stepDur * 1.1, accent: 0.80 }, // driving fifth bounce
      { step: 12, oct: 0, dur: stepDur * 1.6, accent: 0.92 },
      { step: 14, oct: 12, dur: stepDur * 1.2, accent: 0.84 },
    ];
    for (const bp of bassPattern) {
      if (bp.step === stepInBar) {
        this.playBass(
          time,
          this.midiToFreq(rootMidi + bp.oct),
          bp.dur,
          (isMultiball ? 0.36 : 0.30) * bp.accent
        );
        break;
      }
    }

    // 6. LUSH CINEMATIC STRING / SYNTH PAD (detuned stereo swell routed to Hall Reverb!)
    if (stepInBar === 0) {
      this.playLushPad(
        time,
        chord,
        stepDur * 15.2,
        isSunset ? 0.13 : isMultiball ? 0.14 : 0.105,
        isSunset
      );
    }
    // Syncopated Googie Brass Stabs on beat 2-& and 4-& during high energy or Section B
    if ((highEnergy || isSectionB) && (stepInBar === 6 || stepInBar === 14)) {
      this.playBrassStab(time, chord, stepDur * 1.35, isTycoon ? 0.16 : isMultiball ? 0.13 : 0.095);
    }

    // 7. EPIC MOVIE-SOUNDTRACK LEAD (Detuned Brass Ensemble + Crystalline Glockenspiel + Delay)
    if (stepInBar % 2 === 0) {
      const eighthIdx = bar * 8 + stepInBar / 2;
      const note = melody[eighthIdx];
      if (note > 0) {
        // Look ahead to see if next 8th-note is a rest so sustained notes ring cinematically!
        const nextNote = melody[(eighthIdx + 1) % melody.length];
        const noteDur = nextNote === 0 ? stepDur * 3.4 : stepDur * 1.9;
        this.playLead(
          time,
          this.midiToFreq(note + transpose),
          noteDur,
          isMultiball ? 0.24 : isSunset ? 0.17 : 0.20,
          isFright,
          isSunset
        );
      }
    }

    // 8. WARM FRENCH HORN COUNTER-MELODY on quarter-note beats in Section B or Multiball
    if (!isFright && (isSectionB || isMultiball) && stepInBar % 4 === 0) {
      const qIdx = bar * 4 + stepInBar / 4;
      const counterMidi = this.majorCounter[qIdx];
      if (counterMidi > 0) {
        this.playHornCounter(
          time,
          this.midiToFreq(counterMidi + transpose),
          stepDur * 3.5,
          isMultiball ? 0.11 : 0.08
        );
      }
    }

    // 9. SPARKLING MAGICAL PARK HARP / CELESTA 16TH-NOTE ARPEGGIO
    if (this.rampEnergy > 0.18 || isMultiball || isOpenLate || isSunset || isSectionB) {
      const arpPattern = [0, 1, 2, 3, 4 % chord.length, 3, 2, 1];
      const idx = arpPattern[stepInBar % arpPattern.length] % chord.length;
      const arpNote = chord[idx] + 12;
      const baseArp =
        isMultiball
          ? 0.115
          : isOpenLate
          ? 0.095
          : isSunset
          ? 0.075
          : isSectionB
          ? 0.068
          : 0.085 * this.rampEnergy;
      const arpVol = baseArp * (stepInBar % 2 === 0 ? 1.0 : 0.7);
      if (arpVol > 0.015) {
        this.playArpSparkle(time, this.midiToFreq(arpNote), stepDur * 1.15, arpVol);
      }
    }
  }

  private playKick(time: number, vol: number): void {
    if (!this.ctx || !this.dryBus) return;
    // Deep sub-punch body
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.075);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.21);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol * 0.82, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(gain);
    gain.connect(this.dryBus);
    osc.start(time);
    osc.stop(time + 0.24);

    // Crisp beater click transient so kick cuts through lush pads & brass
    const click = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1250, time);
    click.frequency.exponentialRampToValueAtTime(220, time + 0.018);
    cGain.gain.setValueAtTime(vol * 0.28, time);
    cGain.gain.exponentialRampToValueAtTime(0.001, time + 0.022);
    click.connect(cGain);
    cGain.connect(this.dryBus);
    click.start(time);
    click.stop(time + 0.025);
  }

  private playSnare(time: number, vol: number, withClap: boolean): void {
    if (!this.ctx || !this.dryBus || !this.noiseBuf) return;
    // Snappy snare wires
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2100, time);
    filter.Q.value = 0.75;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.001, time);
    nGain.gain.linearRampToValueAtTime(vol * 0.44, time + 0.003);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.dryBus);
    if (this.reverbSend) nGain.connect(this.reverbSend);
    noise.start(time);
    noise.stop(time + 0.18);

    // Tight drum shell body
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(225, time);
    osc.frequency.exponentialRampToValueAtTime(118, time + 0.055);
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(vol * 0.34, time);
    oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    osc.connect(oGain);
    oGain.connect(this.dryBus);
    osc.start(time);
    osc.stop(time + 0.10);

    // Optional stadium handclap layer for extra crowd-grooving drive
    if (withClap) {
      const clap = this.ctx.createBufferSource();
      clap.buffer = this.noiseBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1350, time);
      bp.Q.value = 1.4;
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.001, time);
      cGain.gain.linearRampToValueAtTime(vol * 0.24, time + 0.008);
      cGain.gain.linearRampToValueAtTime(vol * 0.14, time + 0.016);
      cGain.gain.linearRampToValueAtTime(vol * 0.26, time + 0.024);
      cGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
      clap.connect(bp);
      bp.connect(cGain);
      cGain.connect(this.dryBus);
      if (this.reverbSend) cGain.connect(this.reverbSend);
      clap.start(time);
      clap.stop(time + 0.17);
    }
  }

  private playHiHat(time: number, vol: number, dur: number): void {
    if (!this.ctx || !this.dryBus || !this.noiseBuf) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7200, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol * 0.42, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.dryBus);
    noise.start(time);
    noise.stop(time + dur + 0.01);
  }

  private playShaker(time: number, vol: number): void {
    if (!this.ctx || !this.dryBus || !this.noiseBuf) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(9200, time);
    bp.Q.value = 1.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol * 0.35, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.048);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(this.dryBus);
    noise.start(time);
    noise.stop(time + 0.055);
  }

  private playCrash(time: number, vol: number): void {
    if (!this.ctx || !this.dryBus || !this.noiseBuf) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(4600, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.58);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.dryBus);
    if (this.reverbSend) gain.connect(this.reverbSend);
    noise.start(time);
    noise.stop(time + 0.60);
  }

  private playTimpani(time: number, freq: number, dur: number, vol: number): void {
    if (!this.ctx || !this.dryBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.18, time);
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.045);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, time);
    lp.frequency.exponentialRampToValueAtTime(160, time + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.dryBus);
    if (this.reverbSend) gain.connect(this.reverbSend);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playBass(time: number, freq: number, dur: number, vol: number): void {
    if (!this.ctx || !this.dryBus) return;
    // Resonant sawtooth pluck layer
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1180, time);
    filter.frequency.exponentialRampToValueAtTime(260, time + dur);
    filter.Q.value = 2.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol * 0.72, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryBus);
    osc.start(time);
    osc.stop(time + dur + 0.02);

    // Clean warm sub-sine anchor
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);
    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.001, time);
    sGain.gain.linearRampToValueAtTime(vol * 0.52, time + 0.01);
    sGain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    sub.connect(sGain);
    sGain.connect(this.dryBus);
    sub.start(time);
    sub.stop(time + dur + 0.02);
  }

  private playLushPad(time: number, chordMidi: number[], dur: number, vol: number, warmSunset: boolean): void {
    if (!this.ctx || !this.dryBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(warmSunset ? 1200 : 1450, time);
    filter.frequency.linearRampToValueAtTime(warmSunset ? 1850 : 2250, time + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(1150, time + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + Math.min(0.18, dur * 0.25));
    gain.gain.setValueAtTime(vol * 0.88, time + dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    filter.connect(gain);
    gain.connect(this.dryBus);
    if (this.reverbSend) gain.connect(this.reverbSend);

    // Detuned warm string/pad voices
    const count = Math.min(4, chordMidi.length);
    for (let i = 0; i < count; i++) {
      const f = this.midiToFreq(chordMidi[i]);
      const oscA = this.ctx.createOscillator();
      oscA.type = i === 0 ? 'sawtooth' : 'triangle';
      oscA.frequency.setValueAtTime(f, time);
      oscA.detune.setValueAtTime(-6, time);
      oscA.connect(filter);
      oscA.start(time);
      oscA.stop(time + dur + 0.03);

      const oscB = this.ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(f, time);
      oscB.detune.setValueAtTime(6, time);
      oscB.connect(filter);
      oscB.start(time);
      oscB.stop(time + dur + 0.03);
    }
  }

  private playBrassStab(time: number, chordMidi: number[], dur: number, vol: number): void {
    if (!this.ctx || !this.dryBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, time);
    filter.frequency.exponentialRampToValueAtTime(950, time + dur);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    filter.connect(gain);
    gain.connect(this.dryBus);
    if (this.reverbSend) gain.connect(this.reverbSend);

    for (let i = 0; i < Math.min(3, chordMidi.length); i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(this.midiToFreq(chordMidi[i] + 12), time);
      osc.detune.setValueAtTime(i === 1 ? 5 : -5, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.02);
    }
  }

  private playLead(
    time: number,
    freq: number,
    dur: number,
    vol: number,
    isFright: boolean,
    isSunset: boolean
  ): void {
    if (!this.ctx || !this.dryBus) return;
    // Dual-detuned cinematic brass/synth lead ensemble
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isFright ? 2600 : isSunset ? 2800 : 3800, time);
    filter.frequency.exponentialRampToValueAtTime(isSunset ? 1150 : 1400, time + dur);
    filter.Q.value = 1.3;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.014);
    gain.gain.setValueAtTime(vol * 0.78, time + dur * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    filter.connect(gain);
    gain.connect(this.dryBus);
    if (this.reverbSend) gain.connect(this.reverbSend);
    if (this.delaySend) gain.connect(this.delaySend);

    const osc1 = this.ctx.createOscillator();
    osc1.type = isFright ? 'square' : 'sawtooth';
    osc1.frequency.setValueAtTime(freq, time);
    osc1.detune.setValueAtTime(-5.5, time);
    osc1.connect(filter);
    osc1.start(time);
    osc1.stop(time + dur + 0.03);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq, time);
    osc2.detune.setValueAtTime(5.5, time);
    osc2.connect(filter);
    osc2.start(time);
    osc2.stop(time + dur + 0.03);

    // Sparkling theme-park glockenspiel / celesta overtone
    const bell = this.ctx.createOscillator();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq * 2, time);
    const bGain = this.ctx.createGain();
    bGain.gain.setValueAtTime(0.001, time);
    bGain.gain.linearRampToValueAtTime(vol * 0.34, time + 0.005);
    bGain.gain.exponentialRampToValueAtTime(0.001, time + Math.min(dur * 0.75, 0.28));
    bell.connect(bGain);
    bGain.connect(this.dryBus);
    if (this.delaySend) bGain.connect(this.delaySend);
    bell.start(time);
    bell.stop(time + Math.min(dur * 0.8, 0.30));
  }

  private playHornCounter(time: number, freq: number, dur: number, vol: number): void {
    if (!this.ctx || !this.dryBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, time);
    lp.frequency.linearRampToValueAtTime(1650, time + 0.09);
    lp.frequency.exponentialRampToValueAtTime(750, time + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.dryBus);
    if (this.reverbSend) gain.connect(this.reverbSend);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playArpSparkle(time: number, freq: number, dur: number, vol: number): void {
    if (!this.ctx || !this.dryBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(gain);
    gain.connect(this.dryBus);
    if (this.delaySend) gain.connect(this.delaySend);
    osc.start(time);
    osc.stop(time + dur + 0.015);
  }
}
