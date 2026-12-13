import { defineComponents } from '@iwsdk/core';
import { ArcadeMachine, ArcadeState, Jukebox, WorldPortal } from './arcade-components.js';

export default defineComponents([ArcadeMachine, Jukebox, ArcadeState, WorldPortal]);
