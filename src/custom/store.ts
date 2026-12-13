/**
 * A player's own arcade setup, saved in this browser only (IndexedDB).
 * Nothing here is uploaded. The neon sign's text, colour and style are the only
 * part other people see, and only while you're in a room with them.
 */
import type { SignSpec } from './clean.js';

export type MyTrack = { id: string; name: string; blob: Blob };
export type MyArt = { id: string; name: string; blob: Blob };
/**
 * A game the player added:
 *  - link: a web game (https) that opens in the game overlay
 *  - table: a Visual Pinball X table file (.vpx, .vpz pack, .vpxz bundle) kept on this device
 *  - folder: a table found in a folder the player opened (read from the folder each time)
 */
export type MyGame =
  | { id: string; kind: 'link'; title: string; url: string }
  | { id: string; kind: 'table'; title: string; file: string; blob: Blob }
  | { id: string; kind: 'folder'; title: string; file: string; path: string[] };

export type MySetup = {
  sign: SignSpec | null;
  tracks: MyTrack[];
  art: MyArt[];
  games: MyGame[];
  /** Chrome/Edge: the tables folder the player picked, so it can be re-scanned next visit. */
  folder?: FileSystemDirectoryHandle | null;
};

export const LIMITS = {
  tracks: 20,
  trackBytes: 40 * 1024 * 1024,
  art: 4,
  artBytes: 12 * 1024 * 1024,
  games: 40,
  tableBytes: 600 * 1024 * 1024,
};

const DB = 'evos-arcade';
const STORE = 'setup';
const KEY = 'mine';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function emptySetup(): MySetup {
  return { sign: null, tracks: [], art: [], games: [], folder: null };
}

export async function loadSetup(): Promise<MySetup> {
  try {
    const db = await open();
    const v = await new Promise<any>((resolve, reject) => {
      const r = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    db.close();
    return { ...emptySetup(), ...(v ?? {}) };
  } catch (err) {
    console.warn('[arcade] my setup unavailable (private browsing?)', err);
    return emptySetup();
  }
}

export async function saveSetup(s: MySetup): Promise<boolean> {
  try {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(s, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch (err) {
    console.warn('[arcade] could not save my setup', err);
    return false;
  }
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

const TABLE_RE = /\.(vpx|vpz|vpxz)$/i;
export const isTableFile = (name: string) => TABLE_RE.test(name);

/**
 * "Scan" a tables folder the player picked: finds .vpx / .vpz / .vpxz files up to
 * 3 folders deep. A .vpz pack can also be an unzipped folder holding manifest.json.
 */
export async function scanFolder(dir: FileSystemDirectoryHandle, path: string[] = [], depth = 0, out: Array<{ title: string; file: string; path: string[] }> = []) {
  if (depth > 3 || out.length > 200) return out;
  let hasManifest = false;
  const subdirs: FileSystemDirectoryHandle[] = [];
  for await (const entry of (dir as any).values() as AsyncIterable<FileSystemHandle>) {
    if (entry.kind === 'file') {
      if (isTableFile(entry.name)) out.push({ title: entry.name.replace(TABLE_RE, '').replace(/[_]+/g, ' '), file: entry.name, path });
      if (entry.name === 'manifest.json') hasManifest = true;
    } else if (!entry.name.startsWith('.')) {
      subdirs.push(entry as FileSystemDirectoryHandle);
    }
  }
  if (hasManifest && depth > 0) out.push({ title: dir.name.replace(/\.vpz$/i, ''), file: dir.name, path: path.slice(0, -1) });
  for (const d of subdirs) await scanFolder(d, [...path, d.name], depth + 1, out);
  return out;
}
