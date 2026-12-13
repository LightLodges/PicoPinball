import { HapticPattern } from './types';

interface HapticPreset {
  vibrate: number | number[];
  duration: number;
  weak: number;
  strong: number;
  priority: number;
  cooldownMs: number;
}

const HAPTIC_PRESETS: Record<HapticPattern, HapticPreset> = {
  flipper_press: {
    vibrate: 8,
    duration: 28,
    weak: 0.2,
    strong: 0.06,
    priority: 1,
    cooldownMs: 35,
  },
  flipper_hit: {
    vibrate: 14,
    duration: 46,
    weak: 0.5,
    strong: 0.28,
    priority: 2,
    cooldownMs: 35,
  },
  bumper: {
    vibrate: 18,
    duration: 58,
    weak: 0.62,
    strong: 0.45,
    priority: 2,
    cooldownMs: 30,
  },
  slingshot: {
    vibrate: [12, 16, 12],
    duration: 52,
    weak: 0.56,
    strong: 0.36,
    priority: 2,
    cooldownMs: 35,
  },
  drop_target: {
    vibrate: 16,
    duration: 50,
    weak: 0.52,
    strong: 0.34,
    priority: 2,
    cooldownMs: 30,
  },
  nudge: {
    vibrate: 24,
    duration: 68,
    weak: 0.45,
    strong: 0.65,
    priority: 3,
    cooldownMs: 90,
  },
  ramp: {
    vibrate: [18, 22, 28],
    duration: 95,
    weak: 0.68,
    strong: 0.52,
    priority: 3,
    cooldownMs: 80,
  },
  skill_shot: {
    vibrate: [24, 28, 44],
    duration: 140,
    weak: 0.82,
    strong: 0.72,
    priority: 4,
    cooldownMs: 120,
  },
  jackpot: {
    vibrate: [32, 26, 48, 26, 68],
    duration: 210,
    weak: 0.92,
    strong: 0.88,
    priority: 5,
    cooldownMs: 120,
  },
  multiball: {
    vibrate: [45, 35, 75, 35, 95],
    duration: 280,
    weak: 1.0,
    strong: 1.0,
    priority: 5,
    cooldownMs: 150,
  },
};

type GamepadWithHaptics = Gamepad & {
  vibrationActuator?: {
    playEffect?: (
      type: string,
      params: {
        startDelay?: number;
        duration: number;
        weakMagnitude?: number;
        strongMagnitude?: number;
      }
    ) => Promise<string> | void;
  };
  hapticActuators?: Array<{
    pulse?: (value: number, duration: number) => Promise<boolean> | void;
  }>;
};

/**
 * Safely triggers browser vibration and hardware Gamepad rumble pulses.
 * Never throws or logs console interventions on unsupported browsers or before user activation.
 */
export class PinballHaptics {
  private unlocked = false;
  private lastTriggerMs = 0;
  private lastPriority = 0;

  public unlock(): void {
    this.unlocked = true;
  }

  public trigger(pattern: HapticPattern, intensity = 1.0): void {
    if (!this.unlocked) return;
    const preset = HAPTIC_PRESETS[pattern];
    if (!preset) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsed = now - this.lastTriggerMs;
    if (elapsed < preset.cooldownMs && preset.priority <= this.lastPriority) {
      return;
    }

    this.lastTriggerMs = now;
    this.lastPriority = preset.priority;

    const clamped = Math.max(0.2, Math.min(1.25, intensity));

    // 1. Mobile / Browser Vibration API (guarded against missing API or iframe restrictions)
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        const vib = Array.isArray(preset.vibrate)
          ? preset.vibrate.map((ms, idx) => (idx % 2 === 0 ? Math.max(6, Math.round(ms * clamped)) : ms))
          : Math.max(6, Math.round(preset.vibrate * clamped));
        navigator.vibrate(vib);
      }
    } catch {
      // Silently ignore when vibration is unsupported or blocked
    }

    // 2. Hardware Gamepad Dual-Rumble / Haptic Actuators
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        const pads = navigator.getGamepads();
        if (!pads) return;
        const weakMag = Math.min(1, preset.weak * clamped);
        const strongMag = Math.min(1, preset.strong * clamped);
        const duration = Math.max(20, Math.round(preset.duration * (0.75 + 0.25 * clamped)));

        for (let i = 0; i < pads.length; i++) {
          const pad = pads[i] as GamepadWithHaptics | null;
          if (!pad || !pad.connected) continue;

          if (pad.vibrationActuator && typeof pad.vibrationActuator.playEffect === 'function') {
            const res = pad.vibrationActuator.playEffect('dual-rumble', {
              startDelay: 0,
              duration,
              weakMagnitude: weakMag,
              strongMagnitude: strongMag,
            });
            if (res && typeof (res as Promise<string>).catch === 'function') {
              (res as Promise<string>).catch(() => {});
            }
          } else if (pad.hapticActuators && pad.hapticActuators[0] && typeof pad.hapticActuators[0].pulse === 'function') {
            const res = pad.hapticActuators[0].pulse(Math.max(weakMag, strongMag), duration);
            if (res && typeof (res as Promise<boolean>).catch === 'function') {
              (res as Promise<boolean>).catch(() => {});
            }
          }
        }
      }
    } catch {
      // Silently ignore when gamepad haptics are unavailable
    }
  }
}
