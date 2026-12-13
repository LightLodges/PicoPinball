/**
 * Renders other visitors as little googie "astro buddies" and sends our pose.
 * Safety: personal-space bubble, hide / block per person, hide everyone.
 */
import type { SignSpec } from '../custom/clean.js';
import {
  CanvasTexture,
  Color,
  CapsuleGeometry,
  createSystem,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  VisibilityState,
} from '@iwsdk/core';
import { ArcadeState } from '../arcade-components.js';
import { drawNameplate, nameplateCanvas, toTexture } from '../arcade/textures.js';
import { arcade } from '../ctx.js';
import type { Emote, PeerPose, PeerProfile, PresenceTransport } from '../net/presence.js';
import type { PersonRow } from '../ui/overlay.js';

const MAX_SHOWN = 16;
const BUBBLE = 0.75;
const SEND_HZ = 12;

type Avatar = {
  id: string;
  group: Group;
  head: Group;
  body: Mesh;
  left: Mesh;
  right: Mesh;
  plate: Mesh;
  plateCtx: CanvasRenderingContext2D;
  plateTex: CanvasTexture;
  mats: Array<MeshStandardMaterial | MeshBasicMaterial>;
  profile: PeerProfile;
  target: PeerPose | null;
  pos: Vector3;
  yaw: number;
  lh: Vector3;
  rh: Vector3;
  emote: Emote | '';
  emoteUntil: number;
  hidden: boolean;
  blocked: boolean;
  lastSeen: number;
  plateKey: string;
};

export const presence = {
  transport: null as PresenceTransport | null,
  titles: new Map<string, string>(),
  onPeople: (_rows: PersonRow[]) => {},
  hideAll: false,
  bubble: true,
  /** Hide every visitor's neon wall sign (People & Safety). */
  hideSigns: false,
  /** Visitors' neon signs to show on the wall, nearest-joined first. */
  onSigns: (_signs: Array<{ id: string; sign: SignSpec }>) => {},
};

const SHARED = {
  helmet: new SphereGeometry(0.15, 24, 18),
  visor: new SphereGeometry(0.152, 24, 12, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.32, Math.PI * 0.3),
  ring: new TorusGeometry(0.16, 0.012, 8, 32),
  antenna: new CylinderGeometry(0.004, 0.004, 0.14, 6),
  tip: new SphereGeometry(0.025, 10, 8),
  body: new CapsuleGeometry(0.12, 0.26, 6, 16),
  belt: new TorusGeometry(0.125, 0.014, 8, 28),
  hand: new SphereGeometry(0.045, 12, 10),
  plate: new PlaneGeometry(0.6, 0.19),
};

export class PresenceSystem extends createSystem({ state: { required: [ArcadeState] } }) {
  private avatars = new Map<string, Avatar>();
  private sendAccum = 0;
  private signAccum = 0;
  private signKey = '';
  private buf = new Float32Array(11);
  private tmp = new Vector3();
  private head = new Vector3();
  private peopleDirty = true;
  private q = new Quaternion();

  init(): void {}

  // ------------------------------------------------------------- transport events
  join(id: string) {
    if (this.avatars.has(id)) return;
    const a = this.makeAvatar(id);
    this.avatars.set(id, a);
    this.peopleDirty = true;
  }
  leave(id: string) {
    const a = this.avatars.get(id);
    if (!a) return;
    a.group.removeFromParent();
    a.mats.forEach((m) => m.dispose());
    a.plateTex.dispose();
    this.avatars.delete(id);
    this.peopleDirty = true;
  }
  profile(id: string, p: PeerProfile) {
    this.join(id);
    const a = this.avatars.get(id)!;
    a.profile = p;
    const c = new Color(p.color);
    (a.mats[0] as MeshStandardMaterial).color.copy(c);
    (a.mats[2] as MeshStandardMaterial).color.copy(c).multiplyScalar(0.8);
    (a.mats[3] as MeshBasicMaterial).color.copy(c).multiplyScalar(1.6);
    this.peopleDirty = true;
  }
  pose(id: string, p: PeerPose) {
    this.join(id);
    const a = this.avatars.get(id)!;
    if (!a.target) {
      a.pos.set(p.head[0], p.head[1], p.head[2]);
      a.yaw = p.yaw;
    }
    a.target = p;
    a.lastSeen = performance.now();
  }
  emote(id: string, e: Emote) {
    const a = this.avatars.get(id);
    if (!a || a.blocked) return;
    a.emote = e;
    a.emoteUntil = performance.now() + 3200;
  }
  setHidden(id: string, hidden: boolean) {
    const a = this.avatars.get(id);
    if (a) a.hidden = hidden;
    this.peopleDirty = true;
  }
  block(id: string) {
    const a = this.avatars.get(id);
    if (a) {
      a.blocked = true;
      a.hidden = true;
    }
    this.peopleDirty = true;
  }
  clear() {
    for (const id of [...this.avatars.keys()]) this.leave(id);
  }

