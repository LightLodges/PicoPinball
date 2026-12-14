/**
 * Evo's Arcade: an immersive dayglow googie arcade built on the Immersive Web SDK.
 * Runs in a desktop browser, on mobile, and in VR (Pico, Quest) from one build.
 */
import {
  EnvironmentType,
  Group,
  LocomotionEnvironment,
  LocomotionSystem,
  PMREMGenerator,
  PokeInteractable,
  RayInteractable,
  Vector3,
  World,
} from '@iwsdk/core';
import projectOptions from 'virtual:iwsdk-project';
import { ArcadeMachine, ArcadeState, Jukebox, WorldPortal } from './arcade-components.js';
import { buildBrandMarks } from './arcade/brand.js';
import { buildPortal, normalizeWorld, slotTransform, type PortalRuntime, type WorldDef } from './arcade/portals.js';
import { batchStatic } from './arcade/kit.js';
import { normalizeMachine, type MachineRuntime } from './arcade/machine-types.js';
import { buildPinball } from './arcade/pinball.js';
import { bayTransform, buildRoom } from './arcade/room.js';
import { loadArcadeFonts } from './arcade/textures.js';
import { buildUpright } from './arcade/upright.js';
import { arcade } from './ctx.js';
import { LocalTransport, TrysteroTransport, type PresenceTransport } from './net/presence.js';
import { ArcadeSystem, arcadeHooks } from './systems/arcade-system.js';
import { FlatLookSystem } from './systems/flat-look-system.js';
import { presence, PresenceSystem } from './systems/presence-system.js';
import { ArcadeUI } from './ui/overlay.js';
import { MyArcadePanel } from './ui/my-arcade.js';
import { CustomDecor } from './arcade/custom-decor.js';
import { loadSetup, type MySetup } from './custom/store.js';
import { hasVpxPlayer, resolveTable, VPX_PLAYER } from './custom/play.js';

