/** ECS components for Evo's Arcade. System-free on purpose (editor imports this). */
import { createComponent, Types } from '@iwsdk/core';

/** One machine bay. The hit target for play / info. */
export const ArcadeMachine = createComponent(
  'ArcadeMachine',
  {
    index: { type: Types.Int16, default: -1 },
    gameId: { type: Types.String, default: '' },
    status: { type: Types.String, default: 'open' },
  },
  'A cabinet in a bay of Evo\'s Arcade',
);

/** The jukebox: click to change track. */
export const Jukebox = createComponent('Jukebox', {
  track: { type: Types.Int16, default: 0 },
  playing: { type: Types.Boolean, default: false },
});

/** App state readable from the IWSDK CLI / MCP (ecs query ArcadeState). */
export const ArcadeState = createComponent('ArcadeState', {
  nowPlaying: { type: Types.String, default: '' },
  peers: { type: Types.Int16, default: 0 },
  multiplayer: { type: Types.Boolean, default: false },
  room: { type: Types.String, default: '' },
});
