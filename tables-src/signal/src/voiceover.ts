import { Howl } from 'howler';
import { CityConfig, CrewRoleDef, RedAlertReason } from './types';

export type VoiceoverRole =
  | 'hero'
  | 'signal'
  | 'crew'
  | 'community'
  | 'warden'
  | 'concern';

export type VoiceoverPriority = 'normal' | 'high';

export type StoryClipId =
  | 'hit_it'
  | 'go_portal'
  | 'throw_it_up'
  | 'out_of_signal'
  | 'cant_find_her'
  | 'did_they_get_her'
  | 'she_needs_help'
  | 'i_can_help_her'
  | 'what_now'
  | 'we_got_this'
  | 'count_of_3'
  | 'so_much_swag'
  | 'stay_low'
  | 'dont_let_them_see'
  | 'keep_it_chill'
  | 'multicity_oakland_atlanta'
  | 'multicity_coast_to_coast'
  | 'multicity_all_cities_live'
  | 'multicity_global_crew'
  | 'multicity_cities_linked'
  | 'multicity_worldwide_signal';

interface StoryClipMeta {
  src: string;
  speaker: string;
  role: VoiceoverRole;
  fallbackText: string;
}

const STORY_CLIPS: Record<StoryClipId, StoryClipMeta> = {
  hit_it: {
    src: 'assets/audio/vo_hit_it.mp3',
    speaker: 'SIGNAL // CREW',
    role: 'hero',
    fallbackText: 'Hit it',
  },
  go_portal: {
    src: 'assets/audio/vo_go_portal.mp3',
    speaker: 'SIGNAL // PORTAL',
    role: 'signal',
    fallbackText: 'Go through this portal',
  },
  throw_it_up: {
    src: 'assets/audio/vo_throw_it_up.mp3',
    speaker: 'SIGNAL // MURAL CREW',
    role: 'crew',
    fallbackText: 'Throw it Up',
  },
  out_of_signal: {
    src: 'assets/audio/vo_out_of_signal.mp3',
    speaker: 'ALERT // SIGNAL',
    role: 'concern',
    fallbackText: "She's Out of Signal",
  },
  cant_find_her: {
    src: 'assets/audio/vo_cant_find_her.mp3',
    speaker: 'ALERT // SIGNAL',
    role: 'concern',
    fallbackText: "I can't find her",
  },
  did_they_get_her: {
    src: 'assets/audio/vo_did_they_get_her.mp3',
    speaker: 'ALERT // SIGNAL',
    role: 'concern',
    fallbackText: 'Did they get her?',
  },
  she_needs_help: {
    src: 'assets/audio/vo_she_needs_help.mp3',
    speaker: 'SIGNAL // CREW',
    role: 'concern',
    fallbackText: 'She needs help',
  },
  i_can_help_her: {
    src: 'assets/audio/vo_i_can_help_her.mp3',
    speaker: 'SIGNAL // CREW',
    role: 'community',
    fallbackText: 'I can go help her',
  },
  what_now: {
    src: 'assets/audio/vo_what_now.mp3',
    speaker: 'SIGNAL // CREW',
    role: 'concern',
    fallbackText: 'What can we do now?',
  },
  we_got_this: {
    src: 'assets/audio/vo_we_got_this.mp3',
    speaker: 'SIGNAL // DISPATCH',
    role: 'hero',
    fallbackText: 'We got this',
  },
  count_of_3: {
    src: 'assets/audio/vo_count_of_3.mp3',
    speaker: 'SIGNAL // RELAY',
    role: 'signal',
    fallbackText: 'On the count of 3',
  },
  so_much_swag: {
    src: 'assets/audio/vo_so_much_swag.mp3',
    speaker: 'SIGNAL // MURAL CREW',
    role: 'community',
    fallbackText: 'So much swag',
  },
  stay_low: {
    src: 'assets/audio/vo_stay_low.mp3',
    speaker: 'SIGNAL // LOOKOUT',
    role: 'crew',
    fallbackText: 'Stay low',
  },
  dont_let_them_see: {
    src: 'assets/audio/vo_dont_let_them_see.mp3',
    speaker: 'SIGNAL // LOOKOUT',
    role: 'crew',
    fallbackText: "Don't let them see you",
  },
  keep_it_chill: {
    src: 'assets/audio/vo_keep_it_chill.mp3',
    speaker: 'SIGNAL // BLOCK',
    role: 'community',
    fallbackText: "Let's keep it chill",
  },
  multicity_oakland_atlanta: {
    src: 'assets/audio/vo_multicity_oakland_atlanta.mp3',
    speaker: 'SIGNAL // MULTI-CITY',
    role: 'signal',
    fallbackText: 'Oakland to Atlanta, signal locked!',
  },
  multicity_coast_to_coast: {
    src: 'assets/audio/vo_multicity_coast_to_coast.mp3',
    speaker: 'SIGNAL // MULTI-CITY',
    role: 'hero',
    fallbackText: 'Linking coast to coast, stay sharp!',
  },
  multicity_all_cities_live: {
    src: 'assets/audio/vo_multicity_all_cities_live.mp3',
    speaker: 'SIGNAL // MULTI-CITY',
    role: 'hero',
    fallbackText: "All cities live, let's roll!",
  },
  multicity_global_crew: {
    src: 'assets/audio/vo_multicity_global_crew.mp3',
    speaker: 'SIGNAL // GLOBAL CREW',
    role: 'crew',
    fallbackText: 'Global crew online, hit it!',
  },
  multicity_cities_linked: {
    src: 'assets/audio/vo_multicity_cities_linked.mp3',
    speaker: 'SIGNAL // MULTI-CITY',
    role: 'community',
    fallbackText: 'Cities linked up, keep it moving!',
  },
  multicity_worldwide_signal: {
    src: 'assets/audio/vo_multicity_worldwide_signal.mp3',
    speaker: 'SIGNAL // GLOBAL CREW',
    role: 'signal',
    fallbackText: 'Worldwide signal strong, light it up!',
  },
};

