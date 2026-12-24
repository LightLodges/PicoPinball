import { Howl, Howler } from 'howler';

export type SfxKey =
  | 'flipper'
  | 'bumper'
  | 'brasov_bumper'
  | 'slingshot'
  | 'ramp'
  | 'plunger'
  | 'thunder'
  | 'war_drums_chains'
  | 'wizard_library'
  | 'press_slam'
  | 'amulet'
  | 'raven'
  | 'raven_caw'
  | 'raven_wings'
  | 'raven_drop'
  | 'skillshot'
  | 'cave'
  | 'target'
  | 'word_bonus'
  | 'drain';

export type VoiceKey =
  // Creator's Historical Story Script (Strictly Non-Repeating)
  | 'narrator_intro'
  | 'corvinus_skillshot'
  | 'corvinus_forged'
  | 'pope_forged'
  | 'merchant_saxon'
  | 'printer_saxon'
  | 'pamphleteer_ramp'
  | 'vlad_pamphlet'
  | 'historian_factcheck'
  | 'stephen_multiball'
  | 'vlad_return'
  | 'villager_return'
  | 'stoker_library'
  | 'historian_fiction'
  | 'vlad_echo'
  | 'vlad_gameover'
  | 'narrator_gameover'
  // Supplementary Sighisoara ambience & gameplay callouts (Non-repeating story lines)
  | 'vlad_story'
  | 'vlad_bribe'
  | 'vlad_hazard_clear'
  | 'vlad_near_drain'
  | 'vlad_raven_save'
  | 'guard_drain'
  | 'guard_multiball_chaos'
  | 'townsfolk_taunt'
  | 'townsfolk_multiball_chaos'
  | 'townsfolk_near_drain'
  // Second-Half Story Acts, Silver Stake & Jackpot Callouts
  | 'vlad_ball2_confinement'
  | 'townsfolk_ball2_confinement'
  | 'vlad_ball3_escape'
  | 'townsfolk_ball3_panic'
  | 'townsfolk_silver_stake'
  | 'vlad_silver_stake'
  | 'narrator_jackpot'
  | 'narrator_super_jackpot'
  | 'vlad_wizard_late'
  | 'historian_late_tension'
  // Ball 2 & Ball 3 Timed Features & Story Combos (Strictly Non-Repeating)
  | 'nuremberg_frenzy'
  | 'visegrad_escape'
  | 'wallachian_campaign'
  | 'third_reign_combo'
  // Everyday Sighisoara & Brasov townsfolk witness reactions (Non-repeating)
  | 'townsfolk_witness';

export type VoiceCategory =
  | 'intro'
  | 'skillshot'
  | 'mode1'
  | 'mode2'
  | 'mode3'
  | 'story'
  | 'multiball'
  | 'wizard'
  | 'gameover'
  | 'near_drain'
  | 'bribe'
  | 'hazard'
  | 'ball_act'
  | 'stake'
  | 'jackpot'
  | 'witness';

export type VoiceSpeaker =
  | 'vlad'
  | 'guard'
  | 'townsfolk'
  | 'narrator'
  | 'corvinus'
  | 'pope'
  | 'merchant'
  | 'printer'
  | 'historian'
  | 'stephen'
  | 'stoker';

export interface VoiceVariant {
  id: string;
  file: string;
  subtitle: string;
  durationMs: number;
}

interface VoiceConfig {
  speaker: VoiceSpeaker;
  category: VoiceCategory;
  priority: 1 | 2 | 3; // 3 = critical (can interrupt), 2 = feature (can queue), 1 = flavor
  cooldownMs: number;
  /**
   * false = strictly non-repeating across the entire session (every variant plays at most once).
   * true  = essential gameplay-triggered callout (Jackpot); draws from shuffle-bag without back-to-back repeat.
   */
  repeatable: boolean;
  allowQueue?: boolean;
  interruptSamePriority?: boolean;
  variants: VoiceVariant[];
}

const CATEGORY_COOLDOWN_MS: Record<VoiceCategory, number> = {
  intro: 20000,
  skillshot: 3000,
  mode1: 2000,
  mode2: 2000,
  mode3: 2000,
  story: 7500,
  multiball: 2500,
  wizard: 2000,
  gameover: 1000,
  near_drain: 4200,
  bribe: 1200,
  hazard: 5500,
  ball_act: 1500,
  stake: 2500,
  jackpot: 2800,
  witness: 14000,
};

