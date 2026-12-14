# PRISMATIC for Visual Pinball X 10.9

`public/vpx-tables/PRISMATIC.vpz` is PRISMATIC as a Visual Pinball X **10.9** table pack (`.vpz`). VPX 10.8 and
older can't open `.vpz` files. Art & Design by Evo. Creative Commons: CC BY (the attribution plaque on the cabinet
front is kept).

## Play it
- **Desktop (Windows / macOS / Linux):** VPX 10.9.0 Beta 2 or newer. Open `PRISMATIC.vpz`.
- **Meta Quest, Pico, phones:** the VPX 10.9 standalone builds open the same file (copy it to the device's VPX
  tables folder). In VR, the two cabinet LED walls stand to your left and right.
- Keys: Left/Right Shift = flippers, Enter = plunger, 1 = start, Left/Right Ctrl = left/right magna save.

| | Attract | In a game | Between balls (Tycoon shop) |
|---|---|---|---|
| Left flipper | next playfield artwork | flipper (moves the lit E-V-O lanes; aims the skill shot while the ball waits) | next upgrade |
| Right flipper | next backglass artwork | flipper | buy |
| Left magna | next style filter | next mode | |
| Right magna | 1P / 2P | Prismatic Source or Retro Wizard Mode when ready | |
| Plunger | | hold and release (see the skill shot) | play the next ball |
| Start | start | press again on ball 1 to add player 2 | |

## The look is the Pillowfort table's own
The table is built from the web table's live 3D scene (`tools/vpx/`), so the design is as made: the cabinet, the
mitred chrome rails, the three wrap-around habitrail ramps, the crystal guardian and its jaw, the crystal crown, the
PRISM, PULSE and VOLT bumpers, the Underground Vault and its locking wheel, the Obsidian Grotto, the Alpha and Omega
portals, the Lorentz flux trap, the twin spinners, the B-A-L-L-S and S-T-E-E-L banks, the pop-up targets, the side lane
save posts, the slingshots, the plunger meter, the backbox, the topper, the attribution plaque, the floating crystals,
the labradorite floor and the panoramic backdrop.

