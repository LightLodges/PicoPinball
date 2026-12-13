/**
 * Playing a player's own Visual Pinball X tables.
 *
 * Tables run in the official Visual Pinball X web player (the 10.9 WebAssembly/WebGPU
 * build), served from public/vpx/ next to the arcade. The arcade hands it the table
 * with postMessage({ type: 'evos-arcade:open-table', name, table }), where table is a
 * File (a .vpx/.vpz/.vpxz file) or a FileSystemDirectoryHandle (an unzipped .vpz pack).
 * Nothing is uploaded: the file goes from this browser's storage straight into the player.
 */
import type { MyGame, MySetup } from './store.js';

export const VPX_PLAYER = 'vpx/index.html';
let playerKnown: boolean | null = null;

/** Is the Visual Pinball X web player installed with this arcade? */
export async function hasVpxPlayer(): Promise<boolean> {
  if (playerKnown !== null) return playerKnown;
  try {
    const r = await fetch(VPX_PLAYER, { method: 'HEAD', cache: 'no-store' });
    playerKnown = r.ok && (r.headers.get('content-type') ?? '').includes('html');
  } catch {
    playerKnown = false;
  }
  return playerKnown;
}

/** The file (or pack folder) behind one of the player's tables. */
export async function resolveTable(g: MyGame, setup: MySetup): Promise<File | FileSystemDirectoryHandle | null> {
  if (g.kind === 'table') return g.blob instanceof File ? g.blob : new File([g.blob], g.file);
  if (g.kind !== 'folder' || !setup.folder) return null;
  const root = setup.folder as any;
  if (root.requestPermission && (await root.requestPermission({ mode: 'read' })) !== 'granted') return null;
  let dir: FileSystemDirectoryHandle = setup.folder;
  for (const part of g.path) dir = await dir.getDirectoryHandle(part);
  try {
    return await (await dir.getFileHandle(g.file)).getFile();
  } catch {
    return await dir.getDirectoryHandle(g.file); // an unzipped .vpz pack
  }
}