export const VOICE_CONFIGS: Record<VoiceKey, VoiceConfig> = {
  // === INTRO ===
  narrator_intro: {
    speaker: 'narrator',
    category: 'intro',
    priority: 2,
    cooldownMs: 30000,
    repeatable: false,
    variants: [
      {
        id: 'narrator_intro',
        file: 'vo_narrator_intro.mp3',
        subtitle:
          'Narrator: In 1462, a warlord vanished behind castle walls. His enemies armed themselves with history\'s newest weapon... the printing press. Step up, and separate the man from the myth!',
        durationMs: 17900,
      },
    ],
  },

  // === SKILL SHOT: VISEGRÁD TOWER ===
  corvinus_skillshot: {
    speaker: 'corvinus',
    category: 'skillshot',
    priority: 3,
    cooldownMs: 3000,
    repeatable: false,
    interruptSamePriority: true,
    variants: [
      {
        id: 'corvinus_skillshot',
        file: 'vo_corvinus_skillshot.mp3',
        subtitle:
          'King Matthias Corvinus: Welcome to Hungary, Vlad. Consider yourself... our permanent guest.',
        durationMs: 7100,
      },
    ],
  },

  // === MODE 1: THE FORGED LETTER ===
  corvinus_forged: {
    speaker: 'corvinus',
    category: 'mode1',
    priority: 2,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'corvinus_forged',
        file: 'vo_corvinus_forged.mp3',
        subtitle:
          'King Matthias Corvinus: The Pope gave me gold to fight the Ottomans. Instead, I\'ll blame Vlad! Forge his signature, tell Rome he betrayed Christendom!',
        durationMs: 11400,
      },
    ],
  },
  pope_forged: {
    speaker: 'pope',
    category: 'mode1',
    priority: 2,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'pope_forged',
        file: 'vo_pope_forged.mp3',
        subtitle:
          'Pope Pius II: A sudden treason from our fiercest defender? These letters from Hungary smell of convenient politics...',
        durationMs: 9850,
      },
    ],
  },

  // === MODE 2: THE SAXON MERCHANTS' REVENGE ===
  merchant_saxon: {
    speaker: 'merchant',
    category: 'mode2',
    priority: 2,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'merchant_saxon',
        file: 'vo_merchant_saxon.mp3',
        subtitle:
          'Saxon Merchant: He broke our trade monopolies! He raided our towns! Now that he\'s locked up, we\'ll make sure Europe remembers him as a monster!',
        durationMs: 8600,
      },
    ],
  },
  printer_saxon: {
    speaker: 'printer',
    category: 'mode2',
    priority: 2,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'printer_saxon',
        file: 'vo_printer_saxon.mp3',
        subtitle:
          'German Printer: Load the Gutenberg press! Dracole Waida is selling out in Nuremberg! Add more blood, the public loves a villain!',
        durationMs: 7800,
      },
    ],
  },

  // === MODE 3: THE PAMPHLET EXAGGERATIONS ===
  pamphleteer_ramp: {
    speaker: 'printer',
    category: 'mode3',
    priority: 2,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'pamphleteer_ramp',
        file: 'vo_pamphleteer_ramp.mp3',
        subtitle:
          'German Pamphleteer: He dips his bread in blood! He dines among a forest of stakes! He never stays dead!',
        durationMs: 8550,
      },
    ],
  },
  vlad_pamphlet: {
    speaker: 'vlad',
    category: 'mode3',
    priority: 2,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'vlad_pamphlet',
        file: 'vo_vlad_pamphlet.mp3',
        subtitle:
          'Vlad Țepeș: I defended my borders with iron and harsh justice. These ink-stained cowards invent fairy tales while I rot in a cell!',
        durationMs: 10300,
      },
    ],
  },
  historian_factcheck: {
    speaker: 'historian',
    category: 'mode3',
    priority: 2,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'historian_factcheck',
        file: 'vo_historian_factcheck.mp3',
        subtitle:
          'Historian: FACT CHECK: No historical evidence shows Vlad drank blood. That was 15th-century smear propaganda!',
        durationMs: 7900,
      },
    ],
  },

  // === MULTIBALL: RETURN (1476) ===
  stephen_multiball: {
    speaker: 'stephen',
    category: 'multiball',
    priority: 3,
    cooldownMs: 2000,
    repeatable: false,
    interruptSamePriority: true,
    variants: [
      {
        id: 'stephen_multiball',
        file: 'vo_stephen_multiball.mp3',
        subtitle:
          'Prince Stephen III of Moldavia: The Ottomans advance! King Matthias, release Vlad, we need his sword on the battlefield!',
        durationMs: 6200,
      },
    ],
  },
  vlad_return: {
    speaker: 'vlad',
    category: 'multiball',
    priority: 3,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'vlad_return',
        file: 'vo_vlad_return.mp3',
        subtitle:
          'Vlad Țepeș: Thirteen years they thought me gone! Wallachia, your Prince returns!',
        durationMs: 7350,
      },
    ],
  },
  villager_return: {
    speaker: 'townsfolk',
    category: 'multiball',
    priority: 3,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'villager_return',
        file: 'vo_villager_return.mp3',
        subtitle:
          'Villager: He vanished for a decade... and now he walks again! The pamphlets were right, he is here!',
        durationMs: 9600,
      },
    ],
  },

  // === WIZARD MODE: BRAM STOKER'S LIBRARY (1890s) ===
  stoker_library: {
    speaker: 'stoker',
    category: 'wizard',
    priority: 3,
    cooldownMs: 2000,
    repeatable: false,
    interruptSamePriority: true,
    variants: [
      {
        id: 'stoker_library',
        file: 'vo_stoker_library.mp3',
        subtitle:
          'Bram Stoker: Fascinating... these old German pamphlets speak of a fierce Wallachian voivode named Dracula. Let\'s combine this history with a touch of Carpathian folklore...',
        durationMs: 17600,
      },
    ],
  },
  historian_fiction: {
    speaker: 'historian',
    category: 'wizard',
    priority: 3,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'historian_fiction',
        file: 'vo_historian_fiction.mp3',
        subtitle:
          'Historian: And just like that, political propaganda became immortal fiction!',
        durationMs: 4650,
      },
    ],
  },
  vlad_echo: {
    speaker: 'vlad',
    category: 'wizard',
    priority: 3,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'vlad_echo',
        file: 'vo_vlad_echo.mp3',
        subtitle: 'Vlad Țepeș: Remember my name, traveler... if you dare!',
        durationMs: 6550,
      },
    ],
  },

  // === DRAIN / GAME OVER ===
  vlad_gameover: {
    speaker: 'vlad',
    category: 'gameover',
    priority: 3,
    cooldownMs: 1000,
    repeatable: false,
    interruptSamePriority: true,
    variants: [
      {
        id: 'vlad_gameover',
        file: 'vo_vlad_gameover.mp3',
        subtitle: 'Vlad Țepeș: History is written by those who hold the press.',
        durationMs: 4100,
      },
    ],
  },
  narrator_gameover: {
    speaker: 'narrator',
    category: 'gameover',
    priority: 3,
    cooldownMs: 1000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'narrator_gameover',
        file: 'vo_narrator_gameover.mp3',
        subtitle: 'Narrator: Play again to rewrite history!',
        durationMs: 3300,
      },
    ],
  },

  // === SUPPLEMENTARY NON-REPEATING STORY / CAVE / HAZARD CUES ===
  vlad_story: {
    speaker: 'vlad',
    category: 'story',
    priority: 2,
    cooldownMs: 12000,
    repeatable: false, // Strictly non-repeating story dialogue
    allowQueue: true,
    variants: [
      {
        id: 'vlad_story_1',
        file: 'vo_vlad_story_1.mp3',
        subtitle:
          'Vlad: Ball locked! Hear how my father claimed the Order of the Dragon, every word buys my freedom!',
        durationMs: 7700,
      },
      {
        id: 'vlad_story_2',
        file: 'vo_vlad_story_2.mp3',
        subtitle:
          'Vlad: Story Hoard! Listen to my years as an Ottoman hostage, and count the silver it earns!',
        durationMs: 6900,
      },
      {
        id: 'vlad_story_3',
        file: 'vo_vlad_story_3.mp3',
        subtitle:
          'Vlad: Lock it in! A dark chronicle from Târgoviște, my iron justice made empires tremble!',
        durationMs: 10100,
      },
    ],
  },
  vlad_bribe: {
    speaker: 'vlad',
    category: 'bribe',
    priority: 3,
    cooldownMs: 3000,
    repeatable: false, // Strictly non-repeating story dialogue
    interruptSamePriority: true,
    variants: [
      {
        id: 'vlad_bribe_1',
        file: 'vo_vlad_bribe_1.mp3',
        subtitle:
          'Vlad: Take this tale of Târgoviște, watchman, step aside and let the Voivode pass!',
        durationMs: 5100,
      },
      {
        id: 'vlad_bribe_2',
        file: 'vo_vlad_bribe_2.mp3',
        subtitle:
          'Vlad: A secret from the Sultan\'s court for your silence! Open the gate!',
        durationMs: 4600,
      },
      {
        id: 'vlad_bribe_3',
        file: 'vo_vlad_bribe_3.mp3',
        subtitle:
          'Vlad: Gold fades, guard, but the Dragon\'s chronicles last forever, let me through!',
        durationMs: 6600,
      },
    ],
  },
  vlad_hazard_clear: {
    speaker: 'vlad',
    category: 'hazard',
    priority: 2,
    cooldownMs: 12000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'vlad_hazard_clear_1',
        file: 'vo_vlad_hazard_clear_1.mp3',
        subtitle:
          'Vlad: Scatter, citizens! Even Sultan Mehmed\'s armies faltered before my banner!',
        durationMs: 6400,
      },
      {
        id: 'vlad_hazard_clear_2',
        file: 'vo_vlad_hazard_clear_2.mp3',
        subtitle:
          'Vlad: Bow before the Voivode! No mob can bar my road back to Wallachia!',
        durationMs: 5700,
      },
    ],
  },
  vlad_near_drain: {
    speaker: 'vlad',
    category: 'near_drain',
    priority: 2,
    cooldownMs: 8500,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'vlad_near_drain_1',
        file: 'vo_vlad_near_drain_1.mp3',
        subtitle: 'Vlad: Not back to the prison keep, the Dragon does not kneel!',
        durationMs: 4400,
      },
      {
        id: 'vlad_near_drain_2',
        file: 'vo_vlad_near_drain_2.mp3',
        subtitle:
          'Vlad: I defied an empire at Târgoviște! I will not fall at the lower gate!',
        durationMs: 5700,
      },
    ],
  },
  vlad_raven_save: {
    speaker: 'vlad',
    category: 'near_drain',
    priority: 3,
    cooldownMs: 6500,
    repeatable: false,
    interruptSamePriority: true,
    variants: [
      {
        id: 'vlad_raven_save_1',
        file: 'vo_vlad_raven_save_1.mp3',
        subtitle: 'Vlad: Ha! My dark raven strikes! Fate spares the Voivode!',
        durationMs: 5700,
      },
      {
        id: 'vlad_raven_save_2',
        file: 'vo_vlad_raven_save_2.mp3',
        subtitle:
          'Vlad: Swift wings! Even in exile, the night answers the Son of the Dragon!',
        durationMs: 7300,
      },
    ],
  },
  guard_drain: {
    speaker: 'guard',
    category: 'bribe',
    priority: 3,
    cooldownMs: 2800,
    repeatable: false,
    interruptSamePriority: true,
    variants: [
      {
        id: 'guard_drain_1',
        file: 'vo_guard_drain_1.mp3',
        subtitle:
          'Town Guard: Halt, Voivode! Back to the tower, unless you buy my silence with a tale!',
        durationMs: 6500,
      },
      {
        id: 'guard_drain_2',
        file: 'vo_guard_drain_2.mp3',
        subtitle:
          'Town Guard: Caught at the gate, Son of the Dragon! Spend your stories or return to chains!',
        durationMs: 5800,
      },
      {
        id: 'guard_drain_3',
        file: 'vo_guard_drain_3.mp3',
        subtitle:
          'Town Guard: Not so fast, Vlad Țepeș! Pay the watch with a chronicle, or the cell awaits!',
        durationMs: 6200,
      },
    ],
  },
  guard_multiball_chaos: {
    speaker: 'guard',
    category: 'multiball',
    priority: 2,
    cooldownMs: 9500,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'guard_multiball_chaos_1',
        file: 'vo_guard_multiball_chaos_1.mp3',
        subtitle:
          'Town Guard: Guards to the ramps! The Voivode of Wallachia is tearing through the square!',
        durationMs: 4700,
      },
      {
        id: 'guard_multiball_chaos_2',
        file: 'vo_guard_multiball_chaos_2.mp3',
        subtitle:
          'Town Guard: Hold the gates! He fought Sultan Mehmed, he won\'t stop for a lantern!',
        durationMs: 4000,
      },
    ],
  },
  townsfolk_taunt: {
    speaker: 'townsfolk',
    category: 'hazard',
    priority: 1,
    cooldownMs: 11000,
    repeatable: false,
    variants: [
      {
        id: 'townsfolk_taunt_1',
        file: 'vo_townsfolk_taunt_1.mp3',
        subtitle:
          'Townsfolk: Stay locked in the tower, Impaler! We know the horrors of Târgoviște!',
        durationMs: 4500,
      },
      {
        id: 'townsfolk_taunt_2',
        file: 'vo_townsfolk_taunt_2.mp3',
        subtitle:
          'Townsfolk: The Son of the Dragon walks loose! Bar the doors, he\'ll rule with iron!',
        durationMs: 5200,
      },
      {
        id: 'townsfolk_taunt_3',
        file: 'vo_townsfolk_taunt_3.mp3',
        subtitle:
          'Townsfolk: Exile was mercy, Voivode! Pay us with your tales or stay behind bars!',
        durationMs: 5900,
      },
    ],
  },
  townsfolk_multiball_chaos: {
    speaker: 'townsfolk',
    category: 'multiball',
    priority: 2,
    cooldownMs: 10000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'townsfolk_multiball_chaos_1',
        file: 'vo_townsfolk_multiball_chaos_1.mp3',
        subtitle:
          'Townsfolk: The Dragon\'s heir has broken free! Ring every bell in the citadel!',
        durationMs: 4800,
      },
      {
        id: 'townsfolk_multiball_chaos_2',
        file: 'vo_townsfolk_multiball_chaos_2.mp3',
        subtitle:
          'Townsfolk: He\'s everywhere! Drive the Impaler back to the Clock Tower!',
        durationMs: 3700,
      },
    ],
  },
  townsfolk_near_drain: {
    speaker: 'townsfolk',
    category: 'near_drain',
    priority: 2,
    cooldownMs: 9000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'townsfolk_near_drain_1',
        file: 'vo_townsfolk_near_drain_1.mp3',
        subtitle:
          'Townsfolk: Trap the Voivode at the gate! His iron rule ends tonight!',
        durationMs: 4000,
      },
      {
        id: 'townsfolk_near_drain_2',
        file: 'vo_townsfolk_near_drain_2.mp3',
        subtitle:
          'Townsfolk: Back to your cell, Vlad Țepeș! No mercy for the Impaler!',
        durationMs: 4700,
      },
    ],
  },

  // === SECOND-HALF HISTORICAL ACTS (BALL 2 CONFINEMENT & BALL 3 ESCAPE / THIRD REIGN) ===
  vlad_ball2_confinement: {
    speaker: 'vlad',
    category: 'ball_act',
    priority: 3,
    cooldownMs: 2000,
    repeatable: false,
    interruptSamePriority: true,
    variants: [
      {
        id: 'vlad_ball2_confinement',
        file: 'vo_vlad_ball2_confinement.mp3',
        subtitle:
          'Vlad Țepeș: Twelve winters in Hungarian custody at Visegrád... While my enemies print lies in Nuremberg, I sharpen my resolve!',
        durationMs: 12800,
      },
    ],
  },
  townsfolk_ball2_confinement: {
    speaker: 'townsfolk',
    category: 'ball_act',
    priority: 2,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'townsfolk_ball2_confinement',
        file: 'vo_townsfolk_ball2_confinement.mp3',
        subtitle:
          'Townsfolk: They say the Voivode is locked in Visegrád, yet his shadow still haunts Sighișoara! Guard the silver stake!',
        durationMs: 6800,
      },
    ],
  },
  vlad_ball3_escape: {
    speaker: 'vlad',
    category: 'ball_act',
    priority: 3,
    cooldownMs: 2000,
    repeatable: false,
    interruptSamePriority: true,
    variants: [
      {
        id: 'vlad_ball3_escape',
        file: 'vo_vlad_ball3_escape.mp3',
        subtitle:
          'Vlad Țepeș: The chains are broken! 1476, my third reign begins! Wallachia will answer the Dragon once more!',
        durationMs: 12000,
      },
    ],
  },
  townsfolk_ball3_panic: {
    speaker: 'townsfolk',
    category: 'ball_act',
    priority: 2,
    cooldownMs: 2000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'townsfolk_ball3_panic',
        file: 'vo_townsfolk_ball3_panic.mp3',
        subtitle:
          'Townsfolk: He rides out of exile with Moldavian banners! Secure the silver stake and bar the citadel gates!',
        durationMs: 7100,
      },
    ],
  },
  historian_late_tension: {
    speaker: 'historian',
    category: 'ball_act',
    priority: 2,
    cooldownMs: 4000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'historian_late_tension',
        file: 'vo_historian_late_tension.mp3',
        subtitle:
          'Historian: Final reign, 1476: Vlad reclaimed Wallachia for mere weeks before his final battle, yet his legend outlived every rival king.',
        durationMs: 11100,
      },
    ],
  },

  // === BALL 2 & BALL 3 TIMED FEATURES & STORY COMBOS ===
  nuremberg_frenzy: {
    speaker: 'printer',
    category: 'mode3',
    priority: 3,
    cooldownMs: 2500,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'nuremberg_frenzy',
        file: 'vo_nuremberg_frenzy.mp3',
        subtitle:
          'German Printer: The Nuremberg presses roar through the night! Fresh woodcuts of the Voivode flood every tavern from Vienna to Rome!',
        durationMs: 7300,
      },
    ],
  },
  visegrad_escape: {
    speaker: 'vlad',
    category: 'ball_act',
    priority: 3,
    cooldownMs: 2500,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'visegrad_escape',
        file: 'vo_visegrad_escape.mp3',
        subtitle:
          'Vlad Țepeș: Twelve winters behind Visegrad stone cannot cage the Dragon! Every forged seal will answer to my blade!',
        durationMs: 12700,
      },
    ],
  },
  wallachian_campaign: {
    speaker: 'stephen',
    category: 'multiball',
    priority: 3,
    cooldownMs: 2500,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'wallachian_campaign',
        file: 'vo_wallachian_campaign.mp3',
        subtitle:
          'Prince Stephen III of Moldavia: Sound the war drums! Moldavian and Wallachian banners ride together in 1476 to reclaim the throne!',
        durationMs: 8900,
      },
    ],
  },
  third_reign_combo: {
    speaker: 'vlad',
    category: 'ball_act',
    priority: 3,
    cooldownMs: 2500,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'third_reign_combo',
        file: 'vo_third_reign_combo.mp3',
        subtitle:
          'Vlad Țepeș: The Third Reign is won! Wallachia remembers its true Voivode, and history shall never silence my name!',
        durationMs: 11700,
      },
    ],
  },

  // === SILVER STAKE OBJECTIVE ===
  townsfolk_silver_stake: {
    speaker: 'townsfolk',
    category: 'stake',
    priority: 3,
    cooldownMs: 2500,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'townsfolk_silver_stake',
        file: 'vo_townsfolk_silver_stake.mp3',
        subtitle:
          'Town Watch: The silver stake is secured! Sighișoara stands ready, let the Voivode face our watch!',
        durationMs: 7900,
      },
    ],
  },
  vlad_silver_stake: {
    speaker: 'vlad',
    category: 'stake',
    priority: 2,
    cooldownMs: 2500,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'vlad_silver_stake',
        file: 'vo_vlad_silver_stake.mp3',
        subtitle:
          'Vlad Țepeș: A silver stake? Superstition born of Saxon ink! Steel and iron, not folklore, built my throne!',
        durationMs: 12700,
      },
    ],
  },

  // === JACKPOT & SUPER JACKPOT ANNOUNCER ===
  narrator_jackpot: {
    speaker: 'narrator',
    category: 'jackpot',
    priority: 3,
    cooldownMs: 3200,
    repeatable: true,
    interruptSamePriority: true,
    variants: [
      {
        id: 'narrator_jackpot',
        file: 'vo_narrator_jackpot.mp3',
        subtitle: 'Announcer: JACKPOT! The Dragon\'s chronicle blazes across the citadel!',
        durationMs: 5400,
      },
    ],
  },
  narrator_super_jackpot: {
    speaker: 'narrator',
    category: 'jackpot',
    priority: 3,
    cooldownMs: 3200,
    repeatable: true,
    interruptSamePriority: true,
    variants: [
      {
        id: 'narrator_super_jackpot',
        file: 'vo_narrator_super_jackpot.mp3',
        subtitle: 'Announcer: SUPER JACKPOT! Vlad Țepeș shatters the siege!',
        durationMs: 5400,
      },
    ],
  },

  // === WIZARD MODE LATE-GAME ECHO ===
  vlad_wizard_late: {
    speaker: 'vlad',
    category: 'wizard',
    priority: 2,
    cooldownMs: 4000,
    repeatable: false,
    allowQueue: true,
    variants: [
      {
        id: 'vlad_wizard_late',
        file: 'vo_vlad_wizard_late.mp3',
        subtitle:
          'Vlad Țepeș: Four centuries later, my name still echoes through every shadowed hall of Whitby and Transylvania!',
        durationMs: 11200,
      },
    ],
  },

  // === EVERYDAY SIGHISOARA & BRASOV TOWNSFOLK WITNESSES (STRICTLY NON-REPEATING) ===
  townsfolk_witness: {
    speaker: 'townsfolk',
    category: 'witness',
    priority: 1,
    cooldownMs: 14000,
    repeatable: false,
    allowQueue: false,
    variants: [
      {
        id: 'witness_vendor_storm',
        file: 'vo_witness_vendor_storm.mp3',
        subtitle:
          'Market Vendor: Pack up the apples! That lightning over the Clock Tower means trouble.',
        durationMs: 3800,
      },
      {
        id: 'witness_baker_bells',
        file: 'vo_witness_baker_bells.mp3',
        subtitle:
          'Town Baker: Hear those Clock Tower bells? Nobody rings them at this hour unless something broke loose.',
        durationMs: 6200,
      },
      {
        id: 'witness_brasov_pamphlet',
        file: 'vo_witness_brasov_pamphlet.mp3',
        subtitle:
          'Brasov Stallkeeper: Another broadsheet from Brasov! Every week the printers make the stories twice as wild.',
        durationMs: 6450,
      },
      {
        id: 'witness_watchman_gate',
        file: 'vo_witness_watchman_gate.mp3',
        subtitle:
          'Night Watchman: Keep your lanterns up by the lower gate. The cobblestones are slick from this storm.',
        durationMs: 5750,
      },
      {
        id: 'witness_neighbor_rumor',
        file: 'vo_witness_neighbor_rumor.mp3',
        subtitle:
          'Town Neighbor: Did you hear the rumor from the square? Folk say Vlad rode past the river road.',
        durationMs: 6200,
      },
      {
        id: 'witness_smith_banners',
        file: 'vo_witness_smith_banners.mp3',
        subtitle:
          'Blacksmith Apprentice: Look up at the citadel wall! The storm lit up the whole street like noon.',
        durationMs: 5250,
      },
      {
        id: 'witness_innkeeper_pamphlet',
        file: 'vo_witness_innkeeper_pamphlet.mp3',
        subtitle:
          'Tavern Innkeeper: Half my tavern is arguing over those printed sheets, and the other half locked their shutters.',
        durationMs: 5850,
      },
      {
        id: 'witness_weaver_bells',
        file: 'vo_witness_weaver_bells.mp3',
        subtitle:
          'Town Weaver: Come inside from the well! When the tower chimes like that, it is best to stay indoors.',
        durationMs: 4950,
      },
    ],
  },
};

