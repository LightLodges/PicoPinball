/** Shared runtime references (set once in index.ts, read by systems and UI). */
import type { Mesh, Object3D } from '@iwsdk/core';
import type { MachineRuntime } from './arcade/machine-types.js';
import type { RoomDynamics } from './arcade/room.js';
import type { PortalRuntime } from './arcade/portals.js';

export type Profile = { name: string; color: string };

export const arcade = {
  machines: [] as MachineRuntime[],
  room: null as RoomDynamics | null,
  portals: [] as PortalRuntime[],
  /** Glow animation for the wall logos. */
  brand: null as ((t: number) => void) | null,
  root: null as Object3D | null,
  jukeboxHit: null as Mesh | null,
  /** Pixels the pointer moved during the current/last press (to tell drags from clicks). */
  dragDistance: 0,
  /** Set while a game overlay is open. */
  playing: null as MachineRuntime | null,
  profile: { name: 'Guest', color: '#ff2fa8' } as Profile,
  multiplayer: false,
  roomName: 'lobby',
  touch: false,
};
