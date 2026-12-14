import { getVideoPresetById } from './config';
import { RemixConfig, VideoModeState } from './types';

export function createInitialVideoMode(): VideoModeState {
  return {
    active: false,
    presetId: 'analog_gears',
    promptText: '',
    style: 'gears',
    timeLeft: 0,
    duration: 10,
    cursorX: 0,
    scoreEarned: 0,
    nodes: [],
    gearAngle: 0,
    phase: 0,
  };
}

export function startVideoMode(vm: VideoModeState, remix: RemixConfig): void {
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
    const lane = ((i * 37) % 100) / 50 - 1; // deterministic spread -1..1
    const isGlitch = i % 5 === 3;
    vm.nodes.push({
      x: Math.max(-0.82, Math.min(0.82, lane * 0.85)),
      y: -0.15 - i * 0.22,
      kind: isGlitch ? 'glitch' : 'prism',
      hue: (i * 42) % 360,
      caught: false,
    });
  }
}

export function updateVideoMode(
  vm: VideoModeState,
  dt: number,
  leftPressed: boolean,
  rightPressed: boolean,
  onCatchPrism: (points: number) => void,
  onHitGlitch: () => void,
  onComplete: (totalScore: number) => void
): void {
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
      if (node.kind === 'prism') {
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