function shuffleInPlace<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

interface QueuedVoice {
  key: VoiceKey;
  priority: 1 | 2 | 3;
  expiresAt: number;
  fromSequence?: boolean;
}

export class AudioManager {
  private bgm: Howl | null = null;
  private sfx = new Map<SfxKey, Howl>();
  private sfxBaseVol = new Map<SfxKey, number>();
  private voiceHowls = new Map<string, Howl>(); // keyed by variant.id
  private unlocked = false;
  private muted = false;

  private activeVoice: Howl | null = null;
  private activeVoiceKey: VoiceKey | null = null;
  private activeVoicePriority = 0;
  private activeVoiceToken = 0;
  private activeUntilMs = 0;
  private lastVoiceEndTime = 0;
  private voiceQueue: QueuedVoice[] = [];
  private queueReadyAt = 0;

  private voiceLastPlayed = new Map<VoiceKey, number>();
  private categoryLastPlayed = new Map<VoiceCategory, number>();

  // Strict non-repeating shuffle-bag state (persists across Play Again within a session)
  private shuffleBags = new Map<VoiceKey, VoiceVariant[]>();
  private lastVariantByKey = new Map<VoiceKey, string>();
  private playedNonRepeatingVariants = new Set<string>();
  private playedAllVariants = new Set<string>();