async function main() {
  const params = new URLSearchParams(location.search);
  arcade.touch = matchMedia('(pointer: coarse)').matches;
  const xrSupported = !!navigator.xr && (await navigator.xr.isSessionSupported('immersive-vr').catch(() => false));

  // The review preview runs in a sandbox that blocks data: workers, so run locomotion on the main thread there.
  if (import.meta.env.VITE_PREVIEW) {
    const feats = (projectOptions as any).features ?? (projectOptions as any).world?.features;
    if (feats?.locomotion && typeof feats.locomotion === 'object') feats.locomotion.useWorker = false;
    console.info('[arcade] preview: locomotion worker off', JSON.stringify(feats?.locomotion));
  }
  const [world, , gamesJson, worldsJson] = await Promise.all([
    World.create(document.getElementById('scene-container') as HTMLDivElement, projectOptions),
    loadArcadeFonts(),
    fetch('games.json').then((r) => r.json()),
    fetch('worlds.json')
      .then((r) => (r.ok ? r.json() : { worlds: [] }))
      .catch(() => ({ worlds: [] })),
  ]);

  const defs = (gamesJson.machines as unknown[]).map((m, i) => normalizeMachine(m, i));

  // ------------------------------------------------------------- build the arcade
  const root = new Group();
  root.name = 'evos-arcade';
  const room = buildRoom(root, defs);
  const runtimes: MachineRuntime[] = [];
  for (const def of defs) {
    const bt = bayTransform(def.bay);
    if (!bt) continue;
    const m = def.kind === 'upright' ? buildUpright(def) : buildPinball(def);
    m.root.position.copy(bt.pos);
    m.root.rotation.y = bt.rotY;
    root.add(m.root);
    runtimes.push(m);
  }
  // doors to Evo's other WebXR worlds
  const worldDefs = ((worldsJson.worlds ?? []) as unknown[]).map((w, i) => normalizeWorld(w, i)).filter((w): w is WorldDef => !!w);
  const portals: PortalRuntime[] = [];
  for (const wd of worldDefs) {
    const st = slotTransform(wd.slot);
    if (!st) continue;
    const p = buildPortal(wd);
    p.root.position.set(st.x, 0, st.z);
    p.root.rotation.y = st.rotY;
    root.add(p.root);
    portals.push(p);
  }
  arcade.brand = buildBrandMarks(root);
  const stats = batchStatic(root);
  // the player's own sign, visitors' signs and art frames (added after batching: they change)
  const decor = new CustomDecor();
  root.add(decor.root);
  console.info(`[arcade] meshes ${stats.before} -> ${stats.after} after static batching`);
  arcade.machines = runtimes;
  arcade.room = room;
  arcade.portals = portals;
  arcade.root = root;

  const rootEntity = world.createTransformEntity(root);
  rootEntity.addComponent(ArcadeState, { room: '', multiplayer: false });
  for (const m of runtimes) {
    const me = world.createTransformEntity(m.root, rootEntity);
    world
      .createTransformEntity(m.hitTarget, me)
      .addComponent(RayInteractable)
      .addComponent(ArcadeMachine, { index: m.def.index, gameId: m.def.id, status: m.def.status });
    // hand tracking: press the cabinet's START button with a fingertip
    if (m.pokeTarget) {
      world
        .createTransformEntity(m.pokeTarget, me)
        .addComponent(PokeInteractable)
        .addComponent(ArcadeMachine, { index: m.def.index, gameId: m.def.id, status: m.def.status });
    }
  }
  for (const p of portals) {
    const pe = world.createTransformEntity(p.root, rootEntity);
    world.createTransformEntity(p.hitTarget, pe).addComponent(RayInteractable).addComponent(PokeInteractable).addComponent(WorldPortal, { index: p.def.index, worldId: p.def.id });
  }
  const jbEntity = world.createTransformEntity(room.jukebox, rootEntity);
  world.createTransformEntity(room.jukeboxHit, jbEntity).addComponent(RayInteractable).addComponent(PokeInteractable).addComponent(Jukebox);
  // walkable floor + walls + furniture footprints for IWSDK locomotion
  world.createTransformEntity(room.colliders).addComponent(LocomotionEnvironment, { type: EnvironmentType.STATIC });

  // jukebox tracks: the tables' own soundtracks
  arcadeHooks.tracks = [
    ...defs.filter((d) => d.music).map((d) => ({ title: d.title, url: d.music! })),
    { title: 'Lodger: Roadhouse Stage', url: 'tables/lodger/assets/audio/bgm_roadhouse_stage.mp3' },
  ];
  presence.titles = new Map(defs.map((d) => [d.id, d.title]));

  // reflections: render the finished room once into an environment map
  const bakeEnv = () => {
    const pmrem = new PMREMGenerator(world.renderer);
    const env = pmrem.fromScene(world.scene, 0.035, 0.1, 60, { position: new Vector3(0, 1.6, -7) } as any);
    world.scene.environment = env.texture;
    pmrem.dispose();
  };
  window.setTimeout(bakeEnv, 400);
  window.setTimeout(bakeEnv, 3500); // again once art textures have loaded

  // ------------------------------------------------------------- systems + UI
  world.registerSystem(FlatLookSystem);
  world.registerSystem(ArcadeSystem);
  world.registerSystem(PresenceSystem);
  const arcadeSys = world.getSystem(ArcadeSystem)!;
  const presenceSys = world.getSystem(PresenceSystem)!;

  const ui = new ArcadeUI(xrSupported);
  arcadeHooks.ui = ui;
  ui.onEnterVR = () => world.launchXR();
  ui.onGameClosed = () => arcadeSys.gameClosed();
  ui.onHide = (id, hidden) => presenceSys.setHidden(id, hidden);
  ui.onBlock = (id) => presenceSys.block(id);
  presence.onPeople = (rows) => ui.setPeople(rows);
  ui.onToggle = (key, value) => {
    if (key === 'hideAll') presence.hideAll = value;
    if (key === 'bubble') presence.bubble = value;
    if (key === 'music') arcadeSys.pauseMusic(!value);
    if (key === 'hideSigns') presence.hideSigns = value;
  };

  // ------------------------------------------------------------- My Arcade (player's own setup)
  const mySetup: MySetup = await loadSetup();
  let ownUrls: string[] = [];
  let pushProfile = () => {};
  const applySetup = (s: MySetup) => {
    decor.setMySign(s.sign);
    decor.setArt(s.art.map((a) => a.blob));
    for (const u of ownUrls) URL.revokeObjectURL(u);
    ownUrls = s.tracks.map((t) => URL.createObjectURL(t.blob));
    arcadeHooks.ownTracks = s.tracks.map((t, i) => ({ title: t.name, url: ownUrls[i] }));
    pushProfile();
  };
  const mine = new MyArcadePanel(mySetup, {
    onChange: applySetup,
    onPlay: async (g) => {
      mine.close();
      if (g.kind === 'link') return arcadeSys.playOwn(g.title, g.url);
      if (!(await hasVpxPlayer())) {
        ui.showInfo({ title: g.title, status: 'open' }, 'This table is saved in your arcade. Visual Pinball X tables play in the Visual Pinball X 10.9 web player, which is being added to Evo\'s Arcade next. Until then you can open it in Visual Pinball X on your computer, phone or headset.');
        return;
      }
      const table = await resolveTable(g, mySetup).catch(() => null);
      if (!table) return ui.showInfo({ title: g.title, status: 'open' }, 'Could not open this table. If it came from your tables folder, open the folder again in My Arcade.');
      arcadeSys.playOwn(g.title, `${VPX_PLAYER}?arcade=1`, (frame) => {
        frame.contentWindow?.postMessage({ type: 'evos-arcade:open-table', name: g.file, table }, location.origin);
      });
    },
  });
  ui.onMyArcade = () => mine.toggle();
  arcadeHooks.openMine = (section) => mine.toggle(section);
  presence.onSigns = (list) => decor.setGuestSigns(list.map((x) => x.sign));
  applySetup(mySetup);

  // test hook: ?autostart=solo|with skips the splash (used by automated checks)
  const auto = params.get('autostart');
  const choice = auto === 'solo' || auto === 'with' ? { mode: auto, vr: false, name: params.get('name') ?? 'Tester', color: '#22f3ff' } : await ui.showSplash();
  arcade.profile = { name: choice.name, color: choice.color };
  arcade.multiplayer = choice.mode === 'with';
  ui.showHud(arcade.multiplayer, arcade.touch);
  if (arcade.touch) ui.createJoystick();

  // numbered tour stops: areas first, then every bay (generated from games.json)
  const look = world.getSystem(FlatLookSystem)!;
  const loco = world.getSystem(LocomotionSystem);
  const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));
  const stops: Array<{ label: string; pos: [number, number]; yaw: number; pitch: number }> = [
    { label: 'Entrance and welcome sign', pos: [0, 0], yaw: 0, pitch: -0.03 },
    { label: 'Pinball row', pos: [-6.3, -1.4], yaw: 0.62, pitch: -0.3 },
  ];
  for (const m of runtimes) {
    const bt = bayTransform(m.def.bay)!;
    const left = m.def.bay.startsWith('L');
    const isPin = m.def.kind === 'pinball';
    const x = left ? bt.pos.x + (isPin ? 1.45 : 1.15) : bt.pos.x - (isPin ? 1.45 : 1.15);
    stops.push({ label: `${m.def.bay} ${m.def.title}${m.def.status === 'live' ? '' : m.def.status === 'coming-soon' ? ' (coming soon)' : ' (open bay)'}`, pos: [x, bt.pos.z], yaw: left ? Math.PI / 2 : -Math.PI / 2, pitch: isPin ? -0.55 : -0.2 });
    if (m.def.bay === 'L5') stops.push({ label: 'Upright row', pos: [6.3, -1.6], yaw: -0.6, pitch: -0.16 });
  }
  stops.push(
    { label: 'Orbit Lounge', pos: [3.2, -3.5], yaw: 0.35, pitch: 0 },
    { label: "Evo's Arcade sign, jukebox, dance floor", pos: [-0.8, -11.6], yaw: 0.2, pitch: -0.1 },
    { label: 'Starlight booths', pos: [-3.5, -12.6], yaw: face(-3.5, -12.6, -5.9, -15.85), pitch: -0.12 },
    { label: 'Snack bar', pos: [2.4, -12.4], yaw: face(2.4, -12.4, 4.6, -15.4), pitch: -0.1 },
    { label: 'Front doors', pos: [0, -6], yaw: Math.PI, pitch: 0 },
  );
  if (portals.length) stops.push({ label: 'World doors (other worlds)', pos: [0, -3.2], yaw: Math.PI, pitch: 0.05 });
  for (const p of portals) {
    const st = slotTransform(p.def.slot)!;
    stops.push({ label: `Door: ${p.def.title}`, pos: [st.x, st.z - 2.6], yaw: Math.PI, pitch: 0.02 });
  }
  ui.setTour(stops, (i) => {
    const s = stops[i];
    const p = world.player.position.clone().set(s.pos[0], 0, s.pos[1]);
    if (loco) loco.setPlayerPosition(p);
    else world.player.position.copy(p);
    world.player.rotation.set(0, s.yaw, 0);
    look.pitch = s.pitch;
  });

  // start the jukebox quietly on entry (user gesture just happened)
  arcadeSys.nextTrack();

  let transport: PresenceTransport | null = null;
  const validStatus = new Set(defs.filter((d) => d.status === 'live').map((d) => d.id));
  const profileNow = () => ({
    name: arcade.profile.name,
    color: arcade.profile.color,
    status: arcade.playing?.def.id ?? '',
    vr: !!world.session,
    sign: mySetup.sign,
  });
  pushProfile = () => transport?.setProfile(profileNow());
  if (arcade.multiplayer) {
    arcade.roomName = (params.get('room') ?? 'lobby').replace(/[^a-z0-9-]/gi, '').slice(0, 32) || 'lobby';
    transport = params.get('transport') === 'local' ? new LocalTransport(validStatus) : new TrysteroTransport(validStatus);
    presence.transport = transport;
    rootEntity.setValue(ArcadeState, 'multiplayer', true);
    rootEntity.setValue(ArcadeState, 'room', arcade.roomName);
    try {
      await transport.join(arcade.roomName, {
        onJoin: (id) => presenceSys.join(id),
        onLeave: (id) => presenceSys.leave(id),
        onProfile: (id, p) => presenceSys.profile(id, p),
        onPose: (id, p) => presenceSys.pose(id, p),
        onEmote: (id, e) => presenceSys.emote(id, e),
        onStatus: (msg) => ui.setStatus(msg),
      });
      transport.setProfile(profileNow());
    } catch (err) {
      console.warn('[arcade] presence unavailable', err);
      ui.setStatus('Multiplayer is unavailable right now. Playing solo.');
      presence.transport = null;
    }
  }
  arcadeHooks.onPlaying = () => transport?.setProfile(profileNow());
  world.visibilityState.subscribe(() => transport?.setProfile(profileNow()));
  ui.onEmote = (e) => transport?.sendEmote(e);
  ui.onLeaveRoom = async () => {
    await transport?.leave();
    transport = null;
    presence.transport = null;
    presenceSys.clear();
    arcade.multiplayer = false;
    rootEntity.setValue(ArcadeState, 'multiplayer', false);
    ui.showHud(false, arcade.touch);
    ui.setStatus('You left the room. Playing solo.');
  };

  if (choice.vr) world.launchXR();
  if (params.has('debug') || auto) (window as any).__arcade = { world, arcade, ui, mine, decor, mySetup, look: world.getSystem(FlatLookSystem), loco: world.getSystem(LocomotionSystem), arcadeSys, presenceSys };
}

main().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;inset:20px;color:#fff;background:#200;padding:20px;z-index:99">Evo's Arcade failed to start:\n${String(err?.stack ?? err)}</pre>`);
});