  // ------------------------------------------------------------- avatar
  private makeAvatar(id: string): Avatar {
    const shell = new MeshStandardMaterial({ color: '#ff2fa8', roughness: 0.25, metalness: 0.2, transparent: true });
    const visorMat = new MeshStandardMaterial({ color: '#0a0a14', roughness: 0.05, metalness: 0.6, transparent: true });
    const bodyMat = new MeshStandardMaterial({ color: '#cc2686', roughness: 0.4, metalness: 0.1, transparent: true });
    const glowMat = new MeshBasicMaterial({ color: '#ffffff', toneMapped: false, transparent: true });
    const plateMat = new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
    const group = new Group();
    const head = new Group();
    group.add(head);
    head.add(new Mesh(SHARED.helmet, shell));
    const visor = new Mesh(SHARED.visor, visorMat);
    visor.rotation.y = Math.PI;
    head.add(visor);
    const ring = new Mesh(SHARED.ring, glowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.02;
    head.add(ring);
    const ant = new Mesh(SHARED.antenna, shell);
    ant.position.set(0.06, 0.19, 0);
    ant.rotation.z = -0.3;
    head.add(ant);
    const tip = new Mesh(SHARED.tip, glowMat);
    tip.position.set(0.085, 0.26, 0);
    head.add(tip);
    const body = new Mesh(SHARED.body, bodyMat);
    const belt = new Mesh(SHARED.belt, glowMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.04;
    body.add(belt);
    group.add(body);
    const left = new Mesh(SHARED.hand, shell);
    const right = new Mesh(SHARED.hand, shell);
    group.add(left, right);
    const [pc, pctx] = nameplateCanvas();
    const plateTex = toTexture(pc);
    plateMat.map = plateTex;
    const plate = new Mesh(SHARED.plate, plateMat);
    plate.renderOrder = 5;
    group.add(plate);
    this.world.createTransformEntity(group);
    return {
      id,
      group,
      head,
      body,
      left,
      right,
      plate,
      plateCtx: pctx,
      plateTex,
      mats: [shell, visorMat, bodyMat, glowMat, plateMat],
      profile: { name: 'Guest', color: '#ff2fa8', status: '', vr: false },
      target: null,
      pos: new Vector3(0, 1.6, 0),
      yaw: 0,
      lh: new Vector3(),
      rh: new Vector3(),
      emote: '',
      emoteUntil: 0,
      hidden: false,
      blocked: false,
      lastSeen: performance.now(),
      plateKey: '',
    };
  }

  // ------------------------------------------------------------- frame
  update(dt: number): void {
    const t = presence.transport;
    this.camera.getWorldPosition(this.head);
    // send our pose
    if (t) {
      this.sendAccum += dt;
      if (this.sendAccum >= 1 / SEND_HZ) {
        this.sendAccum = 0;
        const fwd = this.tmp.set(0, 0, -1).applyQuaternion(this.camera.getWorldQuaternion(this.q));
        const yaw = Math.atan2(-fwd.x, -fwd.z);
        const b = this.buf;
        b[0] = this.head.x;
        b[1] = this.head.y;
        b[2] = this.head.z;
        b[3] = yaw;
        let flags = 0;
        if (this.world.visibilityState.peek() !== VisibilityState.NonImmersive) {
          const gl = this.player.gripSpaces.left;
          const gr = this.player.gripSpaces.right;
          gl.getWorldPosition(this.tmp);
          if (this.tmp.lengthSq() > 0) {
            b[5] = this.tmp.x;
            b[6] = this.tmp.y;
            b[7] = this.tmp.z;
            flags |= 1;
          }
          gr.getWorldPosition(this.tmp);
          if (this.tmp.lengthSq() > 0) {
            b[8] = this.tmp.x;
            b[9] = this.tmp.y;
            b[10] = this.tmp.z;
            flags |= 2;
          }
        }
        b[4] = flags;
        t.sendPose(b);
      }
    }

    // place avatars (closest MAX_SHOWN only)
    const list = [...this.avatars.values()].filter((a) => a.target && !a.blocked);
    list.sort((a, b) => a.pos.distanceToSquared(this.head) - b.pos.distanceToSquared(this.head));
    const k = 1 - Math.exp(-dt * 10);
    const now = performance.now();
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      const p = a.target!;
      a.pos.x += (p.head[0] - a.pos.x) * k;
      a.pos.y += (p.head[1] - a.pos.y) * k;
      a.pos.z += (p.head[2] - a.pos.z) * k;
      let dy = p.yaw - a.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      a.yaw += dy * k;
      const show = i < MAX_SHOWN && !a.hidden && !presence.hideAll && now - a.lastSeen < 8000;
      a.group.visible = show;
      if (!show) continue;
      a.head.position.copy(a.pos);
      a.head.rotation.set(0, a.yaw, 0);
      // torso hangs below the head; shrinks a little when someone sits or crouches
      const torsoY = Math.max(0.35, a.pos.y - 0.48);
      a.body.position.set(a.pos.x, torsoY, a.pos.z);
      a.body.rotation.set(0, a.yaw, 0);
      a.body.scale.setScalar(Math.min(1, Math.max(0.6, a.pos.y / 1.5)));
      const placeHand = (h: Mesh, cur: Vector3, tgt: [number, number, number] | null, side: number) => {
        if (tgt) cur.lerp(this.tmp.set(tgt[0], tgt[1], tgt[2]), k);
        else cur.set(a.pos.x + Math.cos(a.yaw) * 0.24 * side, a.pos.y - 0.55, a.pos.z - Math.sin(a.yaw) * 0.24 * side);
        h.position.copy(cur);
      };
      placeHand(a.left, a.lh, p.left, -1);
      placeHand(a.right, a.rh, p.right, 1);
      a.plate.position.set(a.pos.x, a.pos.y + 0.36, a.pos.z);
      a.plate.lookAt(this.head);
      // personal space bubble: fade people who are very close
      const d = a.pos.distanceTo(this.head);
      const op = presence.bubble ? Math.max(0, Math.min(1, (d - BUBBLE * 0.6) / (BUBBLE * 0.5))) : 1;
      for (const m of a.mats) m.opacity = op;
      a.group.visible = op > 0.02;
      // nameplate
      const emote = now < a.emoteUntil ? a.emote : '';
      const status = a.profile.status ? `playing ${presence.titles.get(a.profile.status) ?? ''}` : a.profile.vr ? 'in VR' : '';
      const key = `${a.profile.name}|${a.profile.color}|${status}|${emote}`;
      if (key !== a.plateKey) {
        a.plateKey = key;
        drawNameplate(a.plateCtx, a.profile.name, a.profile.color, status, emote);
        a.plateTex.needsUpdate = true;
      }
      if (emote) a.plate.position.y += Math.sin(now / 160) * 0.01;
    }
    for (const a of this.avatars.values()) if (!a.target || a.blocked) a.group.visible = false;

    // visitors' wall signs: refreshed twice a second, only when the set changes
    this.signAccum += dt;
    if (this.signAccum > 0.5) {
      this.signAccum = 0;
      const signs: Array<{ id: string; sign: SignSpec }> = [];
      if (!presence.hideAll && !presence.hideSigns) {
        for (const a of this.avatars.values()) {
          if (a.blocked || a.hidden || !a.profile.sign || now - a.lastSeen > 8000) continue;
          signs.push({ id: a.id, sign: a.profile.sign });
        }
      }
      const key = signs.map((x) => `${x.id}:${x.sign.text}:${x.sign.color}:${x.sign.style}`).join('|');
      if (key !== this.signKey) {
        this.signKey = key;
        presence.onSigns(signs);
      }
    }

    if (this.peopleDirty) {
      this.peopleDirty = false;
      for (const e of this.queries.state.entities) e.setValue(ArcadeState, 'peers', this.avatars.size);
      presence.onPeople(
        [...this.avatars.values()].map((a) => ({
          id: a.id,
          name: a.profile.name,
          color: a.profile.color,
          status: a.profile.status ? `playing ${presence.titles.get(a.profile.status) ?? ''}` : '',
          hidden: a.hidden,
          blocked: a.blocked,
        })),
      );
    }
    void arcade;
  }
}