  private onSubtitle?: (text: string, durationMs: number, speaker: VoiceSpeaker) => void;

  // Procedural Romanian lăutărească Romani music (violin, cimbalom, accordion)
  private romaniTimerId: number | null = null;
  private romaniMasterGain: GainNode | null = null;
  private romaniEndsAt = 0;

  public lastVoiceKey: VoiceKey | null = null;
  public lastVoiceVariantId: string | null = null;
  public voiceTriggerCount = 0;

  constructor(onSubtitle?: (text: string, durationMs: number, speaker: VoiceSpeaker) => void) {
    this.onSubtitle = onSubtitle;
    this.initShuffleBags();
    this.initHowls();
  }

  private initShuffleBags(): void {
    (Object.keys(VOICE_CONFIGS) as VoiceKey[]).forEach((key) => {
      const cfg = VOICE_CONFIGS[key];
      const bag = shuffleInPlace([...cfg.variants]);
      this.shuffleBags.set(key, bag);
    });
  }

  private hasAvailableVariant(key: VoiceKey): boolean {
    const cfg = VOICE_CONFIGS[key];
    if (!cfg || cfg.variants.length === 0) return false;
    if (cfg.repeatable) return true;
    const bag = this.shuffleBags.get(key);
    return Boolean(bag && bag.length > 0);
  }