const NATURAL_QUALITY_HINTS = [
  'natural',
  'neural',
  'enhanced',
  'premium',
  'online',
  'studio',
  'wavenet',
];

const ROBOTIC_AVOID_HINTS = [
  'espeak',
  'festival',
  'mbrola',
  'compact',
  'robot',
  'whisper',
  'trinoids',
  'zarvox',
  'albert',
  'bad news',
  'boing',
  'bubbles',
  'cellos',
  'deranged',
  'good news',
  'hysterical',
  'pipe organ',
  'bells',
  'fred',
  'ralph',
  'junior',
];

const FEMALE_VOICE_HINTS = [
  'samantha',
  'victoria',
  'karen',
  'tessa',
  'ava',
  'allison',
  'susan',
  'zoe',
  'aria',
  'jenny',
  'michelle',
  'monica',
  'emma',
  'olivia',
  'sonia',
  'natasha',
  'claire',
  'google us english',
  'female',
  'woman',
];

const MALE_VOICE_HINTS = [
  'daniel',
  'david',
  'alex',
  'mark',
  'thomas',
  'arthur',
  'guy',
  'george',
  'ryan',
  'james',
  'oliver',
  'aaron',
  'andrew',
  'brian',
  'christopher',
  'google uk english male',
  'male',
  'man',
];

const ROLE_SPEAKER_LABELS: Record<VoiceoverRole, string> = {
  hero: 'SIGNAL // DISPATCH',
  signal: 'SIGNAL // RELAY',
  crew: 'SIGNAL // MURAL CREW',
  community: 'SIGNAL // BLOCK',
  warden: 'ALERT // SIGNAL',
  concern: 'ALERT // SIGNAL',
};

const CITY_SYNTH_PROFILES: Record<string, { lang: string; pitch: number; rate: number; voiceOffset: number }> = {
  oakland: { lang: 'en-US', pitch: 1.03, rate: 1.03, voiceOffset: 0 },
  'los-angeles': { lang: 'en-US', pitch: 1.0, rate: 1.01, voiceOffset: 1 },
  atlanta: { lang: 'en-US', pitch: 0.99, rate: 1.02, voiceOffset: 2 },
  minneapolis: { lang: 'en-US', pitch: 1.04, rate: 1.0, voiceOffset: 3 },
  baltimore: { lang: 'en-US', pitch: 1.01, rate: 1.04, voiceOffset: 4 },
  miami: { lang: 'en-US', pitch: 1.05, rate: 1.03, voiceOffset: 5 },
  barcelona: { lang: 'en-US', pitch: 1.0, rate: 1.01, voiceOffset: 6 },
  medellin: { lang: 'en-US', pitch: 1.02, rate: 1.02, voiceOffset: 7 },
};

