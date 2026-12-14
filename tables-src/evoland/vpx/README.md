# Evoland for Visual Pinball X 10.9

`public/vpx-tables/Evoland.vpz` is Evoland as a Visual Pinball X **10.9** table pack (the new open `.vpz`
format: JSON + images + sounds + VBScript). VPX 10.8 and older can't open `.vpz` files.

## Play it
- **Desktop (Windows / macOS / Linux):** VPX 10.9.0 Beta 2 or newer. Open `Evoland.vpz`.
- **Meta Quest / Pico / phones:** the VPX 10.9 standalone builds open the same file (copy it to the
  device's VPX tables folder).
- Keys: Left/Right Shift = both left / both right flippers (Evoland has 4), Enter = plunger, 1 = start.
  Flipping also moves the lit E-V-O letters.


## The look is the Pillowfort table's own
This version is built from the web table's live 3D scene, including the theme park built around the table: the
cabinet and backbox, the rides and their signs, the coaster tracks, the shops, the carousel (it turns), the Ferris
wheel, the plaza, the arches, the monorail river and the crowd. The playfield is the web table's own floor art,
rendered top-down. The flippers follow the VPX flippers and the drop targets sink when hit.

Rebuild:
```
node tools/vpx/capture_scene.mjs evoland /tmp/cap/evoland --topdown -9.6,-13.8,11.8,13.4,0.09,56
python3 build_vpz.py ../../../public/tables/evoland /tmp/cap/evoland <vpx 10.9 source>/src/assets/blankTable.vpz <out dir>
```

## Rebuild it
```
python3 build_vpz.py ../../../public/tables/evoland <vpx 10.9 source>/src/assets/blankTable.vpz <out dir>
```
`build_vpz.py` reads Evoland's layout (from `src/tableConfig.ts`), art and sounds; `script.vbs` is the rules.
Scale: 73.5 VPU per Evoland unit, so the ball matches VPX's standard ball and every part keeps its size.

## What's in it
4 flippers, 3 bumpers + Bumper Cars, 2 slingshots, 5 shop targets, 2 drop-target banks (6), Carousel and
Whirlwind spinners, 8 saucers/scoops (Manor, Funhouse, Drop Tower, Ferris Wheel, Log Flume, Monorail,
Safari, Aurora Tower), Car Ride rollover, Swing Ship and Scrambler targets, E-V-O lanes, 4 coasters,
2 train tunnels, 25 insert lights, Evoland's playfield and backglass art and all 95 of its sounds and voice lines.

Rules: ride all 18 rides for Grand Park Champion (250,000); E-V-O lights the Funhouse lock, 2 locks start
Fright Night 3-ball multiball (coaster jackpots 25,000, Manor super jackpot 100,000); a drop bank scores
15,000, both banks light the extra ball at the Photo Pavilion; V-lane skill shot 10,000; 8-second ball save
once per ball; end-of-ball park bonus = rides x 1,000 x bonus multiplier (E-V-O and Aurora raise it, up to 5x).

## Differences from the web version (v0.1)
- The 4 coasters, 2 train tunnels and the Monorail carry the ball the way the web table does: a fast shot into
  the entrance takes the ball, the ride plays, and the ball comes out at the ride's exit. The coaster tracks
  are drawn overhead but are not solid ramps yet (as solid ramps they would cross the spinner and drop tower).
- Not ported yet: the storm/park-hours modes, the Manor pendulum, the animated rides and the coaster ball
  animation, DMD animations, score saving.
- Physics have been checked by an automated test player only. Flipper strength, kick speeds and the
  coaster entry speed (`RideSpeed` in the script) need tuning by a person playing it.

## Tested
Built and run in VPX 10.9.0 Beta (built from the v10.9.0-7328 source, Linux, OpenGL): the table loads, passes
VPX's audit, and plays complete 3-ball games under `test-autoplay.vbs` (a test-only harness, not in the pack).