  private drawNextVariant(key: VoiceKey): VoiceVariant | null {
    const cfg = VOICE_CONFIGS[key];
    if (!cfg || cfg.variants.length === 0) return null;

    let bag = this.shuffleBags.get(key);
    if (!bag) {
      bag = [];
      this.shuffleBags.set(key, bag);
    }

    if (bag.length === 0) {
      if (!cfg.repeatable) {
        return null;
      }
      const fresh = shuffleInPlace([...cfg.variants]);
      const prevId = this.lastVariantByKey.get(key);
      if (fresh.length > 1 && prevId && fresh[fresh.length - 1].id === prevId) {
        const swapIdx = Math.floor(Math.random() * (fresh.length - 1));
        const tmp = fresh[fresh.length - 1];
        fresh[fresh.length - 1] = fresh[swapIdx];
        fresh[swapIdx] = tmp;
      }
      bag.push(...fresh);
    }

    const variant = bag.pop() ?? null;
    if (variant) {
      this.lastVariantByKey.set(key, variant.id);
      this.playedAllVariants.add(variant.id);
      if (!cfg.repeatable) {
        this.playedNonRepeatingVariants.add(variant.id);
      }
    }
    return variant;
  }

  private initHowls(): void {
    this.bgm = new Howl({
      src: ['assets/audio/bgm_sighisoara.mp3'],
      loop: true,
      volume: 0.34,
      preload: true,
    });

    const sfxMap: Record<SfxKey, { file: string; vol: number }> = {
      flipper: { file: 'sfx_flipper.wav', vol: 0.65 },
      bumper: { file: 'sfx_bumper.wav', vol: 0.72 },
      brasov_bumper: { file: 'sfx_brasov_bumper.wav', vol: 0.80 },
      slingshot: { file: 'sfx_slingshot.wav', vol: 0.62 },
      ramp: { file: 'sfx_ramp.wav', vol: 0.75 },
      plunger: { file: 'sfx_plunger.wav', vol: 0.72 },
      thunder: { file: 'sfx_thunder.wav', vol: 0.80 },
      war_drums_chains: { file: 'sfx_war_drums_chains.wav', vol: 0.88 },
      wizard_library: { file: 'sfx_wizard_library.wav', vol: 0.82 },
      press_slam: { file: 'sfx_press_slam.wav', vol: 0.86 },
      amulet: { file: 'sfx_amulet.wav', vol: 0.72 },
      raven: { file: 'sfx_raven.wav', vol: 0.78 },
      raven_caw: { file: 'sfx_raven_caw.wav', vol: 0.86 },
      raven_wings: { file: 'sfx_raven_wings.wav', vol: 0.78 },
      raven_drop: { file: 'sfx_raven_drop.wav', vol: 0.82 },
      skillshot: { file: 'sfx_skillshot.wav', vol: 0.86 },
      cave: { file: 'sfx_cave.wav', vol: 0.78 },
      target: { file: 'sfx_target.wav', vol: 0.65 },
      word_bonus: { file: 'sfx_word_bonus.wav', vol: 0.84 },
      drain: { file: 'sfx_drain.wav', vol: 0.72 },
    };

    (Object.keys(sfxMap) as SfxKey[]).forEach((k) => {
      const cfg = sfxMap[k];
      this.sfxBaseVol.set(k, cfg.vol);
      this.sfx.set(
        k,
        new Howl({
          src: [`assets/audio/${cfg.file}`],
          volume: cfg.vol,
          preload: true,
        })
      );
    });

    (Object.keys(VOICE_CONFIGS) as VoiceKey[]).forEach((vk) => {
      for (const variant of VOICE_CONFIGS[vk].variants) {
        this.voiceHowls.set(
          variant.id,
          new Howl({
            src: [`assets/audio/${variant.file}`],
            volume: 0.95,
            preload: true,
          })
        );
      }
    });
  }