function normalizeLineKey(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export class VoiceoverManager {
  private enabled = true;
  private muted = false;
  private unlocked = false;
  private voices: SpeechSynthesisVoice[] = [];
  private crewFemaleVoices: SpeechSynthesisVoice[] = [];
  private voicesListenerBound = false;
  private storyClips: Partial<Record<StoryClipId, Howl>> = {};
  private activeClip: Howl | null = null;
  private pendingClipTimer: number | null = null;
  private clipQueue: StoryClipId[] = [];
  private lastSpokeAt = -Infinity;
  private activePriority: VoiceoverPriority = 'normal';
  private activeSpeaker = '';
  private activeUntil = 0;
  private playedClipsThisBall = new Set<string>();
  private playedLinesThisBall = new Set<string>();
  private onCue?: (role: VoiceoverRole) => void;

  constructor(initialEnabled = true, initialMuted = false, onCue?: (role: VoiceoverRole) => void) {
    this.enabled = initialEnabled;
    this.muted = initialMuted;
    this.onCue = onCue;
    this.initVoices();
  }

  private preloadAudioClips(): void {
    if (Object.keys(this.storyClips).length === 0) {
      for (const [id, meta] of Object.entries(STORY_CLIPS) as Array<[StoryClipId, StoryClipMeta]>) {
        this.storyClips[id] = new Howl({
          src: [meta.src],
          volume: 0.94,
          preload: true,
        });
      }
    }
  }

  private initVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const load = () => {
      try {
        this.voices = window.speechSynthesis.getVoices() || [];
        this.pickPreferredVoices();
      } catch {
        this.voices = [];
      }
    };
    load();
    if (!this.voicesListenerBound) {
      this.voicesListenerBound = true;
      try {
        if (typeof window.speechSynthesis.addEventListener === 'function') {
          window.speechSynthesis.addEventListener('voiceschanged', load);
        } else {
          window.speechSynthesis.onvoiceschanged = load;
        }
      } catch {
        // Ignore environments without voiceschanged
      }
    }
  }

  private scoreUrbanFemaleVoice(v: SpeechSynthesisVoice): number {
    const s = `${v.name} ${v.voiceURI}`.toLowerCase();
    const lang = v.lang.toLowerCase();
    let score = 0;

    if (lang === 'en-us') score += 28;
    else if (lang.startsWith('en')) score += 18;
    else score -= 45;

    if (ROBOTIC_AVOID_HINTS.some((r) => s.includes(r))) {
      score -= 90;
    }
    for (const hint of NATURAL_QUALITY_HINTS) {
      if (s.includes(hint)) score += 35;
    }
    if (FEMALE_VOICE_HINTS.some((f) => s.includes(f))) {
      score += 45;
    }
    if (MALE_VOICE_HINTS.some((m) => s.includes(m)) && !s.includes('female')) {
      score -= 40;
    }
    if (!v.localService) score += 10;
    return score;
  }

  private pickPreferredVoices(): void {
    const enVoices = this.voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    const pool = enVoices.length > 0 ? enVoices : this.voices;
    if (pool.length === 0) return;

    const sortedFemale = [...pool].sort(
      (a, b) => this.scoreUrbanFemaleVoice(b) - this.scoreUrbanFemaleVoice(a),
    );
    this.crewFemaleVoices = sortedFemale.slice(0, 8);
  }

  public unlock(): void {
    this.unlocked = true;
    this.preloadAudioClips();
    if (this.voices.length === 0) {
      this.initVoices();
    }
  }

  /**
   * Resets the once-per-ball voiceover deduplication tracker.
   * Call whenever a new ball starts / launches.
   */
  public resetForNewBall(): void {
    this.playedClipsThisBall.clear();
    this.playedLinesThisBall.clear();
    this.clipQueue = [];
  }

  public getPlayedThisBall(): string[] {
    return Array.from(this.playedClipsThisBall);
  }

  public hasPlayedClipThisBall(id: StoryClipId): boolean {
    const meta = STORY_CLIPS[id];
    return this.hasPlayedThisBall(id, meta?.fallbackText);
  }

  private hasPlayedThisBall(clipId?: string, text?: string): boolean {
    if (clipId && this.playedClipsThisBall.has(clipId)) return true;
    if (text) {
      const key = normalizeLineKey(text);
      if (key && this.playedLinesThisBall.has(key)) return true;
    }
    return false;
  }

  private markPlayedThisBall(clipId?: string, text?: string): void {
    if (clipId) {
      this.playedClipsThisBall.add(clipId);
    }
    if (text) {
      const key = normalizeLineKey(text);
      if (key) {
        this.playedLinesThisBall.add(key);
        if (!clipId) {
          this.playedClipsThisBall.add(`line:${key}`);
        }
      }
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stop();
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    this.setEnabled(!this.enabled);
    return this.enabled;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stop();
  }

  public getActiveSpeakerLabel(): string {
    if (performance.now() > this.activeUntil) return '';
    return this.activeSpeaker;
  }

  private stopActiveClip(clearQueue = true): void {
    if (clearQueue) {
      this.clipQueue = [];
    }
    if (this.pendingClipTimer !== null) {
      clearTimeout(this.pendingClipTimer);
      this.pendingClipTimer = null;
    }
    if (this.activeClip) {
      try {
        this.activeClip.stop();
      } catch {
        // Ignore
      }
      this.activeClip = null;
    }
  }

  public stop(): void {
    this.activeSpeaker = '';
    this.activeUntil = 0;
    this.stopActiveClip(true);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  public playStoryClip(
    id: StoryClipId,
    priority: VoiceoverPriority = 'normal',
    followUp?: StoryClipId,
  ): boolean {
    if (!this.enabled || this.muted || !this.unlocked) return false;
    const meta = STORY_CLIPS[id];
    if (!meta) return false;

    // Never repeat the same voiceover line/clip more than once per ball
    if (this.hasPlayedThisBall(id, meta.fallbackText)) return false;

    const now = performance.now();
    if (priority === 'normal') {
      if (now < this.activeUntil && this.activePriority === 'high') return false;
      if (now - this.lastSpokeAt < 1400) return false;
    } else if (now - this.lastSpokeAt < 320) {
      return false;
    }

    this.preloadAudioClips();
    this.stopActiveClip(true);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    if (followUp && followUp !== id) {
      const followMeta = STORY_CLIPS[followUp];
      if (followMeta && !this.hasPlayedThisBall(followUp, followMeta.fallbackText)) {
        this.clipQueue.push(followUp);
      }
    }
    this.startStoryClipNow(id, priority);
    return true;
  }

  private playFirstUnplayedClip(
    candidates: StoryClipId[],
    priority: VoiceoverPriority = 'normal',
  ): boolean {
    for (const id of candidates) {
      const meta = STORY_CLIPS[id];
      if (!meta) continue;
      if (!this.hasPlayedThisBall(id, meta.fallbackText)) {
        return this.playStoryClip(id, priority);
      }
    }
    return false;
  }

  private startStoryClipNow(id: StoryClipId, priority: VoiceoverPriority): void {
    const meta = STORY_CLIPS[id];
    const clip = this.storyClips[id];
    if (!meta) return;

    // Guard queued follow-ups against repeating on the same ball
    if (this.hasPlayedThisBall(id, meta.fallbackText)) {
      const nextId = this.clipQueue.shift();
      if (nextId && this.enabled && !this.muted) {
        this.startStoryClipNow(nextId, priority);
      }
      return;
    }

    this.markPlayedThisBall(id, meta.fallbackText);

    const now = performance.now();
    this.lastSpokeAt = now;
    this.activePriority = priority;
    this.activeSpeaker = meta.speaker;
    this.activeUntil = now + 2600;
    this.onCue?.(meta.role);

    if (!clip) {
      this.speakWithSynthesis(meta.fallbackText, meta.role, priority);
      return;
    }

    this.pendingClipTimer = window.setTimeout(() => {
      this.pendingClipTimer = null;
      if (!this.enabled || this.muted || !this.unlocked) return;

      this.activeClip = clip;
      clip.off('end');
      clip.off('loaderror');
      clip.off('playerror');

      clip.once('end', () => {
        if (this.activeClip === clip) {
          this.activeClip = null;
          const nextId = this.clipQueue.shift();
          if (nextId && this.enabled && !this.muted) {
            this.pendingClipTimer = window.setTimeout(() => {
              this.pendingClipTimer = null;
              this.startStoryClipNow(nextId, priority);
            }, 220);
          } else {
            this.activeUntil = 0;
            this.activeSpeaker = '';
          }
        }
      });

      const fallback = () => {
        if (this.activeClip === clip) this.activeClip = null;
        this.speakWithSynthesis(meta.fallbackText, meta.role, priority);
      };

      clip.once('loaderror', fallback);
      clip.once('playerror', fallback);

      try {
        clip.play();
        const dur = clip.duration();
        if (dur > 0) {
          this.activeUntil = performance.now() + dur * 1000 + 250;
        }
      } catch {
        fallback();
      }
    }, 95);
  }

  public speak(
    text: string,
    role: VoiceoverRole,
    priority: VoiceoverPriority = 'normal',
    cityId?: string,
  ): boolean {
    const clean = text.trim();
    if (!clean || !this.enabled || this.muted || !this.unlocked) return false;

    // Never repeat the same spoken message more than once per ball
    if (this.hasPlayedThisBall(undefined, clean)) return false;

    const now = performance.now();
    if (priority === 'normal') {
      if (now < this.activeUntil && this.activePriority === 'high') return false;
      if (now - this.lastSpokeAt < 1800) return false;
    } else if (now - this.lastSpokeAt < 450) {
      return false;
    }

    this.markPlayedThisBall(undefined, clean);

    this.lastSpokeAt = now;
    this.activePriority = priority;
    this.activeSpeaker = ROLE_SPEAKER_LABELS[role];
    this.activeUntil = now + Math.min(3600, Math.max(1600, clean.length * 64));

    if (priority === 'high') {
      this.stopActiveClip(true);
    }

    this.onCue?.(role);
    this.speakWithSynthesis(clean, role, priority, cityId);
    return true;
  }

  private speakWithSynthesis(
    clean: string,
    role: VoiceoverRole,
    priority: VoiceoverPriority,
    cityId?: string,
  ): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      if (this.voices.length === 0) {
        this.voices = synth.getVoices() || [];
        if (this.voices.length > 0) this.pickPreferredVoices();
      }
      if (priority === 'high' || synth.speaking) {
        synth.cancel();
      }

      const utter = new SpeechSynthesisUtterance(clean);
      const cityProfile = cityId ? CITY_SYNTH_PROFILES[cityId] : undefined;
      utter.lang = cityProfile?.lang ?? 'en-US';

      const baseSlot =
        role === 'hero' ? 0 : role === 'crew' ? 1 : role === 'community' ? 2 : role === 'concern' ? 3 : 0;
      const slotIdx = cityProfile ? cityProfile.voiceOffset : baseSlot;
      const chosen =
        this.crewFemaleVoices[slotIdx % Math.max(1, this.crewFemaleVoices.length)] ?? this.crewFemaleVoices[0];
      if (chosen) utter.voice = chosen;
      utter.pitch =
        cityProfile?.pitch ??
        (role === 'concern' ? 1.05 : role === 'signal' ? 1.03 : role === 'crew' ? 1.01 : 1.0);
      utter.rate =
        cityProfile?.rate ??
        (role === 'concern' ? 1.04 : role === 'signal' ? 1.03 : role === 'crew' ? 1.01 : 1.0);
      utter.volume = 0.94;

      utter.onend = () => {
        this.activeUntil = 0;
        this.activeSpeaker = '';
      };
      utter.onerror = () => {
        this.activeUntil = 0;
        this.activeSpeaker = '';
      };

      synth.speak(utter);
    } catch {
      // Speech synthesis may be unavailable in headless environments
    }
  }

  public speakCityStart(_city: CityConfig): void {
    this.playFirstUnplayedClip(['hit_it', 'we_got_this', 'keep_it_chill'], 'high');
  }

  public speakMuralStage(stage: number): void {
    if (stage === 1) {
      this.playStoryClip('throw_it_up', 'normal');
    } else if (stage === 2) {
      this.playStoryClip('hit_it', 'normal');
    } else if (stage === 3) {
      this.playStoryClip('dont_let_them_see', 'normal');
    } else if (stage >= 4) {
      this.playStoryClip('so_much_swag', 'high');
    }
  }

  public speakCityGateOpen(): void {
    this.playFirstUnplayedClip(['multicity_coast_to_coast', 'go_portal'], 'high');
  }

  public speakSignalSwarm(): void {
    this.playFirstUnplayedClip(['multicity_coast_to_coast', 'multicity_cities_linked', 'go_portal'], 'high');
  }

  public speakCityGateHandoff(fromCity?: CityConfig, toCity?: CityConfig): void {
    const isOakAtl =
      (fromCity?.id === 'oakland' && toCity?.id === 'atlanta') ||
      (fromCity?.id === 'atlanta' && toCity?.id === 'oakland');
    const candidates: StoryClipId[] = isOakAtl
      ? [
          'multicity_oakland_atlanta',
          'multicity_cities_linked',
          'multicity_coast_to_coast',
          'go_portal',
          'we_got_this',
        ]
      : [
          'multicity_cities_linked',
          'multicity_coast_to_coast',
          'multicity_oakland_atlanta',
          'go_portal',
          'we_got_this',
        ];
    this.playFirstUnplayedClip(candidates, 'high');
  }

  public speakCityWelcome(linkedCount = 1): void {
    if (linkedCount >= 2) {
      this.playFirstUnplayedClip(
        ['multicity_cities_linked', 'multicity_all_cities_live', 'multicity_coast_to_coast', 'we_got_this'],
        'high',
      );
    } else {
      this.playFirstUnplayedClip(['we_got_this', 'keep_it_chill', 'so_much_swag'], 'high');
    }
  }

  public speakHandoff(fromCity: CityConfig, toCity: CityConfig): void {
    const isOakAtl =
      (fromCity.id === 'oakland' && toCity.id === 'atlanta') ||
      (fromCity.id === 'atlanta' && toCity.id === 'oakland');
    const candidates: StoryClipId[] = isOakAtl
      ? [
          'multicity_oakland_atlanta',
          'multicity_coast_to_coast',
          'multicity_cities_linked',
          'go_portal',
          'we_got_this',
        ]
      : [
          'multicity_coast_to_coast',
          'multicity_cities_linked',
          'multicity_oakland_atlanta',
          'go_portal',
          'we_got_this',
        ];
    this.playFirstUnplayedClip(candidates, 'high');
  }

  public speakCrewRecruit(_role: CrewRoleDef): void {
    this.playFirstUnplayedClip(['i_can_help_her', 'we_got_this'], 'normal');
  }

  public speakMultiball(mode: 'block' | 'swarm' | 'wizard'): void {
    if (mode === 'swarm') {
      this.playFirstUnplayedClip(
        ['multicity_all_cities_live', 'multicity_global_crew', 'multicity_worldwide_signal', 'count_of_3'],
        'high',
      );
    } else if (mode === 'wizard') {
      this.playFirstUnplayedClip(
        ['multicity_worldwide_signal', 'multicity_all_cities_live', 'multicity_global_crew', 'so_much_swag'],
        'high',
      );
    } else {
      this.playFirstUnplayedClip(['multicity_global_crew', 'count_of_3', 'we_got_this', 'hit_it'], 'high');
    }
  }

  public speakWardenThreat(kind: 'seize' | 'bounty' | 'tilt'): void {
    if (kind === 'seize') {
      this.playFirstUnplayedClip(['out_of_signal', 'did_they_get_her'], 'high');
    } else if (kind === 'tilt') {
      this.playFirstUnplayedClip(['stay_low', 'dont_let_them_see'], 'high');
    } else {
      this.playFirstUnplayedClip(['did_they_get_her', 'what_now'], 'normal');
    }
  }

  public speakRedAlert(reason: RedAlertReason): void {
    switch (reason) {
      case 'warden_sweep':
        this.playFirstUnplayedClip(['did_they_get_her', 'out_of_signal', 'stay_low'], 'high');
        break;
      case 'heatwave_surge':
        this.playFirstUnplayedClip(['cant_find_her', 'what_now'], 'high');
        break;
      case 'buff_crew':
        this.playFirstUnplayedClip(['dont_let_them_see', 'stay_low'], 'high');
        break;
      case 'city_emergency':
        this.playFirstUnplayedClip(['she_needs_help', 'what_now'], 'high');
        break;
      case 'multiball_ready':
      case 'feature_finale':
        this.playFirstUnplayedClip(['hit_it', 'count_of_3'], 'high');
        break;
    }
  }

  public speakChallengeConcern(_city: CityConfig): void {
    this.playFirstUnplayedClip(['cant_find_her', 'what_now', 'she_needs_help'], 'high');
  }

  public speakSupplyDelivery(count: number): void {
    if (count >= 3) {
      this.playFirstUnplayedClip(['keep_it_chill', 'so_much_swag'], 'normal');
    }
  }

  public speakSafeZoneShield(): void {
    this.playFirstUnplayedClip(['keep_it_chill', 'stay_low'], 'normal');
  }

  public speakRallyRecruit(): void {
    this.playFirstUnplayedClip(['she_needs_help', 'i_can_help_her'], 'normal');
  }

  public speakRallyStart(): void {
    this.playFirstUnplayedClip(['we_got_this', 'count_of_3', 'hit_it'], 'high');
  }

  public speakRallyVictory(): void {
    this.playFirstUnplayedClip(['so_much_swag', 'we_got_this'], 'high');
  }
}
