/**
 * Multiplayer presence for Evo's Arcade.
 *
 * What is shared (and nothing else): display name, avatar colour, head/hand
 * position at 12 Hz, which arcade game you're playing, preset emotes, and
 * the text + colour of your neon wall sign (filtered on the receiving side).
 * No voice, no camera, no free text chat, no persistent identity.
 *
 * Transport is pluggable. Default: Trystero (serverless WebRTC; public Nostr
 * relays only introduce peers, data then flows peer-to-peer, end-to-end
 * encrypted). 'local' uses BroadcastChannel for same-browser testing.
 * A VIVERSE / Colyseus adapter can implement PresenceTransport later.
 */

import { cleanSign, type SignSpec } from '../custom/clean.js';

export const EMOTES = ['👋', '⭐', '🎉', '❤️', '😂', '👏'] as const;
export type Emote = (typeof EMOTES)[number];

export type PeerProfile = { name: string; color: string; status: string; vr: boolean; sign?: SignSpec | null };
export type PeerPose = {
  head: [number, number, number];
  yaw: number;
  left: [number, number, number] | null;
  right: [number, number, number] | null;
};

export type PresenceEvents = {
  onJoin(id: string): void;
  onLeave(id: string): void;
  onProfile(id: string, p: PeerProfile): void;
  onPose(id: string, p: PeerPose): void;
  onEmote(id: string, e: Emote): void;
  onStatus(msg: string): void;
};

export interface PresenceTransport {
  join(room: string, events: PresenceEvents): Promise<void>;
  setProfile(p: PeerProfile): void;
  sendPose(buf: Float32Array): void;
  sendEmote(e: Emote): void;
  leave(): Promise<void>;
}

// ------------------------------------------------------------- validation
const NAME_MAX = 18;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const URLISH = /(https?:|www\.|\.com|\.net|\.org|\.gg|\/\/)/gi;

/** Display names: printable, short, no links. People can still hide/block anyone. */
export function cleanName(raw: unknown): string {
  let s = typeof raw === 'string' ? raw : '';
  s = s.normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '');
  s = s.replace(URLISH, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  return s || 'Guest';
}

export function cleanProfile(raw: any, validStatus: Set<string>): PeerProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  return {
    name: cleanName(raw.name),
    color: COLOR_RE.test(raw.color) ? raw.color : '#ff2fa8',
    status: typeof raw.status === 'string' && validStatus.has(raw.status) ? raw.status : '',
    vr: raw.vr === true,
    sign: cleanSign(raw.sign),
  };
}

const BOUNDS = { x: [-9.5, 9.5], y: [-0.5, 3.5], z: [-17.5, 3.5] };
const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : (lo + hi) / 2);

/** Pose wire format: Float32Array(11) = head xyz, yaw, flags, left xyz, right xyz. */
export function decodePose(data: unknown): PeerPose | null {
  let a: Float32Array;
  if (data instanceof Float32Array) a = data;
  else if (data instanceof ArrayBuffer && data.byteLength === 44) a = new Float32Array(data);
  else if (ArrayBuffer.isView(data) && data.byteLength === 44) a = new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + 44));
  else return null;
  if (a.length !== 11) return null;
  const p3 = (i: number): [number, number, number] => [clamp(a[i], BOUNDS.x[0], BOUNDS.x[1]), clamp(a[i + 1], BOUNDS.y[0], BOUNDS.y[1]), clamp(a[i + 2], BOUNDS.z[0], BOUNDS.z[1])];
  const flags = a[4] | 0;
  return { head: p3(0), yaw: Number.isFinite(a[3]) ? a[3] : 0, left: flags & 1 ? p3(5) : null, right: flags & 2 ? p3(8) : null };
}

/** Per-peer rate limiter. */
export class RateGate {
  private last = new Map<string, number>();
  constructor(private minMs: number) {}
  allow(id: string): boolean {
    const now = performance.now();
    const prev = this.last.get(id) ?? -1e9;
    if (now - prev < this.minMs) return false;
    this.last.set(id, now);
    return true;
  }
  forget(id: string) {
    this.last.delete(id);
  }
}

// ------------------------------------------------------------- Trystero transport
export class TrysteroTransport implements PresenceTransport {
  private room: any = null;
  private profileState: any = null;
  private poseAction: any = null;
  private emoteAction: any = null;
  constructor(private validStatus: Set<string>) {}