**Your art.** The 8 artworks drive the playfield, the backglass, the art blades and the panoramic backdrop, the same
way the web table maps them (cover crop on the playfield, mirrored tiles on the blades, the backdrop's own tint). Each
of the 6 style filters (Original, Prism Chrome, Neon Visor, Cyber Holo, Solar Synth, Ultraviolet) is baked from the
web's own CSS filter definition in `src/config.ts`, so every artwork exists in every style (48 combinations):
- **Modes switch the art:** Prism Rush = Prism Portal / Prism Chrome, Vault Heist = Prism Citadel / Cyber Holo,
  Crystal Cavern = Spectrum Sphere / Ultraviolet, Neon Overdrive = Chromatic Pulse / Solar Synth, Cyber Grid =
  Horizon Vision / Neon Visor, Prismatic Source = Summit Spectrum / Prism Chrome. The playfield light overlay changes
  with the mode too (Cyber Grid's grid, the mode labels).
- **Remix in attract:** the flippers cycle the playfield and backglass artworks, left magna cycles the style.

**Moving parts.** The flippers, spinners, pop-up targets (they sink), the B-A-L-L-S drops, the side save posts (they
retract), the vault and grotto lids (they swing open), the guardian's jaw (open = the glowing tongue ramp), the crystal
crown, the portal cores and the flux trap all follow the game. A chrome ball rides each wrap-around ramp.

**LED panels (the HUD).** The web HUD becomes LED glyph panels:
- the backbox's two screens: player, ball, multiplier and credits; locks and vault progress;
- the playfield centre label: multiplier and mode (and the plunger meter while you pull);
- two cabinet LED walls: scores, ball, mode and rule, mission or shot multiplier; portal, source, wizard, credits,
  clues, extra ball, magnet saves and the latest callout. Video mode and the Tycoon shop play on the left wall.

## Rules (from the web table's physics.ts, config.ts, secrets.ts and videoMode.ts)
- **Skill shot.** Hold the plunger: the pull swings between 16% and 100%. Release in the gold sweet spot (62-78%,
  the centre label turns gold) for a precision launch aimed at the lit lane. Any E-V-O lane within 3.6 s = skill shot
  (10,000); the lit lane = super skill shot (20,000, +1x); precision + lit lane = 30,000.
- **E-V-O lanes** raise the multiplier (up to 8x) and open the grotto. The flippers rotate the lit letters.
- **Ramps.** 8 ramps (6 in Vault Heist) open the Underground Vault. Vault shots lock balls; lock 3 starts Trinity
  Multiball. Ramp combos: crossover, spiral chain and the full perimeter trifecta raise the shot multiplier.
- **The guardian.** Two hits open its jaws (one in multiball). The open mouth: jackpots and physics modifiers in
  multiball, the vault in single ball, the extra ball when lit.
- **Banks.** B-A-L-L-S (drops) and S-T-E-E-L (standups) open the Obsidian Grotto; caves start missions and clues.
  Every 4th trap door shot in single ball starts **video mode** (catch the prism cores with the flippers).
- **Portals** charge from almost every switch; warp Alpha <-> Omega. With 2 locks, portal warps start 2- and 4-ball
  multiballs. The **Lorentz flux trap** holds the ball and fires it back.
- **Missions** (Crystal Canyon Hurry-up, Spectrum Frenzy, Quad Ramp Rush, Guardian Awakening, Portal Expedition),
  **secret clues** (4), the **10-piece board** (Spectrum Bonus), **extra ball** (all three banks, then a ramp streak,
  then the open mouth), side lane saves, sling tiers and the end-of-ball sling bonus.
- **Secrets and easter eggs:** Precision Calibrator, Secret Vault Surge, Prism Overclock, Chrome Resonance (L-R-L-R-L-R
  with the ball waiting), Prism Echo Chamber (5 ramps), Chromatic Overdrive (10), Master Ramp Vault (15).
- **Modes:** three objectives master a mode (missions, bank completions, 6-ramp combos, Prismatic Source).
- **Prismatic Source:** charge to 100%, then the centre ramp (or right magna): 4 balls, 3x scoring, 25 s.
- **Retro Wizard Mode:** master all 6 modes, 18 ramps, 3 warps, 2 multiballs and 2 missions; then the vault, the
  mouth or right magna: 4 balls, 5x, ramps are Dispersion Surges, 22 s.
- **Tycoon:** 1 credit per 12,000 points. Between balls, spend credits on Ramp Overdrive, Bumper Surge, Modular Art,
  Prism Lighting, Ball Saver, Portal Boost, Magnet Save (the centre drain magnet) and Wizard Shortcut.
- **2P Versus:** players alternate balls, the scores are on the left LED wall, the winner is called at game over.

## What changed from the web table, and why
- **Meteor storm.** The web storm drops glowing debris onto the playfield. VPX has no moving debris here, so during
  the storm the bumpers, the spinners and the guardian smash the debris (same scoring).
- **Mode select.** The web picks modes with keys 1-6 or the side panel; here left magna cycles them in a game.
- **Physics modifiers** (Turbo Flippers, Low-G, Hyper Gravity, Super Elastic) keep their score multipliers and labels;
  they do not change the VPX physics.
- **Launch.** The web plunger is a timed swing, not a spring, so the script launches the ball at the web's speeds.
  The precision lane speeds are tuned for this table (E 1600, V 1540, O 1495 px/s; the web's are 1595, 1540, 1566).
- The web's 3D camera views, the AI science overlays, the backglass decal and front art catalogues, and the custom
  video mode prompt are not ported.

## Build it
```
node tools/vpx/capture_scene.mjs prismatic /tmp/cap/prismatic \
  --state "window.game.setGameMode('vault_heist')" --name vault_heist \
  --state "window.game.setGameMode('crystal_cavern')" --name crystal_cavern \
  --state "window.game.setGameMode('neon_overdrive')" --name neon_overdrive \
  --state "window.game.setGameMode('cyber_grid')" --name cyber_grid \
  --state "window.game.setGameMode('prismatic_source')" --name prismatic_source
node tools/vpx/capture_scene.mjs prismatic /tmp/cap/prism2 --state "window.game.startNewGame(1)" --name closed \
  --state "window.game.openCreatureMouth()" --name open --topdown -5.46,-9.06,5.46,9.06,0.09,100
python3 tables-src/prismatic/vpx/build_vpz.py /tmp/cap/prismatic /tmp/cap/prism2 <blankTable.vpz folder> <out dir>
```
`test-autoplay.vbs` is a test harness (not shipped): append it to the pack's `script.vbs` and add an `APTick` timer.

## Size
14 MB file. The 48 art and style images make the GPU budget about 256 MB uncompressed (VPX audit). If a standalone headset
struggles, the first thing to cut is the style count (`STYLES` in `build_vpz.py`).
