# Lodger Pinball for Visual Pinball X 10.9

`public/vpx-tables/Lodger.vpz` is Lodger Pinball as a Visual Pinball X **10.9** table pack (the open `.vpz`
format: JSON + images + sounds + VBScript). VPX 10.8 and older can't open `.vpz` files.

## Play it
- **Desktop (Windows / macOS / Linux):** VPX 10.9.0 Beta 2 or newer. Open `Lodger.vpz`.
- **Meta Quest / Pico / phones:** the VPX 10.9 standalone builds open the same file (copy it to the
  device's VPX tables folder).
- Keys: Left/Right Shift = both left / both right flippers (Lodger has 4), Enter = plunger, 1 = start.
  Flipping also moves the lit P-I-E letters.

## The look is the Pillowfort table's own
This version is built from the web table's live 3D scene, so its models and art are as designed and sit where they
sit in the web table: the cabinet and backbox (sawmill art, the topper, the clock), the lodge, the Pinecrest Diner
with its booths, jukebox, counter and customers, the living room, the timber study and the 777 casino room, the
sawmill, the roadhouse, the sheriff's cabin, the railcar, the pine trees, the white horse, the totem, the owls, the
ramps and the velvet portal. The playfield is the web table's own floors, rendered top-down.
The flippers follow the VPX flippers, the drop targets and owls sink when hit, the bookshelf door swings open and the
ceiling fan turns (faster while the Red Lodge is open).

## Rebuild it
```
node tools/vpx/capture_scene.mjs lodger /tmp/cap/lodger --topdown -13.2,-21.5,13.2,15.2,0.09,48
python3 build_vpz.py ../../../public/tables/lodger /tmp/cap/lodger <vpx 10.9 source>/src/assets/blankTable.vpz <out dir>
```
`build_vpz.py` reads Lodger's layout (from `src/physics.ts`), the captured scene, the sounds; `script.vbs` is the rules.
Scale: 69.44 VPU per Lodger unit, so Lodger's ball matches VPX's standard ball and every part keeps its size.

## What's in it
The main field, the Timber Study and 777 casino room on the left, and the Pinecrest Diner on the right;
4 flippers, 9 bumpers (Pine, Cedar, Stump, the two coils, Espresso, Burger, Booth, Study Lamp), 3 slingshots,
14 drop targets in 4 banks (including the 3 Red Lodge curtains that pop up), about 40 stand-up targets,
the Cellar, Booth and Owl Cave hideaways, the Velvet Portal, the Golden Pearl, the Lockers kickback,
P-I-E lanes, the Millrace and Upper Clue rollovers, the Waterfall (Sheriff), Cedar Ridge (Timberline) and
Roadhouse ramps, 23 insert lights, the backglass, and all 101 of Lodger's sounds, voice lines and story clips.

Rules:
- Mirror Seals: the Waterfall and Cedar Ridge ramps, the Cellar and Booth hideaways, a lit Owl Cave, the
  Lockers, the Timber Study (all 3 study targets) and the Border target each give one seal. 3 seals light the
  lock at the Velvet Portal; lock 2 balls for Mirror Multiball (ramp jackpots 50,000).
- With no lock lit, the Velvet Portal opens the Red Lodge for 30 seconds: the lodge curtains pop up, the
  chair, lamp and statue score 25,000 each, and the Golden Pearl scores a 100,000 jackpot.
- Every 6th ramp starts Echoes of the Mill multiball.
- P-I-E lanes start Pie Time and the Meals edge target starts Meals on Wheels (each doubles scoring for
  20 seconds; together they make 4x). P-I-E also raises the bonus multiplier.
- The Owl bank lights the Owl Cave (50,000). The bookshelf switch opens the door to the Timber Study.
  The Lockers target lights the kickback in the left outlane. Tracker and Whisperer together give an extra ball.
- 777 slot machine: a random award. 8-second ball save once per ball. End-of-ball town bonus.
- A full plunge rides the hidden lane under the diner to the top arch; a weak one is relaunched. The bottom of
  the diner returns the ball to the plunger, and the diner floor slopes back toward its four doors, as on the
  web table.

## Differences from the web version (v0.1)
- The ramps carry the ball the way the web table does: a fast shot into the entrance takes the ball, and it
  comes out at the ramp's exit. The web ramps are drawn overhead but are not solid ramps yet.
- Not ported yet: the angel save, the outlane posts, the story mode chain, the finale and the smaller modes,
  the web table's light shows, DMD animations, score saving. Story clips play in order as seals are earned.
- Physics have been checked by an automated test player only. Flipper strength, kick speeds and the ramp
  entry speed (`RampSpeed` in the script) need tuning by a person playing it.

## Before sharing it publicly
Lodger uses names and lines that belong to its web version's world (for example the GOTTA LIGHT target and
voice line, WHITE HORSE). Keep this pack for private testing until the David Lynch estate question is settled,
the same as the web table.

## Tested
Built and run in VPX 10.9.0 Beta (built from the v10.9.0-7328 source, Linux, OpenGL): the table loads and
plays under `test-autoplay.vbs` (a test-only harness, not in the pack).
