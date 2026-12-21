# Pico Pinball

Evo's virtual pinball tables for the web, phones and VR (Pico, Quest), with Visual Pinball X 10.9 ports.

> **Pico Pinball is a separate release from Evo's Arcade.** There are two repos and two releases:
>
> | Repo | Release | What it holds |
> |---|---|---|
> | **LightLodges/PicoPinball** (this repo) | Pico Pinball | All of the pinball tables, their VPX 10.9 ports, the VR pinball kit and the Pillowfort-to-VPX tools |
> | [LightLodges/EvosArcade](https://github.com/LightLodges/EvosArcade) | Evo's Arcade | The arcade building in XR/spatial media and all of the other games |
>
> The arcade's pinball row links out to the tables in this release. The tables' code and files live only here.
> Both releases are planned as separate entries in the PICO Space Program competition (confirm that the rules allow two entries).
>
> **Still moving:** the arcade building's code is in this repo until the split is done. It's documented below under
> [Arcade code moving to EvosArcade](#arcade-code-moving-to-evosarcade).

## Tables in this release

- **Evo Gardens** (playable, VPX 10.9 port)
- **SIGNAL** (Robins' Hood) (playable, VPX 10.9 port)
- **Lodger Pinball** (playable, VPX 10.9 port; private testing until the estate question is settled)
- **PRISMATIC** (playable, VPX 10.9 port)
- **Design Elements** (coming soon)

## Run it

```bash
npm install
npm run dev        # IWSDK managed dev session with the IWER headset emulator
npm run build      # static site in dist/
npx vite preview   # serve dist/ over HTTPS locally
```

Controls: **WASD / arrows** walk, **drag** to look, **Q / R** turn, **click** a machine or press **E** when standing at one.
On a phone: left stick walks, drag looks, tap a machine. In VR: teleport + snap turn by default, point and pull the trigger on a machine.

Until the split, `npm run dev` runs the combined arcade build and the tables open from their cabinets.

## How play works

Tables open full-screen in an overlay with a **Back to Arcade** button. They are the original Pillowfort three.js pages, with three.js 0.186.1 and Rapier 0.21.0 stored locally in `public/vendor/` instead of loaded from a CDN.
In VR, choosing a live pinball table leaves the arcade's headset session and opens the table full-page with a big **Enter VR** prompt (on Quest the browser can also offer the session by itself); one pinch or tap puts you back in the headset at the table. A **◀ ARCADE** button on the table page leads back. Other games still open flat inside the arcade. In the arcade itself, hands can point and pinch, or press a cabinet's START button, the jukebox and the world doors with a fingertip.

## VR pinball (all four tables)

Every table builds the shared WebXR kit (`tables-src/xrkit/xrkit.ts`) into its own bundle; the web and phone versions look and play as before. Details and build commands: `tables-src/README.md`.

**Views** (B / Y or the panel's VIEW button; each switch fades through black): **Cabinet** (a real-size machine you stand at), **Tabletop** (a big table) and **Overlook** (bigger and lower). The player never moves on their own, and the room scales around the table so its floor stays at your real floor.

**Controls**

| | Controllers | Hand tracking (Quest, Pico) |
|---|---|---|
| Flippers | Left / right trigger (haptic tick) | Strike down quickly with your left or right hand, anywhere (even out of view on the glasses); keep the hand low to hold the flipper up, lift it to drop. The flipper buttons on the cabinet sides work too |
| Launch | Right grip, or A / X (hold and release) | Close your hand around the plunger knob at the front right, pull it toward you, open your hand; the pull sets the power |
| Nudge | Left grip | Shove the cabinet's front with an open palm (tilt warnings still apply) |
| Start | A / X, or the panel | Grab the knob, or pinch / poke the panel's START |
| View, exit | B / Y, or the panel | Pinch or poke the panel |
| Table height | Left stick up / down in 5 cm steps; stick press resets | |

**Rumble** (controllers): every table's own events rumble the controllers: bumpers, slingshots, targets, rollovers, spinners, rail hits (on the side they happen), the launch (right hand, stronger with more pull), ramps and orbits, locks, ball saves, nudges, tilt warnings and tilt, drains, skill shots, jackpots, extra balls and multiball. Stronger patterns aren't cut off by weaker ones, and a short cooldown keeps fast rallies from becoming a constant buzz. The panel's RUMBLE button cycles FULL / LOW / OFF, remembered on the device. Hands have no motors, so hand players get the glowing buttons and the sound instead.

**Meta VR Glasses field of view** (70° x 66°, with essentials kept in the recommended 58° x 54° design area): the **Cabinet** and **Tabletop** views are sized so the whole playfield sits inside the design area when your eyes rest on it. Cabinet adds a text-only glance strip over the apron (score, ball and the current callout, plus a VIEW button) right where your eyes rest; on Tabletop the score panel itself sits inside the design area. **Overlook** is deliberately bigger than that view (a look-around view); on the glasses, stay on Cabinet or Tabletop. Placement is by angle in 3D, never by screen pixels. `tools/xr/fov-report.mjs <table folder>` prints every element's angle from where the eyes rest, per view.

On the Tabletop and Overlook views the table is too wide to reach both sides, so the flipper buttons and the knob stand on a small console at hand height in front of you. A floating panel beside the table shows the score, ball, goals and buttons. Hand and controller poses are read on the device only, to drive input.

Tested in the IWER headset emulator (Quest 3 profile) with controllers and with hands: all four tables enter VR, start, launch, flip, score and switch views; hands press both side buttons, pull the knob to launch and shove to nudge.
**Not yet tested on a Pico or Quest headset**; frame rate, hand-button timing and the bigger views need a real device check.

## Visual Pinball X 10.9

Visual Pinball X 10.9.0 (beta) adds a WebAssembly/WebGPU build that runs in a browser, a Meta Quest build, and an open
table format, the `.vpz` pack (JSON + glTF + the VBScript). The arcade is set up to use the web player:

- Put the official VPX 10.9 web build in `public/vpx/` (its page at `public/vpx/index.html`). The arcade detects it.
  Until then, **Play** on a table explains that the player is coming and the table stays saved.
- The arcade opens `vpx/index.html?arcade=1` in the game overlay and posts
  `{ type: 'evos-arcade:open-table', name, table }`, where `table` is a `File` (.vpx/.vpz/.vpxz) or a
  `FileSystemDirectoryHandle` (an unzipped .vpz pack). The VPX page needs a small listener for that message:
  write the table into its file system and start it with `-play`. Nothing is uploaded.
- VPX tables that recreate real machines often need that machine's ROM. ROMs and licensed artwork are not shipped with
  the arcade; players bring tables they have the right to use.
- Licensing: the VPX team has moved most of VPX to GPLv3+, but files without a GPLv3+ header remain under the old
  MAME-style licence (no commercial use). Check this before bundling the VPX player inside a paid app.

## Evo Gardens for Visual Pinball X 10.9

`public/vpx-tables/Evoland.vpz` is Evo Gardens as a Visual Pinball X 10.9 table (the `.vpz` pack format). It's built
from the Pillowfort table's own 3D scene and the theme park around it (see `tools/vpx/`) by `tables-src/evoland/vpx/build_vpz.py`, with the rules in
`tables-src/evoland/vpx/script.vbs`. Details, controls and what isn't ported yet: `tables-src/evoland/vpx/README.md`.

> File names still say Evoland (`public/vpx-tables/Evoland.vpz`, `tables-src/evoland/`). Renaming them to Evo Gardens is pending in code; the paths above are correct until then.

## Lodger Pinball for Visual Pinball X 10.9

`public/vpx-tables/Lodger.vpz` is Lodger Pinball as a Visual Pinball X 10.9 table. Its models, cabinet, rooms and
floors come from the Pillowfort table's own 3D scene (see `tools/vpx/`), built by `tables-src/lodger/vpx/build_vpz.py`,
with the rules in `tables-src/lodger/vpx/script.vbs`. Details: `tables-src/lodger/vpx/README.md`. Keep it to private
testing until the estate question for Lodger is settled, the same as the web table.

## SIGNAL (Robins' Hood) for Visual Pinball X 10.9

`public/vpx-tables/SIGNAL.vpz` is SIGNAL as a Visual Pinball X 10.9 table, built from the Pillowfort table's own 3D
scene, captured once per city, so the city around the cabinet changes city by city. LED screens show the city skyline
and the Robins. The crew are Robin; the villain is the Sheriff. Builder: `tables-src/signal/vpx/build_vpz.py`, rules:
`tables-src/signal/vpx/script.vbs`, details: `tables-src/signal/vpx/README.md`.

## PRISMATIC for Visual Pinball X 10.9

`public/vpx-tables/PRISMATIC.vpz` is PRISMATIC as a Visual Pinball X 10.9 table, built from the Pillowfort table's own
3D scene. Evo's 8 artworks and 6 style filters drive the playfield, backglass, art blades and backdrop: each mode
switches the art, and attract mode remixes it. The web HUD becomes LED glyph panels on the backbox, the playfield and
two cabinet LED walls. Video mode, secrets, 2P Versus and the Tycoon shop are in. Builder:
`tables-src/prismatic/vpx/build_vpz.py`, rules: `tables-src/prismatic/vpx/script.vbs`, details:
`tables-src/prismatic/vpx/README.md`. The web table itself is `public/tables/prismatic/` (source in
`tables-src/prismatic/`).

## From Pillowfort to VPX: the tools

`tools/vpx/` captures a web table's live three.js scene and turns it into VPX primitives, so the VPX tables keep the
art and 3D design of the Pillowfort builds. See `tools/vpx/README.md`.

## Repo, builds and test links

- `main` is the branch the Pico Pinball submission is managed from.
- Test builds are hosted on Evo's own websites (URL: TBD). GitHub Pages is no longer the test host:
  `.github/workflows/deploy.yml` still publishes `dist/` to Pages and should be turned off or pointed at Evo's site.
- `npm run build:preview` makes the solo, flat-screen review build used for Claude artifact previews (no tables, no multiplayer).
- `tables-src/` keeps each table's original Pillowfort TypeScript.

## Deploy targets

- **Open web / any static host:** upload `dist/` over HTTPS (WebXR needs a secure context).
- **VIVERSE:** upload the `dist/` folder as a zip. It totals about 111 MB, mostly Lodger's textures, so check the current VIVERSE upload limit first.
- **Arrival.space:** link the hosted URL. A GLB export of the room (as done for the XR Guild Hall) is a later step; strip iridescence-style extensions before exporting for PlayCanvas/WebGPU.
- **Pico store / competition:** host `dist/` on Evo's own website, then package as a PWA/TWA (IWSDK `iwsdk-pwa-packaging` skill) or follow Pico's WebXR app submission steps.
- **AltspaceVR** shut down in March 2023, so it's not a target.

## Placeholders and open items

- **Califa now uses Evo's real art**: the lowrider script "Califa / Build Your Town Life" logo on the marquee (over a sunset backing I made), side panels and bay header, and the Golden Hour Cruise and Make It Dance posters on the screen.
- **Coming-soon art is typographic placeholder art I generated**, not approved artwork: marquees, side art and screens for Leader Legacy, Town Life + Dance Battle, Spectral and Design Elements. Drop the real files into `public/art/<id>/` and reference them in `games.json`.
- **Spectral** is shown as an upright video-game cabinet because its format wasn't specified.
- **Design Elements** is shown as a whitewood (prototype) pinball machine.
- The **playfield toys** (bumpers, ramps, flippers) on the cabinets are a generic decorative layout, not each table's real layout. Lodger's cabinet playfield is its wood texture with the hand-drawn map art as an inlay.
- **Snack bar menu** items are decorative set dressing.
- Lodger's cabinet uses only the title "Lodger Pinball" while the estate conversation is pending.
- The tables still load Google's Pillowfort storage script (and the Evo Gardens table's touch-gamepad script) from gstatic.com, so they need a connection for those features.
- Some networks block direct peer-to-peer connections; adding a TURN server (Trystero `turnConfig`) will be needed for reliable public multiplayer.
- Blocks last for the current visit only (identities are throwaway by design).
- Meta's `metavr` CLI was removed from the scaffold because it collects usage data and is Quest-only; re-add with `npm i -D @meta-quest/metavr` if wanted.

## Project map

```
public/games.json          machine list (bays, status, art, colours)
public/worlds.json         world doors on the front wall
public/tables/<id>/        the playable Pillowfort tables (CDN imports rewritten to /vendor)
public/vendor/             three.js 0.186.1 + Rapier 0.21.0 (MIT / Apache-2.0)
public/art/<id>/           cabinet art cut from each table's own textures
src/index.ts               world creation, arcade build, systems, UI, presence wiring
src/arcade/room.ts         room shell, lounge, sign, jukebox, snack bar, booths, colliders, lights
src/arcade/pinball.ts      procedural pinball machine (open bay = hologram)
src/arcade/upright.ts      procedural upright cabinet (open bay = hologram)
src/arcade/textures.ts     canvas textures: carpet, murals, marquees, DMD, nameplates
src/arcade/kit.ts          shared materials, neon tubes, static batcher
src/arcade/portals.ts      world doors (googie arch, swirling view, sign)
src/arcade/brand.ts        XRGuide + Realitycraft wall logos
src/arcade/custom-decor.ts the player's neon sign, visitors' signs, art frames
src/custom/*.ts            My Arcade storage, sign filter, VPX table hand-off
src/ui/my-arcade.ts        the My Arcade panel
src/systems/*.ts           attract mode + play, flat look controls, presence avatars
src/net/presence.ts        presence transports + validation
src/ui/overlay.ts          splash/consent, HUD, game overlay, people & safety panel, joystick
```

After the split: `public/tables/`, `public/vpx-tables/`, `public/vendor/`, `tables-src/`, `tools/vpx/` and `tools/xr/` stay here.
`src/`, `public/games.json`, `public/worlds.json` and the cabinet art in `public/art/` move to EvosArcade.

## Arcade code moving to EvosArcade

Everything in this section belongs to the **Evo's Arcade** release and moves to
[LightLodges/EvosArcade](https://github.com/LightLodges/EvosArcade). It stays documented here until the move is done.

### The arcade building

A dayglow, blacklit googie arcade and social lounge built on the **Immersive Web SDK (IWSDK) 1.2.0**.
One build runs in a desktop browser, on phones and tablets, and in VR (Pico, Quest) over WebXR.

- **Pinball row (left wall):** Evo Gardens, SIGNAL, Lodger Pinball (all playable), Design Elements (coming soon, shown as a whitewood prototype), one open bay.
- **Upright row (right wall):** Califa (playable: loads the latest build from evo.ist), Leader Legacy, Town Life + Dance Battle, Spectral (coming soon), one open bay.
- **Lounge:** Orbit Lounge ring sofa under a boomerang canopy with an atomic sculpture, starlight booths, snack bar with stools, a jukebox that plays the tables' soundtracks, a slow colour-drifting dance floor, and the neon *Evo's Arcade* sign.

https://youtu.be/HAlpnEZwlMA?si=AqTiiOjv3eJ7s997

### Add or change a game

Everything about the machines lives in **`public/games.json`**; no code changes needed.

```json
{ "id": "califa", "bay": "R1", "kind": "upright", "status": "live",
  "title": "Califa", "subtitle": "Build Your Town Life",
  "url": "https://evo.ist/califa/play/index.html",
  "art": { "marquee": "art/califa/marquee.jpg", "screens": ["art/califa/screen-1.jpg", "art/califa/screen-2.jpg"], "logo": "art/califa/logo.png" },
  "colors": { "cabinet": "#2b0f2e", "trim": "#f2b544", "glow": "#ff6f91", "accent": "#ffb347" } }
```

- `bay`: `L1`-`L5` pinball row, `R1`-`R5` upright row. More bays continue down each wall (`L6`, `R6`...).
- `status`: `live` (plays), `coming-soon` (info card), `open` (glowing wireframe placeholder).
- Pinball art: `backglass`, `playfield`, `side`, optional `topper`. Upright art: `marquee`, `screen` or `screens` (a list that cross-fades every 6 s), and `logo` (a transparent PNG used on the side panels and the bay header).
- A local table goes in `public/tables/<id>/` with `url: "tables/<id>/index.html"`.
- A game hosted elsewhere (like Califa on evo.ist) can use its full `https://` URL. It opens in the same overlay, with an
  **Open in its own tab** button in case that site refuses to be shown inside another page. For VR inside the overlay,
  the game's own site must allow it (the overlay already grants `xr-spatial-tracking`).

### World doors (portals to other WebXR worlds)

Googie arch doors on the front wall, either side of the entrance, lead to Evo's other worlds. They live in
**`public/worlds.json`**:

```json
{ "id": "xrguildhall", "slot": "F2", "title": "XR Guild Hall", "subtitle": "VR Library, Gardens & Events",
  "host": "Arrival.Space", "url": "https://arrival.space/xrguildhall",
  "preview": "art/worlds/xrguildhall.jpg", "card": "art/worlds/xrguildhall-card.jpg",
  "colors": { "glow": "#ff2fa8", "accent": "#f6c344" } }
```

- `slot`: `F1`/`F3` left of the entrance, `F2`/`F4` right. Two slots are free for the next worlds.
- `preview` is shown through the arch (portrait, about 3:4); `card` is the wide image in the confirm dialog.
- Walk up and press **E**, tap the on-screen prompt, or click/point at the door. A "you're leaving the arcade" card
  shows the full address; the world opens in a **new tab** so the arcade stays open. In VR the headset session ends
  first, then the card appears (a WebXR session can't hand over to another site).
- Only `https://` addresses are accepted.
- Current doors: **Sea Lions Fan Rink** (arrival.space/sealions) and **XR Guild Hall** (arrival.space/xrguildhall).
  Their preview images are the worlds' own share images from Arrival.space.

### Brand marks

- **XRGuide logo** (from the xrguide project's transparent logo) on the left wall past the pinball row: a see-through
  acrylic sign with a soft gold glow that breathes slowly (about 8 s, no flashing).
- **Realitycraft gem** (the crystal "Reality Craft" sticker) on the right wall between the clock and the snack bar.
- Positions and glow colours are in `src/arcade/brand.ts`.

### My Arcade (each player's own setup)

The **My Arcade** button (top of the screen) lets every player make the arcade theirs. It's saved in their browser
(IndexedDB) on their device. Nothing is uploaded.

- **Neon sign:** their name or a few words (up to 22 characters), 8 colours, 4 letterings. It lights up on the back
  wall above the starlight booths. In a room with others, the sign's words and colour go out with their profile and
  show to the others in a row of up to 3 visitors' signs under their own. Signs from others pass a word filter on
  arrival. Hide or Block on a person also hides their sign, and People & Safety has **Hide visitors' neon signs**.
  The filter is a starter list. A public launch still needs a real report-and-review process.
- **My music:** audio files added to the jukebox, heard only by that player.
- **My art:** up to 4 pictures, framed on the side walls by the entrance, seen only by that player.
- **My games:**
  - a web game by its `https://` link (opens in the game overlay, like Califa);
  - Visual Pinball X tables: `.vpx`, `.vpz` packs and `.vpxz` bundles, added as files;
  - **Open my tables folder** (Chrome and Edge on a computer): picks a folder and finds every table in it, up to
    3 folders deep. The folder is remembered and re-read each visit. This is the web's version of "scan the device".
    Other browsers add files one by one; a native headset build can scan its storage.
- Clicking an **open bay** opens My Arcade's games list.
- Limits are in `src/custom/store.ts` (`LIMITS`).

### Multiplayer presence

The visitor picks **Hang out with others** or **Solo** on the first screen. Nothing is shared in Solo.

| Shared with others in the room | Never shared |
|---|---|
| Chosen name and colour | Voice, camera, text chat |
| Head (and hand, in VR) position at 12 Hz | Any persistent ID (fresh throwaway identity each visit) |
| Which arcade game they're playing | Anything stored on a server |
| Preset emotes 👋 ⭐ 🎉 ❤️ 😂 👏 | |

- Transport: [Trystero](https://github.com/dmotz/trystero) 0.27, serverless WebRTC. Public Nostr relays only introduce peers; data then flows peer-to-peer and end-to-end encrypted. As with any peer-to-peer app, people in a room can see each other's IP address. The first screen says so.
- Safety tools: personal space bubble (on by default), hide or block a person, hide everyone, leave room. Incoming data is validated: names cleaned and capped at 18 characters with links stripped, colours and game status checked against allowlists, positions clamped to the room, emotes rate-limited.
- Rooms cap at 24 people, and up to 16 avatars are drawn (the nearest ones).
- `src/net/presence.ts` defines a `PresenceTransport` interface, so a VIVERSE presence or Colyseus adapter can replace Trystero without touching the rest.

### Performance

Everything is procedural (canvas textures, code-built geometry) and static meshes are merged by material at load:
1,148 meshes become about 300 objects, and a typical view is **55-85 draw calls and ~110k triangles**. There are no real-time shadows and no post-processing. Neon glow is faked with additive halos, and reflections come from an environment map of the room baked once at load.
Not yet measured on a Pico or Quest headset: do that before submission.

### Comfort, accessibility and ethics checklist (XR Guild)

- [x] Teleport + snap turn by default in VR. Slide is available through IWSDK locomotion with a comfort vignette in the headset.
- [x] No forced camera motion. All light animation is slow: chase lights 5-6 Hz on small bulbs only, colour drifts over ~1.5 s, blink text at 0.6 Hz. No full-field flashing.
- [x] Comfort rating: **Comfortable**.
- [x] Pointer / click / tap fallback on every machine, plus a walk-up prompt and the E key.
- [x] Everything is reachable standing; machines have floor stand points.
- [x] Visible affordances: hover label above each machine, lit start buttons, glowing floor pools.
- [x] Mics never requested; no gaze, hand-joint or camera data shared.
- [x] Multiplayer is opt-in with plain-language disclosure; name, colour and mode are kept on the device only.
- [x] Runs from a URL over HTTPS; open formats (glTF-ready, JPG/PNG, MP3).
- [ ] Gaze-and-pinch input path (IWSDK 1.x): not wired yet.
- [ ] Headset test on Pico and Quest at target refresh rate.