  async join(roomName: string, ev: PresenceEvents) {
    ev.onStatus('Connecting…');
    const { joinRoom, scale } = await import('trystero');
    this.room = joinRoom(
      {
        appId: 'evos-arcade.realitycraft.app',
        identity: 'none', // throwaway per-session id: nothing persistent identifies a player
        maxUsers: 24,
        use: [scale({ maxDirectPeers: 12 })],
      } as any,
      roomName,
    );
    const poseGate = new RateGate(30);
    const emoteGate = new RateGate(900);
    this.profileState = this.room.makeUserState('profile', { name: 'Guest', color: '#ff2fa8', status: '', vr: false });
    this.profileState.onChange((value: unknown, ctx: { userId: string; self: boolean; removed?: boolean }) => {
      if (ctx.self || ctx.removed) return;
      const p = cleanProfile(value, this.validStatus);
      if (p) ev.onProfile(ctx.userId, p);
    });
    this.poseAction = this.room.makeAction('pose');
    this.poseAction.onMessage((data: unknown, ctx: { userId: string }) => {
      if (!poseGate.allow(ctx.userId)) return;
      const p = decodePose(data);
      if (p) ev.onPose(ctx.userId, p);
    });
    this.emoteAction = this.room.makeAction('emote');
    this.emoteAction.onMessage((data: unknown, ctx: { userId: string }) => {
      if (typeof data !== 'string' || !(EMOTES as readonly string[]).includes(data)) return;
      if (!emoteGate.allow(ctx.userId)) return;
      ev.onEmote(ctx.userId, data as Emote);
    });
    this.room.onUserJoin(({ userId }: { userId: string }) => ev.onJoin(userId), { replay: true });
    this.room.onUserLeave(({ userId }: { userId: string }) => {
      poseGate.forget(userId);
      emoteGate.forget(userId);
      ev.onLeave(userId);
    });
    this.room.onError((e: { code: string }) => {
      if (e.code === 'room-full') ev.onStatus('This room is full. Try a private room.');
      else if (e.code === 'relay-failed') ev.onStatus('Could not reach the connection relays. Playing solo for now.');
    });
    ev.onStatus('Looking for others…');
  }
  setProfile(p: PeerProfile) {
    this.profileState?.set(p);
  }
  sendPose(buf: Float32Array) {
    this.poseAction?.send(buf).catch(() => {});
  }
  sendEmote(e: Emote) {
    this.emoteAction?.send(e).catch(() => {});
  }
  async leave() {
    await this.room?.leave();
    this.room = null;
  }
}

// ------------------------------------------------------------- local (BroadcastChannel) transport for testing
export class LocalTransport implements PresenceTransport {
  private ch: BroadcastChannel | null = null;
  private id = Math.random().toString(36).slice(2, 10);
  private seen = new Map<string, number>();
  private timer = 0;
  private profile: PeerProfile = { name: 'Guest', color: '#ff2fa8', status: '', vr: false };
  constructor(private validStatus: Set<string>) {}
  async join(room: string, ev: PresenceEvents) {
    this.ch = new BroadcastChannel(`evos-arcade:${room}`);
    const emoteGate = new RateGate(900);
    this.ch.onmessage = (m) => {
      const d = m.data;
      if (!d || d.from === this.id) return;
      if (!this.seen.has(d.from)) {
        ev.onJoin(d.from);
        this.ch?.postMessage({ from: this.id, t: 'profile', p: this.profile });
      }
      this.seen.set(d.from, performance.now());
      if (d.t === 'profile') {
        const p = cleanProfile(d.p, this.validStatus);
        if (p) ev.onProfile(d.from, p);
      } else if (d.t === 'pose') {
        const p = decodePose(d.b);
        if (p) ev.onPose(d.from, p);
      } else if (d.t === 'emote' && (EMOTES as readonly string[]).includes(d.e) && emoteGate.allow(d.from)) {
        ev.onEmote(d.from, d.e);
      } else if (d.t === 'bye') {
        this.seen.delete(d.from);
        ev.onLeave(d.from);
      }
    };
    this.timer = window.setInterval(() => {
      const now = performance.now();
      for (const [id, t] of this.seen) {
        if (now - t > 4000) {
          this.seen.delete(id);
          ev.onLeave(id);
        }
      }
    }, 1000);
    window.addEventListener('beforeunload', () => this.ch?.postMessage({ from: this.id, t: 'bye' }));
    ev.onStatus('Local test room');
  }
  setProfile(p: PeerProfile) {
    this.profile = p;
    this.ch?.postMessage({ from: this.id, t: 'profile', p });
  }
  sendPose(buf: Float32Array) {
    this.ch?.postMessage({ from: this.id, t: 'pose', b: buf });
  }
  sendEmote(e: Emote) {
    this.ch?.postMessage({ from: this.id, t: 'emote', e });
  }
  async leave() {
    this.ch?.postMessage({ from: this.id, t: 'bye' });
    clearInterval(this.timer);
    this.ch?.close();
    this.ch = null;
  }
}
