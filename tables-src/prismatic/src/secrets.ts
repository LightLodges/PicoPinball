export type EasterEggCategory = 'skill_unlock' | 'easter_egg' | 'hidden_mode';

export type EasterEggTriggerKind =
  | 'skill_shot'
  | 'precision_skill_shot'
  | 'combo_milestone'
  | 'ramp_milestone'
  | 'flipper_code'
  | 'wireframe_sync'
  | 'custom';

export interface EasterEggContext {
  skillShotStreak: number;
  precisionSkillShots: number;
  totalSkillShots: number;
  totalRampHits: number;
  comboChain: number;
  flipperSequence: string;
  wireframeArtId: string;
  activeModeId: string;
  ballsInPlay: number;
  score: number;
}

export interface EasterEggDefinition {
  id: string;
  name: string;
  category: EasterEggCategory;
  trigger: EasterEggTriggerKind;
  hint: string;
  rewardSummary: string;
  accentColor: string;
  /** If true, this hook can fire again after cooldown/reset in future designs */
  repeatable?: boolean;
  /** Return true when the condition for this secret or easter egg is satisfied */
  checkUnlock: (ctx: EasterEggContext) => boolean;
}

export interface EasterEggUnlockRecord {
  id: string;
  name: string;
  category: EasterEggCategory;
  rewardSummary: string;
  accentColor: string;
  unlockedAtRunTime: number;
}

/**
 * Extensible Easter Egg & Secret Feature Registry.
 * Future game designs can call `registry.register({ ... })` to hook new
 * secret bonuses, flipper codes, hidden modes, or art-sync easter eggs
 * without modifying core physics loops.
 */
export class EasterEggRegistry {
  private definitions = new Map<string, EasterEggDefinition>();
  private unlocked = new Map<string, EasterEggUnlockRecord>();

  constructor(initialDefs: EasterEggDefinition[] = DEFAULT_EASTER_EGGS) {
    for (const def of initialDefs) {
      this.register(def);
    }
  }

  public register(def: EasterEggDefinition): void {
    this.definitions.set(def.id, def);
  }

  public unregister(id: string): void {
    this.definitions.delete(id);
    this.unlocked.delete(id);
  }

  public evaluate(
    trigger: EasterEggTriggerKind,
    ctx: EasterEggContext,
    runTimeSeconds: number
  ): EasterEggDefinition[] {
    const newlyTriggered: EasterEggDefinition[] = [];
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
          unlockedAtRunTime: runTimeSeconds,
        });
        newlyTriggered.push(def);
      }
    }
    return newlyTriggered;
  }

  public isUnlocked(id: string): boolean {
    return this.unlocked.has(id);
  }

  public getUnlockedIds(): string[] {
    return Array.from(this.unlocked.keys());
  }

  public getUnlockedRecords(): EasterEggUnlockRecord[] {
    return Array.from(this.unlocked.values());
  }

  public getAllDefinitions(): EasterEggDefinition[] {
    return Array.from(this.definitions.values());
  }

  public resetRunUnlocks(): void {
    this.unlocked.clear();
  }
}

export const DEFAULT_EASTER_EGGS: EasterEggDefinition[] = [
  {
    id: 'precision_launch',
    name: 'PRECISION CALIBRATOR',
    category: 'skill_unlock',
    trigger: 'precision_skill_shot',
    hint: 'Release inside the gold plunger sweet spot and nail the lit E-V-O lane.',
    rewardSummary: '+1 VAULT RAMP • +1X MULT • GOLDEN PULSE',
    accentColor: '#ffd400',
    repeatable: true,
    checkUnlock: (ctx) => ctx.precisionSkillShots >= 1,
  },
  {
    id: 'vault_surge',
    name: 'SECRET VAULT SURGE',
    category: 'skill_unlock',
    trigger: 'skill_shot',
    hint: 'Chain 2 consecutive Skill Shots across launches.',
    rewardSummary: 'INSTANT VAULT OPEN • TURBO FLIPPERS • +25,000',
    accentColor: '#39ff14',
    checkUnlock: (ctx) => ctx.skillShotStreak >= 2,
  },
  {
    id: 'prism_overclock',
    name: 'PRISM OVERCLOCK',
    category: 'hidden_mode',
    trigger: 'skill_shot',
    hint: 'Chain 3 consecutive Skill Shots (or 2 Precision Super Skill Shots).',
    rewardSummary: '100% PORTAL • SAVE POSTS UP • SECRET 2-BALL',
    accentColor: '#ff2e93',
    checkUnlock: (ctx) => ctx.skillShotStreak >= 3 || ctx.precisionSkillShots >= 2,
  },
  {
    id: 'chrome_resonance',
    name: 'CHROME RESONANCE',
    category: 'easter_egg',
    trigger: 'flipper_code',
    hint: 'Alternate Left-Right flippers 6 times while staged in the shooter lane.',
    rewardSummary: '+15,000 SECRET BONUS • CLUE UNLOCKED • RAINBOW WAVE',
    accentColor: '#00e5ff',
    checkUnlock: (ctx) => ctx.flipperSequence.endsWith('LRLRLR') || ctx.flipperSequence.endsWith('RLRLRL'),
  },
  {
    id: 'ramp_secret_5',
    name: 'PRISM ECHO CHAMBER',
    category: 'easter_egg',
    trigger: 'ramp_milestone',
    hint: 'Loop 5 elevated ramps in a single game to uncover the hidden chamber.',
    rewardSummary: 'GROTTO OPEN • CLUE REVEALED • +20,000',
    accentColor: '#00e5ff',
    checkUnlock: (ctx) => ctx.totalRampHits >= 5,
  },
  {
    id: 'ramp_secret_10',
    name: 'CHROMATIC OVERDRIVE',
    category: 'easter_egg',
    trigger: 'ramp_milestone',
    hint: 'Loop 10 elevated ramps to awaken the secret prism overdrive chamber.',
    rewardSummary: 'MOUTH OPEN • PORTALS 100% • POSTS UP • +40,000',
    accentColor: '#ff2e93',
    checkUnlock: (ctx) => ctx.totalRampHits >= 10,
  },
  {
    id: 'ramp_secret_15',
    name: 'MASTER RAMP VAULT',
    category: 'hidden_mode',
    trigger: 'ramp_milestone',
    hint: 'Loop 15 elevated ramps to crack open the legendary Master Ramp Vault.',
    rewardSummary: 'VAULT OPEN • +1X MULT • +75,000 MASTER BONUS',
    accentColor: '#ffd400',
    checkUnlock: (ctx) => ctx.totalRampHits >= 15,
  },
];
