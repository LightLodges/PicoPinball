# Table source (Pillowfort exports)

TypeScript source for the four playable tables, as exported from Pillowfort, plus the shared VR kit. The playable
builds live in `public/tables/<id>/` (`dist/bundle.js` plus assets), and the arcade serves those.

## VR (`xrkit/xrkit.ts`)

Each table builds the shared WebXR kit into its own bundle (look for `setUpXR` / `new XRKit` in its source). The kit
leaves the web and phone versions as they were and adds:

- an **Enter VR** button wherever the browser offers immersive VR; the game loop runs from `renderer.setAnimationLoop`
  so it keeps running in the headset;
- three switchable views: **Cabinet** (real size, about 0.5 m playfield, front edge at 0.9 m), **Tabletop** and
  **Overlook**; the room scales around the table so its floor stays at the player's real floor, and cabinet legs
  stretch to reach it (tables with nothing underneath get VR-only legs or a plinth);
- **controllers**: triggers flip, right grip launches, left grip nudges, A/X starts or launches, B/Y switches view,
  left stick up/down raises or lowers the table, stick press resets the view;
- **hand tracking** (Quest, Pico, Meta VR Glasses): a quick downward strike of either hand flips that side, anywhere,
  and the flipper stays up while the hand stays low (lift to drop); flipper buttons on the cabinet sides pressed with
  a fingertip; a plunger knob at the front right that you grab, pull toward you and let go (the pull sets the power); an open-palm shove on the cabinet
  front nudges (the table's tilt rules still apply); on the bigger views the same controls stand on a console at
  hand height; panel buttons can be pinched or poked;
- a floating score panel beside the table;
- opened with `?vr=1` (the arcade does this from a headset): a big Enter VR prompt, and the browser's own session
  offer where it has one; `&from=arcade` adds a way back to the arcade.

## Building

Bundle with esbuild, keeping three.js and Rapier external (the import map points at `../../vendor/`):

```
E="node_modules/.bin/esbuild --bundle --format=esm --target=es2020 --external:three --external:three/addons/* --external:@dimforge/rapier3d-compat"
$E tables-src/prismatic/src/main.ts --outfile=public/tables/prismatic/dist/bundle.js
$E tables-src/evoland/src/main.ts --sourcemap=inline --outfile=public/tables/evoland/dist/bundle.js
$E tables-src/signal/src/main.ts --sourcemap=inline --outfile=public/tables/signal/dist/bundle.js
$E tables-src/lodger/src/main.ts --minify --outfile=public/tables/lodger/dist/bundle.js
```

## Testing

- `tools/xr/check-xr.mjs <table folder> <out> [views]`: enters VR in an emulated Quest 3 (IWER), starts, launches,
  flips and saves a picture of every view.
- `tools/xr/check-hands.mjs <table folder> <out> [view]`: the same with bare hands: pinches the knob to start, presses
  both side buttons, strikes down with each hand (holds low, then lifts), lowers a hand slowly (must not flip), grabs
  and pulls the knob to launch and shoves the cabinet.
- `tools/viverse/check.mjs <packaged folder>`: desktop and phone, with no outside requests.

| id | Table | Pillowfort title link |
|---|---|---|
| evoland | Evoland | (from Pillowfort) |
| signal | SIGNAL | (from Pillowfort) |
| lodger | Lodger Pinball | labs.google.com/pillowfort/title/62596d8d-b405-4971-a0a8-d11e4e84e324 |
| prismatic | PRISMATIC | labs.google.com/pillowfort/title/2bf6c16a-b76a-4c3d-8171-de2b1f1ef497 |
