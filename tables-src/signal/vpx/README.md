# SIGNAL (Robins' Hood) for Visual Pinball X 10.9

`public/vpx-tables/SIGNAL.vpz` is SIGNAL as a Visual Pinball X **10.9** table pack (`.vpz`). VPX 10.8 and older
can't open `.vpz` files.

## Play it
- **Desktop (Windows / macOS / Linux):** VPX 10.9.0 Beta 2 or newer. Open `SIGNAL.vpz`.
- **Meta Quest / phones:** the VPX 10.9 standalone builds open the same file (copy it to the device's VPX tables
  folder). In VR you stand in the city: the dioramas, the LED screens and the street are all around the cabinet.
- Keys: Left/Right Shift = flippers (the flippers also move the lit C-L-O-A-K letters), Enter = plunger, 1 = start.

## The look is the Pillowfort table's own
The VPX table is built from the web table's live 3D scene, so the art is as designed:
- the playfield mural, the cabinet, the brick walls and side panels, the civic row (TV station, courthouse, police
  station), the backbox marquee, the sling buildings, the mural wall, the graffiti portal, the bumpers, the spray can,
  the target cards with the Robins' portraits, the ramps and every sign and label;
- the city around the table: each city's own diorama (Oakland, Los Angeles, Atlanta, Minneapolis, Baltimore, Miami,
  Barcelona, Medellin), the skyline towers, the street lamps, the transit stop, the tech cabinets, the street artists,
  the first responder van and the street bird topper.

The city comes to life as you play:
- **The city changes with the game.** Each city's diorama, playfield decals, marquee and gate sign are their own
  pieces, and the script swaps them when the signal moves on (and cycles them in attract mode).
- **LED walls.** A stadium screen behind the backbox shows the current city's skyline (your city backdrops). Two side
  screens behind the dioramas show the Robins (cycling, and the one you just hit), the crest during the Sheriff's
  sweeps and the crew art in multiball.
- **Street life.** The bird on the topper bobs and turns, the responder van's lights flash during the Sheriff's
  sweeps and multiball, and the Robin cards sink into the playfield when you knock them down.

## Characters
- The five hooded crew portraits are all **Robin**. In text the crew lead is "ROBIN".
- **The Sheriff** replaces the Warden in all on-screen text ("THE SHERIFF'S SWEEP", "Sheriff's bounty").
- **Marian** (Robin's best friend) speaks the radio lines: city arrivals and missions, ball saves.
- **Will** speaks the comm relay and crew lines ("WILL // Relay 2 live", "WILL // THE DJ is on the signal").
- The recorded voice lines that say "Warden" play as recorded until you re-record them.

Giving the radio to Marian and the relays to Will is my placement, not from your film. Change it in `script.vbs`
(search for `MARIAN //` and `WILL //`).

## Rules (from the web table's PinballGame.ts)
- Eight cities, Oakland first. Missions: Food Run (4 orbits: Oakland, Barcelona), Heatwave (4 ramps in 36 s: L.A.,
  Miami), Rent Party (12 bumpers: Atlanta), Flood Cleanup (all 4 Street Gates: Minneapolis), Disappearing Wall (the
  moving lit shot 3 times: Baltimore, Medellin).
- A cleared mission opens the City Gate; shoot the right orbit to carry the signal to the next city. Street Gates,
  ramps and the mural also charge the gate. The Brick Portal moves the signal on when its charge is full.
- Orbits, ramps, the Upper Arch and the Tower Vault give supplies; bank them at the Community Fridge (and charge the
  shield).
- Tower Vault: 3 locks start Take Back the Block multiball. Vault jackpot plus the Sheriff's bounty, ramp jackpots
  (every third a super jackpot). The portal during multiball starts Crimson Swarm (5 balls).
- All four comm relays: a new crew role and multiball. C-L-O-A-K: multiplier +1 and a new crew role.
- Hit all five Robins for a Signal Rally (30 s, hit 4 lit shots).
- Collaborative mural: 4 stages, then 25,000, multiplier +1 and 2 gate charges.
- The Safe Zone Shield (the bar between the flippers) comes up from the shield targets and fridge deliveries.
- The Sheriff's sweeps: hit the flashing shot in time or he seizes the supplies you carry.
- Crew roles in order: Writer (tag shot), DJ, MC (12 s ball save), Dancer (kickback), Producer (extra live ball),
  Photographer (extra ball). All eight cities lit: Every Block Lit (3x scoring, 4 balls).

## Rebuild it
```
node tools/vpx/capture_scene.mjs signal /tmp/cap/signal \
  --state "window.game.switchCity(1)" --name city1  ...  --state "window.game.switchCity(7)" --name city7
python3 tables-src/signal/vpx/build_vpz.py /tmp/cap/signal <vpx 10.9 source>/src/assets/blankTable.vpz <out dir>
```
Set `CHROME_PATH` if Playwright's own Chromium isn't installed. `test-autoplay.vbs` is a test-only harness.

## Not ported yet (v0.1)
- The web table's animations beyond the ones above: swaying palm trees, the street artists' moves, the light shows,
  the city gate counter (the gate sign shows its starting text), the moving mural targets (they stay at their Oakland
  spots), the wall trapdoors, flow combos, the DJ's 2x combos and the hip-hop stems.
- Physics have been checked by an automated test player only. Flipper strength, kick speeds, the ramp and subway
  entry speeds (`RampSpeed`, `SubwaySpeed`) need tuning by a person playing it.

## Tested
Built and run in VPX 10.9.0 Beta (built from the v10.9.0-7328 source, Linux, OpenGL): the table loads, passes VPX's
table audit, and plays through full games under the test harness (missions cleared, cities switched, crew recruited,
alerts and multiball).
