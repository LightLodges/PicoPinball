import type { Mesh, Object3D, Vector3 } from '@iwsdk/core';

export type MachineColors = { cabinet: string; trim: string; glow: string; accent: string };

export type MachineDef = {
  id: string;
  index: number;
  bay: string;
  kind: 'pinball' | 'upright';
  status: 'live' | 'coming-soon' | 'open';
  title: string;
  subtitle: string;
  url?: string;
  art?: { backglass?: string; playfield?: string; side?: string; topper?: string; inlay?: string; marquee?: string; screen?: string; screens?: string[]; logo?: string };
  colors: MachineColors;
  music?: string;
  /** Typography style for placeholder art. */
  style: 'pinball' | 'upright' | 'califa' | 'legacy' | 'town' | 'spectral' | 'design' | 'open';
};

export type MachineRuntime = {
  def: MachineDef;
  root: Object3D;
  hitTarget: Mesh;
  /** A small pad on the machine's START button that a fingertip can press (hand tracking). */
  pokeTarget?: Mesh;
  /** Local point above the machine for the hover label. */
  promptAnchor: Vector3;
  /** Local point on the floor where a player stands to play. */
  standPoint: Vector3;
  update(t: number, near: boolean, hovered: boolean): void;
};

const STYLE_BY_ID: Record<string, MachineDef['style']> = {
  califa: 'califa',
  'leader-legacy': 'legacy',
  'town-life': 'town',
  spectral: 'spectral',
  'design-elements': 'design',
};

export function normalizeMachine(raw: any, index: number): MachineDef {
  return {
    id: String(raw.id),
    index,
    bay: String(raw.bay ?? ''),
    kind: raw.kind === 'upright' ? 'upright' : 'pinball',
    status: raw.status === 'live' || raw.status === 'coming-soon' ? raw.status : 'open',
    title: String(raw.title ?? 'Untitled'),
    subtitle: String(raw.subtitle ?? ''),
    url: raw.url ? String(raw.url) : undefined,
    art: raw.art,
    colors: { cabinet: '#22113a', trim: '#9aa3b5', glow: '#ff4fd8', accent: '#3ff0ff', ...(raw.colors ?? {}) },
    music: raw.music,
    style: raw.status === 'open' ? 'open' : (STYLE_BY_ID[raw.id] ?? (raw.kind === 'upright' ? 'upright' : 'pinball')),
  };
}
