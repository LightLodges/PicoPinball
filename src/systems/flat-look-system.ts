/**
 * Desktop / mobile first-person look: drag with mouse or finger to look around.
 * Yaw turns the player rig (so IWSDK locomotion walks where you face);
 * pitch tilts the camera. Inactive inside an XR session.
 */
import { createSystem, LocomotionSystem, VisibilityState } from '@iwsdk/core';
import { arcade } from '../ctx.js';

const EYE = 1.6;
const SENS = 0.0042;
const PITCH_MAX = 1.2;

export class FlatLookSystem extends createSystem({}) {
  pitch = -0.04;
  private active = -1;
  private lastX = 0;
  private lastY = 0;
  private startX = 0;
  private startY = 0;
  private keyTurn = 0;

  init(): void {
    const canvas = this.renderer.domElement as HTMLCanvasElement;
    canvas.style.touchAction = 'none';
    const flat = () => this.world.visibilityState.peek() === VisibilityState.NonImmersive;
    const down = (e: PointerEvent) => {
      if (!flat() || this.active !== -1) return;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      this.active = e.pointerId;
      this.lastX = this.startX = e.clientX;
      this.lastY = this.startY = e.clientY;
      arcade.dragDistance = 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== this.active) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      arcade.dragDistance = Math.max(arcade.dragDistance, Math.hypot(e.clientX - this.startX, e.clientY - this.startY));
      const s = e.pointerType === 'touch' ? SENS * 1.3 : SENS;
      this.player.rotateY(-dx * s);
      this.pitch = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, this.pitch - dy * s));
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === this.active) this.active = -1;
    };
    const keys = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const on = e.type === 'keydown';
      if (e.code === 'KeyQ') this.keyTurn = on ? 1 : this.keyTurn === 1 ? 0 : this.keyTurn;
      if (e.code === 'KeyR') this.keyTurn = on ? -1 : this.keyTurn === -1 ? 0 : this.keyTurn;
    };
    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', keys);
    window.addEventListener('keyup', keys);
    // No comfort vignette on a flat screen; keep IWSDK's vignette in the headset.
    this.cleanupFuncs.push(
      this.world.visibilityState.subscribe((v) => {
        const loco = this.world.getSystem(LocomotionSystem);
        if (loco) loco.config.comfortAssist.value = v === VisibilityState.NonImmersive ? 0 : 0.5;
      }),
      () => {
        canvas.removeEventListener('pointerdown', down);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        window.removeEventListener('keydown', keys);
        window.removeEventListener('keyup', keys);
      },
    );
  }

  update(dt: number): void {
    if (this.world.visibilityState.peek() !== VisibilityState.NonImmersive) return;
    if (this.keyTurn) this.player.rotateY(this.keyTurn * dt * 1.8);
    this.camera.position.set(0, EYE, 0);
    this.camera.rotation.set(this.pitch, 0, 0);
  }
}