  public unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      if (Howler.ctx && Howler.ctx.state === 'suspended') {
        void Howler.ctx.resume();
      }
      if (this.bgm && !this.bgm.playing() && !this.muted) {
        this.bgm.play();
      }
    } catch {
      // Ignore autoplay errors in headless contexts
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    Howler.mute(this.muted);
    if (this.romaniMasterGain && Howler.ctx) {
      this.romaniMasterGain.gain.setTargetAtTime(this.muted ? 0 : 0.38, Howler.ctx.currentTime, 0.04);
    }
    if (!this.muted && this.unlocked && this.bgm && !this.bgm.playing()) {
      this.bgm.play();
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isRomaniMusicPlaying(): boolean {
    return this.romaniTimerId !== null && performance.now() < this.romaniEndsAt;
  }

  public stopRomaniMusic(): void {
    if (this.romaniTimerId !== null) {
      window.clearInterval(this.romaniTimerId);
      this.romaniTimerId = null;
    }
    this.romaniEndsAt = 0;
    if (this.romaniMasterGain && Howler.ctx) {
      try {
        const now = Howler.ctx.currentTime;
        this.romaniMasterGain.gain.cancelScheduledValues(now);
        this.romaniMasterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // Ignore teardown errors
      }
      this.romaniMasterGain = null;
    }
    if (this.bgm && !this.muted && !this.isSpeaking(performance.now())) {
      this.bgm.fade(this.bgm.volume(), 0.34, 480);
    }
  }

  /**
   * Synthesizes a lively Romanian lăutărească-style violin, cimbalom, and accordion dance cue
   * in the Carpathian D Hijaz (Romani minor) scale on the shared Howler WebAudio context.
   */
  public playRomaniMusic(durationSec = 16): void {
    this.stopRomaniMusic();
    if (!this.unlocked) return;

    const ctx = Howler.ctx;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const master = ctx.createGain();
    master.gain.setValueAtTime(this.muted ? 0 : 0.38, ctx.currentTime);
    master.connect(ctx.destination);
    this.romaniMasterGain = master;
    this.romaniEndsAt = performance.now() + durationSec * 1000;

    // Duck ambient Sighisoara BGM while Carpathian Revelry plays
    if (this.bgm && !this.muted) {
      this.bgm.fade(this.bgm.volume(), 0.11, 240);
    }

    // D Hijaz / Romanian Romani Minor frequencies (Hz)
    const NOTE: Record<string, number> = {
      D2: 73.42,
      G2: 98.0,
      A2: 110.0,
      D3: 146.83,
      Eb3: 155.56,
      Fs3: 185.0,
      G3: 196.0,
      A3: 220.0,
      Bb3: 233.08,
      Cs4: 277.18,
      D4: 293.66,
      Eb4: 311.13,
      Fs4: 369.99,
      G4: 392.0,
      A4: 440.0,
      Bb4: 466.16,
      Cs5: 554.37,
      D5: 587.33,
      Eb5: 622.25,
      Fs5: 739.99,
      G5: 783.99,
      A5: 880.0,
    };

    // 32-step (2-bar at 16th-note resolution) lively lăutărească fiddle phrase (null = rest/sustain)
    const fiddlePhrase: Array<{ n: string | null; dur: number; ornament?: boolean }> = [
      { n: 'D5', dur: 2 }, { n: null, dur: 1 }, { n: 'Eb5', dur: 1, ornament: true },
      { n: 'Fs5', dur: 2 }, { n: 'G5', dur: 1 }, { n: 'Fs5', dur: 1 },
      { n: 'Eb5', dur: 2 }, { n: 'D5', dur: 1 }, { n: 'Cs5', dur: 1 },
      { n: 'D5', dur: 2 }, { n: 'A4', dur: 2 },
      { n: 'Bb4', dur: 1 }, { n: 'A4', dur: 1 }, { n: 'G4', dur: 1 }, { n: 'Fs4', dur: 1 },
      { n: 'G4', dur: 2 }, { n: 'A4', dur: 1, ornament: true }, { n: 'Bb4', dur: 1 },
      { n: 'A4', dur: 2 }, { n: 'G4', dur: 1 }, { n: 'Fs4', dur: 1 },
      { n: 'Eb4', dur: 2 }, { n: 'D4', dur: 2 },
    ];

    const cimbalomArps: string[][] = [
      ['D4', 'Fs4', 'A4', 'D5'],
      ['G4', 'Bb4', 'D5', 'G5'],
      ['A3', 'Cs4', 'G4', 'A4'],
      ['D4', 'Fs4', 'A4', 'D5'],
    ];

    const accordionChords: Array<{ bass: string; triad: string[] }> = [
      { bass: 'D2', triad: ['D3', 'Fs3', 'A3'] },
      { bass: 'A2', triad: ['D3', 'Fs3', 'A3'] },
      { bass: 'G2', triad: ['G3', 'Bb3', 'D4'] },
      { bass: 'A2', triad: ['A3', 'Cs4', 'G4'] },
    ];

    const playViolin = (freq: number, startTime: number, durSec: number, ornament = false) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(ornament ? freq * 1.06 : freq, startTime);
      osc2.frequency.setValueAtTime(ornament ? freq * 1.06 : freq, startTime);
      if (ornament) {
        osc1.frequency.exponentialRampToValueAtTime(freq, startTime + 0.045);
        osc2.frequency.exponentialRampToValueAtTime(freq, startTime + 0.045);
      }

      // Expressive fiddle vibrato
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(6.2, startTime);
      lfoGain.gain.setValueAtTime(freq * 0.012, startTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);

      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(2600, freq * 2.1), startTime);
      bp.Q.setValueAtTime(1.4, startTime);

      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(0.24, startTime + 0.028);
      g.gain.setValueAtTime(0.20, startTime + Math.max(0.04, durSec * 0.72));
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + durSec + 0.04);

      osc1.connect(bp);
      osc2.connect(bp);
      bp.connect(g);
      g.connect(master);

      osc1.start(startTime);
      osc2.start(startTime);
      lfo.start(startTime);
      const endT = startTime + durSec + 0.06;
      osc1.stop(endT);
      osc2.stop(endT);
      lfo.stop(endT);
    };

    const playCimbalom = (freq: number, startTime: number) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      const og = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2.98, startTime);

      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(0.16, startTime + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.28);

      og.gain.setValueAtTime(0.0001, startTime);
      og.gain.linearRampToValueAtTime(0.06, startTime + 0.004);
      og.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);

      osc.connect(g);
      overtone.connect(og);
      og.connect(g);
      g.connect(master);

      osc.start(startTime);
      overtone.start(startTime);
      osc.stop(startTime + 0.30);
      overtone.stop(startTime + 0.16);
    };

    const playAccordionBassOrChord = (isBass: boolean, chordIdx: number, startTime: number) => {
      const ch = accordionChords[chordIdx % accordionChords.length];
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isBass ? 420 : 1250, startTime);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, startTime);
      g.gain.linearRampToValueAtTime(isBass ? 0.24 : 0.11, startTime + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + (isBass ? 0.19 : 0.14));
      lp.connect(g);
      g.connect(master);

      const notes = isBass ? [ch.bass] : ch.triad;
      for (const n of notes) {
        const osc = ctx.createOscillator();
        osc.type = isBass ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(NOTE[n] ?? 146.83, startTime);
        osc.connect(lp);
        osc.start(startTime);
        osc.stop(startTime + 0.22);
      }
    };

    // 144 BPM -> 16th note = 0.104s
    const stepMs = 104;
    const stepSec = stepMs / 1000;
    let step = 0;

    const tick = () => {
      if (performance.now() >= this.romaniEndsAt) {
        this.stopRomaniMusic();
        return;
      }
      if (this.muted || !this.romaniMasterGain) return;
      const t0 = ctx.currentTime + 0.015;
      const barPos = step % 24;
      const phraseItem = fiddlePhrase[barPos];
      const chordIdx = Math.floor((step % 32) / 8);

      // Lead violin melody
      if (phraseItem && phraseItem.n && NOTE[phraseItem.n]) {
        // Alternate an octave flair on the second pass for celebratory energy
        const passBoost = Math.floor(step / 48) % 2 === 1 && step % 8 === 0 ? 1.0 : 1.0;
        playViolin(
          NOTE[phraseItem.n] * passBoost,
          t0,
          phraseItem.dur * stepSec * 0.96,
          Boolean(phraseItem.ornament)
        );
      }

      // Sparkling cimbalom hammered-dulcimer arpeggio on every 8th note
      if (step % 2 === 0) {
        const arp = cimbalomArps[chordIdx % cimbalomArps.length];
        const arpNote = arp[(step / 2) % arp.length];
        if (NOTE[arpNote]) {
          playCimbalom(NOTE[arpNote], t0);
        }
      }

      // Oom-pah accordion bass on quarter beats, chord chop on off-beats
      if (step % 4 === 0) {
        playAccordionBassOrChord(true, chordIdx, t0);
      } else if (step % 4 === 2) {
        playAccordionBassOrChord(false, chordIdx, t0);
      }

      step += 1;
    };

    tick();
    this.romaniTimerId = window.setInterval(tick, stepMs);
  }

  public getPlayedNonRepeatingVoices(): string[] {
    return Array.from(this.playedNonRepeatingVariants);
  }

  public getPlayedAllVoiceVariants(): string[] {
    return Array.from(this.playedAllVariants);
  }

  public resetVoiceState(): void {
    this.stopRomaniMusic();
    if (this.activeVoice && this.activeVoice.playing()) {
      this.activeVoice.stop();
    }
    this.activeVoice = null;
    this.activeVoiceKey = null;
    this.activeVoicePriority = 0;
    this.activeUntilMs = 0;
    this.voiceQueue = [];
    this.queueReadyAt = 0;
    this.lastVoiceEndTime = 0;
    this.voiceLastPlayed.clear();
    this.categoryLastPlayed.clear();
    // Note: shuffleBags & playedNonRepeatingVariants intentionally persist across the session
    // so story voiceover lines never repeat once heard.
    if (this.bgm && !this.muted) {
      this.bgm.fade(this.bgm.volume(), 0.34, 240);
    }
  }

  public playSfx(key: SfxKey, rateJitter = 0.06, volumeScale = 1.0): void {
    if (!this.unlocked || this.muted) return;
    const h = this.sfx.get(key);
    if (!h) return;
    const id = h.play();
    const baseVol = this.sfxBaseVol.get(key) ?? 0.72;
    h.volume(Math.max(0, Math.min(1, baseVol * volumeScale)), id);
    if (rateJitter > 0) {
      h.rate(1.0 + (Math.random() * 2 - 1) * rateJitter, id);
    }
  }

  public update(): void {
    const now = performance.now();

    // Release active voice lock when playback or fallback timer finishes
    const audioStillPlaying = Boolean(this.activeVoice && this.activeVoice.playing());
    if (this.activeVoiceKey && !audioStillPlaying && now >= this.activeUntilMs) {
      this.finishActiveVoice(now);
    }

    // Flush next queued voice once active line finishes and brief breath pause elapses
    while (this.voiceQueue.length > 0 && !this.isSpeaking(now) && now >= this.queueReadyAt) {
      const next = this.voiceQueue.shift()!;
      if (now <= next.expiresAt && this.hasAvailableVariant(next.key)) {
        const played = this.playVoice(next.key, {
          bypassQueue: true,
          bypassCooldown: Boolean(next.fromSequence),
        });
        if (played) break;
      }
    }
  }

  private isSpeaking(now: number): boolean {
    if (this.activeVoice && this.activeVoice.playing()) return true;
    return this.activeVoiceKey !== null && now < this.activeUntilMs;
  }

  private finishActiveVoice(now: number): void {
    this.activeVoice = null;
    this.activeVoiceKey = null;
    this.activeVoicePriority = 0;
    this.activeUntilMs = 0;
    this.lastVoiceEndTime = now;
    this.queueReadyAt = now + 280;
    if (this.bgm && !this.muted && this.voiceQueue.length === 0) {
      this.bgm.fade(this.bgm.volume(), this.isRomaniMusicPlaying() ? 0.11 : 0.34, 420);
    }
  }

  /**
   * Play a multi-speaker historical dialogue exchange sequentially without repeating any line.
   */
  public playVoiceSequence(keys: VoiceKey[], interrupt = false): boolean {
    const available = keys.filter(
      (k) =>
        this.hasAvailableVariant(k) &&
        this.activeVoiceKey !== k &&
        !this.voiceQueue.some((q) => q.key === k)
    );
    if (available.length === 0) return false;

    const now = performance.now();
    if (interrupt) {
      if (this.activeVoice && this.activeVoice.playing()) {
        this.activeVoice.stop();
      }
      this.activeVoice = null;
      this.activeVoiceKey = null;
      this.activeVoicePriority = 0;
      this.activeUntilMs = 0;
      this.voiceQueue = [];
    }

    let accumWaitMs = this.isSpeaking(now) ? Math.max(0, this.activeUntilMs - now) : 0;
    let startedFirst = false;

    for (let i = 0; i < available.length; i++) {
      const key = available[i];
      const cfg = VOICE_CONFIGS[key];
      const estDur = cfg.variants[0]?.durationMs ?? 6000;

      if (i === 0 && !this.isSpeaking(now)) {
        startedFirst = this.playVoice(key, { bypassQueue: true, bypassCooldown: true });
        accumWaitMs += estDur + 400;
      } else {
        this.voiceQueue.push({
          key,
          priority: cfg.priority,
          expiresAt: now + accumWaitMs + 25000,
          fromSequence: true,
        });
        accumWaitMs += estDur + 400;
      }
    }

    return startedFirst || this.voiceQueue.length > 0;
  }

  public playVoice(
    key: VoiceKey,
    opts?: { bypassQueue?: boolean; queueOnly?: boolean; bypassCooldown?: boolean }
  ): boolean {
    const cfg = VOICE_CONFIGS[key];
    if (!cfg) return false;

    // Strictly non-repeating story cues stop once every variant has been heard
    if (!this.hasAvailableVariant(key)) {
      return false;
    }

    const now = performance.now();

    // Clean up expired active voice before evaluating
    if (this.activeVoiceKey && !(this.activeVoice && this.activeVoice.playing()) && now >= this.activeUntilMs) {
      this.finishActiveVoice(now);
    }

    const speaking = this.isSpeaking(now);

    if (!opts?.bypassCooldown) {
      // Per-line cooldown
      const lastThis = this.voiceLastPlayed.get(key) ?? -Infinity;
      if (now - lastThis < cfg.cooldownMs) {
        return false;
      }

      // Per-category cooldown (except critical priority 3 overrides)
      const lastCat = this.categoryLastPlayed.get(cfg.category) ?? -Infinity;
      const catCooldown = CATEGORY_COOLDOWN_MS[cfg.category];
      if (cfg.priority < 3 && now - lastCat < catCooldown) {
        return false;
      }
    }

    // If a voice is currently playing, decide whether to interrupt, queue, or drop
    if (speaking) {
      const canInterrupt =
        !opts?.queueOnly &&
        (cfg.priority > this.activeVoicePriority ||
          (cfg.priority === this.activeVoicePriority &&
            Boolean(cfg.interruptSamePriority) &&
            this.activeVoiceKey !== key));

      if (canInterrupt) {
        if (this.activeVoice && this.activeVoice.playing()) {
          this.activeVoice.stop();
        }
        this.voiceQueue = this.voiceQueue.filter((q) => q.priority >= cfg.priority);
        this.activeVoice = null;
        this.activeVoiceKey = null;
        this.activeVoicePriority = 0;
        this.activeUntilMs = 0;
      } else if (cfg.allowQueue && !opts?.bypassQueue) {
        if (this.voiceQueue.length < 5 && !this.voiceQueue.some((q) => q.key === key)) {
          const waitBudget = cfg.priority === 3 ? 8500 : 5500;
          this.voiceQueue.push({
            key,
            priority: cfg.priority,
            expiresAt: Math.max(now + 8000, this.activeUntilMs + waitBudget),
          });
        }
        return false;
      } else {
        return false;
      }
    } else if (!opts?.bypassQueue) {
      const silenceGapMs = cfg.priority === 3 ? 0 : cfg.priority === 2 ? 500 : 1600;
      if (this.lastVoiceEndTime > 0 && now - this.lastVoiceEndTime < silenceGapMs) {
        if (cfg.allowQueue && this.voiceQueue.length < 5 && !this.voiceQueue.some((q) => q.key === key)) {
          this.voiceQueue.push({
            key,
            priority: cfg.priority,
            expiresAt: now + 5000,
          });
          this.queueReadyAt = this.lastVoiceEndTime + silenceGapMs;
        }
        return false;
      }
    }

    // Draw from the cue's shuffle-bag ONLY once playback is actually committed
    const variant = this.drawNextVariant(key);
    if (!variant) return false;

    this.voiceLastPlayed.set(key, now);
    this.categoryLastPlayed.set(cfg.category, now);
    this.activeVoiceKey = key;
    this.activeVoicePriority = cfg.priority;
    this.activeUntilMs = now + variant.durationMs;
    this.lastVoiceKey = key;
    this.lastVoiceVariantId = variant.id;
    this.voiceTriggerCount += 1;
    const token = ++this.activeVoiceToken;

    if (this.onSubtitle) {
      this.onSubtitle(variant.subtitle, variant.durationMs, cfg.speaker);
    }

    if (!this.unlocked || this.muted) {
      return true;
    }

    const h = this.voiceHowls.get(variant.id);
    if (!h) return true;

    this.activeVoice = h;
    if (this.bgm) this.bgm.fade(this.bgm.volume(), 0.14, 180);
    h.once('end', () => {
      if (this.activeVoiceToken === token) {
        this.finishActiveVoice(performance.now());
      }
    });
    h.play();
    return true;
  }
}
