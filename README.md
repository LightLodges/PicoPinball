# Evo's Arcade

A dayglow, blacklit googie arcade and social lounge built on the **Immersive Web SDK (IWSDK) 1.2.0**.
One build runs in a desktop browser, on phones and tablets, and in VR (Pico, Quest) over WebXR.

- **Pinball row (left wall):** Evoland, SIGNAL, Lodger Pinball (all playable), Design Elements (coming soon, shown as a whitewood prototype), one open bay.
- **Upright row (right wall):** Califa (playable: loads the latest build from evo.ist), Leader Legacy, Town Life + Dance Battle, Spectral (coming soon), one open bay.
- **Lounge:** Orbit Lounge ring sofa under a boomerang canopy with an atomic sculpture, starlight booths, snack bar with stools, a jukebox that plays the tables' soundtracks, a slow colour-drifting dance floor, and the neon *Evo's Arcade* sign.

## Run it

```bash
npm install
npm run dev        # IWSDK managed dev session with the IWER headset emulator
npm run build      # static site in dist/
npx vite preview   # serve dist/ over HTTPS locally
```

Controls: **WASD / arrows** walk, **drag** to look, **Q / R** turn, **click** a machine or press **E** when standing at one.
On a phone: left stick walks, drag looks, tap a machine. In VR: teleport + snap turn by default, point and pull the trigger on a machine.

URL options: `?room=<name>` joins a named room (share it with friends for a private hangout), `?transport=local` tests multiplayer between tabs in one browser, `?debug` exposes `window.__arcade`.

## Add or change a game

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

## World doors (portals to other WebXR worlds)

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

## Brand marks

- **XRGuide logo** (from the xrguide project's transparent logo) on the left wall past the pinball row: a see-through
  acrylic sign with a soft gold glow that breathes slowly (about 8 s, no flashing).
- **Realitycraft gem** (the crystal "Reality Craft" sticker) on the right wall between the clock and the snack bar.
- Positions and glow colours are in `src/arcade/brand.ts`.

## My Arcade (each player's own setup)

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

## Evoland for Visual Pinball X 10.9

`public/vpx-tables/Evoland.vpz` is Evoland as a Visual Pinball X 10.9 table (the `.vpz` pack format). It's built
from the Pillowfort table's own 3D scene and the theme park around it (see `tools/vpx/`) by `tables-src/evoland/vpx/build_vpz.py`, with the rules in
`tables-src/evoland/vpx/script.vbs`. Details, controls and what isn't ported yet: `tables-src/evoland/vpx/README.md`.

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

## How play works

Tables open full-screen in an overlay with a **Back to Arcade** button. They are the original Pillowfort three.js pages, with three.js 0.186.1 and Rapier 0.21.0 stored locally in `public/vendor/` instead of loaded from a CDN.
In VR, choosing a live table leaves the arcade's headset session and opens the table; press **Enter VR** on the table to play it in the headset.

## VR pinball (all three tables)

`public/xr/pinball-xr.js` is one shared VR layer that loads beside each table's own bundle. It does not change the game code:
it captures the table's renderer, runs the table's frame loop inside the WebXR session, renders without bloom in the headset,
and turns controller and hand input into the controls each table already reads. Each table's settings are a
`window.PINBALL_XR` block in `public/tables/<id>/index.html`.

**Views** (B / Y, or a left middle-finger pinch, to switch; each switch fades through black):

| Evoland | SIGNAL | Lodger Pinball |
|---|---|---|
| Arcade stance (real size) | Arcade stance (real size) | Arcade stance (real size) |
| Full table | Close-up | Full table |
| Giant table | Wide city | Low tilt |
| Overhead | Overhead | Overhead |
| | Giant table | Giant table |

Views come from each table's own Pillowfort camera presets, held still in VR: no ball-follow camera and no camera shake in the headset.

**Controls**

| | Controllers | Hand tracking |
|---|---|---|
| Flippers | Left / right trigger or grip (with a haptic tick) | Left / right thumb-index pinch |
| Start, launch | A or X, or pull the right stick back and release | Right thumb-middle pinch, release to launch |
| Change view | B or Y | Left thumb-middle pinch |
| Nudge | Click a stick, or a quick shove (Lodger: shove left / right for side nudges) | A quick shove of either hand |
| Height | Left stick up / down in 5 cm steps | |

A floating panel shows the score, the ball, the current view and these controls. Hand and controller poses are read on the device only, to drive input.

Tested in the IWER headset emulator (Quest 3 profile): all three tables enter VR, start, launch, flip, score and switch views.
**Not yet tested on a Pico or Quest headset**; frame rate and the giant-scale views need a real device check.

## Multiplayer presence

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

## Repo, builds and test links

- `main` is the branch the Pico submission is managed from.
- `.github/workflows/deploy.yml` typechecks, builds and publishes `dist/` to GitHub Pages on every push to `main`.
  One-time setup: **Settings > Pages > Build and deployment > Source: GitHub Actions**. The test link is then
  `https://lightlodges.github.io/PicoPinball/` (WebXR needs HTTPS, which Pages provides).
- `npm run build:preview` makes the solo, flat-screen review build used for Claude artifact previews (no tables, no multiplayer).
- `tables-src/` keeps each table's original Pillowfort TypeScript.

## Deploy targets

- **Open web / any static host:** upload `dist/` over HTTPS (WebXR needs a secure context).
- **VIVERSE:** upload the `dist/` folder as a zip. It totals about 111 MB, mostly Lodger's textures, so check the current VIVERSE upload limit first.
- **Arrival.space:** link the hosted URL. A GLB export of the room (as done for the XR Guild Hall) is a later step; strip iridescence-style extensions before exporting for PlayCanvas/WebGPU.
- **Pico store / competition:** host `dist/`, then package as a PWA/TWA (IWSDK `iwsdk-pwa-packaging` skill) or follow Pico's WebXR app submission steps.
- **AltspaceVR** shut down in March 2023, so it's not a target.

## Performance

Everything is procedural (canvas textures, code-built geometry) and static meshes are merged by material at load:
1,148 meshes become about 300 objects, and a typical view is **55-85 draw calls and ~110k triangles**. There are no real-time shadows and no post-processing. Neon glow is faked with additive halos, and reflections come from an environment map of the room baked once at load.
Not yet measured on a Pico or Quest headset: do that before submission.

## Comfort, accessibility and ethics checklist (XR Guild)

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

## Placeholders and open items

- **Califa now uses Evo's real art**: the lowrider script "Califa / Build Your Town Life" logo on the marquee (over a sunset backing I made), side panels and bay header, and the Golden Hour Cruise and Make It Dance posters on the screen.
- **Coming-soon art is typographic placeholder art I generated**, not approved artwork: marquees, side art and screens for Leader Legacy, Town Life + Dance Battle, Spectral and Design Elements. Drop the real files into `public/art/<id>/` and reference them in `games.json`.
- **Spectral** is shown as an upright video-game cabinet because its format wasn't specified.
- **Design Elements** is shown as a whitewood (prototype) pinball machine.
- The **playfield toys** (bumpers, ramps, flippers) on the cabinets are a generic decorative layout, not each table's real layout. Lodger's cabinet playfield is its wood texture with the hand-drawn map art as an inlay.
- **Snack bar menu** items are decorative set dressing.
- Lodger's cabinet uses only the title "Lodger Pinball" while the estate conversation is pending.
- The tables still load Google's Pillowfort storage script (and Evoland's touch-gamepad script) from gstatic.com, so they need a connection for those features.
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
