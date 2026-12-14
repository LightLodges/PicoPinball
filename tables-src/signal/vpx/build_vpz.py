#!/usr/bin/env python3
"""
Builds SIGNAL (Robins' Hood) as a Visual Pinball X 10.9 table pack (.vpz).

- Physics come from SIGNAL's own src/tableLayout.ts (web units: 540 x 920 px, ball radius 11.5 px). Scale: VPX's
  standard ball (radius 25 VPU) matches the web ball, so 1 px = 2.174 VPU.
- The look comes from the Pillowfort table itself: tools/vpx/capture_scene.mjs records the live three.js scene (once
  per city) and tools/vpx/scene2vpx.py turns it into primitives. Walls, signs, buildings, the civic row, the mural
  wall, the city dioramas around the cabinet, the street life and the bird topper are the web table's own models,
  materials and art. VPX parts that the ball touches are invisible where the web model already draws them.
- The city around the table changes city by city: each city's diorama, playfield decals and signs are their own
  primitives, and the LED walls swap to that city's backdrop.

Usage: python3 build_vpz.py <capture dir> <vpx blank pack dir> <out dir>
(capture dir from: node tools/vpx/capture_scene.mjs signal <dir> --state "window.game.switchCity(1)" --name city1 ... city7)
"""
import json, math, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
sys.path.insert(0, str(REPO / "tools" / "vpx"))
from vpxparts import Table, rgb  # noqa: E402
from scene2vpx import Capture, SceneToVPX  # noqa: E402

S = 25.0 / 11.5               # VPU per web px
ASSETS = REPO / "public/tables/signal/assets"
CITIES = ["oakland", "los-angeles", "atlanta", "minneapolis", "baltimore", "miami", "barcelona", "medellin"]
CITY_NAMES = ["OAKLAND", "LOS ANGELES", "ATLANTA", "MINNEAPOLIS", "BALTIMORE", "MIAMI", "BARCELONA", "MEDELLIN"]


def X(px): return round(px * S, 3)
def Y(py): return round(py * S, 3)


def to_vpx(P):
    """web table space (x right, y up, z toward player; 54 px per unit, centred) -> VPX units"""
    P = np.asarray(P, dtype=np.float64)
    return np.c_[(P[:, 0] * 54 + 270) * S, (P[:, 2] * 54 + 460) * S, P[:, 1] * 54 * S]


def bbox_px(m):
    """bounding box of a captured mesh in web px (x, height, y)"""
    from scene2vpx import mesh_matrices
    if not m.get("position"):
        if m.get("spriteAt"):
            x, y, z = m["spriteAt"][:3]
            p = np.array([x * 54 + 270, y * 54, z * 54 + 460])
            return p, p
        return None
    P = np.array(m["position"]).reshape(-1, 3)
    Ms = mesh_matrices(m)
    if not Ms:
        return None
    Q = (np.c_[P, np.ones(len(P))] @ Ms[0].T)[:, :3] * 54 + [270, 0, 460]
    return Q.min(0), Q.max(0)


FLIPPERS = {"L": (140, 804), "R": (348, 804)}
RALLY = [(112, 178), (194, 374), (245, 418), (296, 374), (245, 556)]


def make_classifier(city_index, varying):
    def classify(m, cap):
        path, key = m["path"], m["key"]
        # city specific groups: only from their own capture
        for i, c in enumerate(CITIES):
            if f"city_diorama_{c}" in path or f"playfield_city_props_{c}" in path:
                return f"City{i}" if i == city_index else None
        if key in varying:  # signs and decals whose art changes city by city
            return f"City{city_index}"
        if city_index != 0:
            return None
        bb = bbox_px(m)
        if path.startswith("world:"):   # the world built around the table group
            if bb is not None and (bb[1] - bb[0]).max() > 200 * 54:
                return None
            return "World"
        if bb is None:
            return "Deco"
        mn, mx = bb
        ctr = (mn + mx) / 2
        mats = m["materials"]
        tex_src = [cap.textures[t["map"]]["src"] if t["map"] is not None and t["map"] >= 0 else "" for t in mats]
        # the playfield itself becomes the VPX playfield image
        if any("playfield_mural" in s for s in tex_src) and mx[0] - mn[0] > 500:
            return None
        # the ball and its shadow (VPX draws the ball)
        if m.get("position") and len(m["position"]) // 3 in (625, 4) and abs(ctr[0] - 492) < 14 and abs(ctr[2] - 824) < 14:
            return None
        # flippers: their own primitives that follow the VPX flippers
        nv = len(m["position"]) // 3 if m.get("position") else 0
        if path == "Group/Mesh" and nv in (1788, 100):
            for side, (fx, fy) in FLIPPERS.items():
                if abs(ctr[0] - fx) < 70 and abs(ctr[2] - fy) < 40:
                    return f"Flip{side}"
        # the web plunger (VPX draws its own moving plunger)
        if path == "Group/Mesh" and 476 <= mn[0] and mx[0] <= 508 and mn[2] > 850:
            return None
        # rally cards (pop-up Robin targets): their own primitives so they can drop
        for i, (rx, ry) in enumerate(RALLY):
            if abs(ctr[0] - rx) < 26 and abs(ctr[2] - ry) < 26:
                if path.startswith("Group/Group/Mesh") or (mn[1] > 40 and mats[0]["color"] == 0xffd24c):
                    return f"Rally{i}"
        if path.startswith("street_bird_topper_group"):
            return "Bird"
        if "first_responder" in path and mats and (mats[0]["emissive"] or 0) and (mats[0].get("emissiveIntensity") or 0) > 0.2:
            return "VanLights"
        return "Deco"
    return classify


def varying_keys(caps):
    """mesh keys whose texture art differs between cities"""
    base = caps[0]
    out = set()
    by_key = [{m["key"]: m for m in c.meshes} for c in caps]
    for m in base.meshes:
        hs = []
        for c, bk in zip(caps, by_key):
            mm = bk.get(m["key"])
            if mm is None:
                hs.append(None)
                continue
            hs.append(tuple(c.tex_hash(t["map"]) for t in mm["materials"]))
        if len(set(hs)) > 1 and any(h and any(hh for hh in h) for h in hs):
            out.add(m["key"])
    return out


def build(capdir: Path, blank: Path, out: Path):
    caps = [Capture(capdir, "base")] + [Capture(capdir, f"city{i}") for i in range(1, 8)]
    varying = varying_keys(caps)
    pivots = {"FlipL": [X(140), Y(804), 0.0], "FlipR": [X(348), Y(804), 0.0], "Bird": None}
    for i, (rx, ry) in enumerate(RALLY):
        pivots[f"Rally{i}"] = [X(rx), Y(ry), 0.0]
    conv = SceneToVPX(to_vpx, None, pivots={k: v for k, v in pivots.items() if v is not None})
    for i, cap in enumerate(caps):
        conv.classify = make_classifier(i, varying)
        conv.add_capture(cap)
    # bird topper: pivot at its own centre so the script can bob it
    bird = [b for k, b in conv.buckets.items() if k[0] == "Bird"]
    if bird:
        P = np.vstack([np.vstack(b.P) for b in bird])
        conv.pivots["Bird"] = [float(P[:, 0].mean()), float(P[:, 1].mean()), float(P[:, 2].min())]

    pack = out / "SIGNAL"
    if pack.exists():
        shutil.rmtree(pack)
    pack.mkdir(parents=True)
    prims, deco_images = conv.emit(pack)

    T = Table()
    # ------------------------------------------------ walls (src/tableLayout.ts createWalls), invisible: the web model draws them
    cx, cy, r = 270, 266, 246
    for i in range(32):
        a1 = math.pi + i / 32 * math.pi
        a2 = math.pi + (i + 1) / 32 * math.pi
        T.rail(f"Arch{i:02d}", X(cx + math.cos(a1) * r), Y(cy + math.sin(a1) * r), X(cx + math.cos(a2) * r), Y(cy + math.sin(a2) * r),
               thick=10, extend=5, visible=False, elasticity=0.62, top=80)
    walls = [("LeftWall", 24, 266, 24, 760, 0.55), ("LeftFunnel", 24, 760, 146, 868, 0.35), ("LeftFunnel2", 146, 868, 190, 916, 0.3),
             ("RightWall", 516, 266, 516, 876, 0.4), ("PlungerFloor", 468, 876, 516, 876, 0.25),
             ("LaneDivider", 464, 224, 464, 760, 0.55), ("RightFunnel", 464, 760, 342, 868, 0.35), ("RightFunnel2", 342, 868, 298, 916, 0.3),
             ("LaneRail1", 130, 112, 130, 160, 0.5), ("LaneRail2", 176, 102, 176, 152, 0.5), ("LaneRail3", 222, 96, 222, 148, 0.5),
             ("LaneRail4", 268, 96, 268, 148, 0.5), ("LaneRail5", 314, 102, 314, 152, 0.5), ("LaneRail6", 360, 112, 360, 160, 0.5),
             ("LeftInlane", 64, 642, 64, 736, 0.25), ("LeftInlane2", 64, 736, 144, 793, 0.16),
             ("RightInlane", 424, 642, 424, 736, 0.25), ("RightInlane2", 424, 736, 344, 793, 0.16),
             ("LeftSlingBack", 100, 632, 100, 720, 0.45), ("LeftSlingBottom", 100, 720, 156, 746, 0.35),
             ("RightSlingBack", 388, 632, 388, 720, 0.45), ("RightSlingBottom", 388, 720, 332, 746, 0.35)]
    for n, x1, y1, x2, y2, e in walls:
        T.rail(n, X(x1), Y(y1), X(x2), Y(y2), thick=10, extend=4, visible=False, elasticity=e, top=70)
    # slingshot faces
    T.surface("LeftSling", [(X(100), Y(632)), (X(156), Y(746)), (X(100), Y(720))], sling_idx=0, hit=True, sling=True,
              visible=False, elasticity=0.75, top=50)
    T.surface("RightSling", [(X(388), Y(632)), (X(388), Y(720)), (X(332), Y(746))], sling_idx=2, hit=True, sling=True,
              visible=False, elasticity=0.75, top=50)
    # one-way gate at the top of the shooter lane (464,224)-(494,162)
    gx, gy = (464 + 494) / 2, (224 + 162) / 2
    T.gate("LaneGate", X(gx), Y(gy), round(math.hypot(30, 62) * S, 1), round(math.degrees(math.atan2(-62, 30)), 2), visible=False)
    T.trigger("LaneExit", X(400), Y(150), 40, visible=False)
    # Safe Zone Shield bar between the flippers (raised while the shield is up)
    T.rail("ShieldBar", X(204), Y(856), X(284), Y(856), thick=14, visible=False, droppable=True, elasticity=0.6, top=40)

    # ------------------------------------------------ flippers (invisible; the web flippers follow them)
    def flipper(name, px, py, rest, active):
        sa, ea = math.degrees(rest) + 90, math.degrees(active) + 90
        if name.startswith("Right"):
            sa -= 360; ea -= 360
        T.flipper(name, X(px), Y(py), round(80 * S, 2), round(11.5 * S, 2), round(7.5 * S, 2), sa, ea, visible=False)
    flipper("LeftFlipper", 140, 804, 0.44, -0.54)
    flipper("RightFlipper", 348, 804, math.pi - 0.44, math.pi + 0.54)

    # ------------------------------------------------ plunger lane
    T.plunger("Plunger", X(492), Y(870))
    T.kicker("BallRelease", X(492), Y(824), 25.0, kind=0, enabled=False)
    T.trigger("Drain", X(244), Y(928), 30.0, visible=False,
              pts=[(X(120), Y(918)), (X(370), Y(918)), (X(370), Y(934)), (X(120), Y(934))])
    T.rail("BottomWall", X(130), Y(936), X(360), Y(936), thick=20, visible=False, top=40)

    # ------------------------------------------------ bumpers (invisible: the web bumpers draw them)
    for n, x, y in (("BumperL", 202, 244), ("BumperR", 288, 244), ("BumperC", 245, 316)):
        T.bumper(n, X(x), Y(y), round(26 * S, 1), "Web Decor", visible=False, ring=False, force=11.0)
    T.bumper("SprayCan", X(132), Y(360), round(24 * S, 1), "Web Decor", visible=False, ring=False, force=9.0)

    # ------------------------------------------------ rollover lanes C-L-O-A-K
    for n, x, y in (("LaneC", 153, 132), ("LaneL", 199, 122), ("LaneO", 245, 118), ("LaneA", 291, 122), ("LaneK", 337, 132)):
        T.trigger(n, X(x), Y(y), round(14 * S, 1), visible=False)

    # ------------------------------------------------ targets (invisible stand-ups; the web targets draw them)
    def standup(name, x, y, nx, ny, halfw, kind=8):
        rot = math.degrees(math.atan2(ny, nx)) - 90  # the face normal points along (nx, ny)
        T.target(name, X(x), Y(y), kind, -rot if False else rot, "Web Decor", width=round(halfw * S * 0.9, 1), visible=False)
    targets = [("Comm1", 146, 200, 0.6, 0.8, 16), ("Comm2", 184, 422, 0.4, 0.92, 16), ("Comm3", 306, 422, -0.4, 0.92, 16),
               ("Comm4", 326, 214, -0.6, 0.8, 15), ("Gate1", 76, 348, 0.95, 0.3, 16), ("Gate2", 72, 422, 0.98, 0.15, 16),
               ("Gate3", 416, 422, -0.98, 0.15, 16), ("Gate4", 412, 348, -0.95, 0.3, 16), ("WriterTag", 422, 492, -0.92, 0.38, 18),
               ("Mural1", 136, 544, 0.78, 0.62, 17), ("Mural2", 352, 544, -0.78, 0.62, 17),
               ("ShieldL1", 36, 528, 1, 0, 14), ("ShieldL2", 36, 568, 1, 0, 14), ("ShieldL3", 36, 608, 1, 0, 14),
               ("ShieldR1", 452, 528, -1, 0, 14), ("ShieldR2", 452, 568, -1, 0, 14), ("ShieldR3", 452, 608, -1, 0, 14)]
    for t in targets:
        standup(*t)
    rally_specs = [(112, 178, 0.65, 0.76, 14), (194, 374, 0.35, 0.94, 14), (245, 418, 0, 1, 15), (296, 374, -0.35, 0.94, 14), (245, 556, 0, 1, 15)]
    for i, (x, y, nx, ny, hw) in enumerate(rally_specs):
        rot = math.degrees(math.atan2(ny, nx)) - 90
        T.target(f"Robin{i + 1}", X(x), Y(y), 1, rot, "Web Decor", width=round(hw * S * 0.9, 1), visible=False)

    # ------------------------------------------------ orbits, scoops, ramps, subways, kickback
    T.spinner("LeftSpinner", X(46), Y(264), round(44 * S, 1), 0.0, visible=False)
    T.trigger("RightOrbit", X(440), Y(264), round(22 * S, 1), visible=False)
    T.trigger("LeftOrbit", X(46), Y(300), round(20 * S, 1), visible=False)
    T.kicker("AddBall", X(372), Y(236), 25.0, kind=0, enabled=False)
    T.trigger("UpperSecret", X(245), Y(58), round(22 * S, 1), visible=False)
    T.kicker("TowerVault", X(374), Y(186), round(24 * S * 0.9, 1), kind=0)
    T.kicker("Fridge", X(112), Y(468), round(20 * S, 1), kind=0)
    T.kicker("Portal", X(358), Y(360), round(26 * S * 0.9, 1), kind=0)
    T.kicker("Kickback", X(44), Y(718), round(16 * S, 1), kind=0, enabled=False)
    for n, x, y, rr in (("RampLIn", 96, 268, 25), ("RampRIn", 394, 268, 25), ("SubwayLIn", 162, 296, 19), ("SubwayRIn", 328, 296, 19)):
        T.trigger(n, X(x), Y(y), round(rr * S * 0.85, 1), visible=False, hit_height=30.0)
    for n, x, y in (("RampLOut", 406, 718), ("RampROut", 82, 718), ("SubwayLOut", 82, 688), ("SubwayROut", 52, 218)):
        T.kicker(n, X(x), Y(y), 25.0, kind=0, enabled=False)

    # ------------------------------------------------ insert lights (state on top of the web table's own inserts)
    lights = [("LC", 153, 156, '#f4c95d'), ("LL", 199, 146, '#f4c95d'), ("LO", 245, 142, '#f4c95d'), ("LA", 291, 146, '#f4c95d'),
              ("LK", 337, 156, '#f4c95d'), ("LLock", 374, 222, '#ff2438'), ("LGate", 432, 296, '#3ef2a8'), ("LPortal", 358, 404, '#a78bfa'),
              ("LKickback", 44, 690, '#ff9f1c'), ("LShield", 244, 840, '#3ef2a8'), ("LSpray", 132, 402, '#ffd24c'),
              ("LMural1", 150, 520, '#f4c95d'), ("LMural2", 338, 520, '#f4c95d'), ("LFridge", 130, 440, '#7bd389'),
              ("LTag", 404, 470, '#ff2438'), ("LShootAgain", 244, 760, '#ffd24c'), ("LJackpot", 245, 286, '#fff3c4'),
              ("LRampL", 104, 300, '#e63946'), ("LRampR", 386, 300, '#3ef2a8'), ("LOrbitL", 50, 300, '#ffa834'), ("LOrbitR", 438, 300, '#ffa834')]
    for i in range(5):
        lights.append((f"LRobin{i + 1}", RALLY[i][0], RALLY[i][1] + 26, '#ff2438'))
    for i, (x, y) in enumerate(((46, 264), (245, 58), (374, 186), (112, 468), (358, 360))):
        lights.append((f"LShot{i + 1}", x, y + 34, '#3ef2a8'))
    for n, x, y, c in lights:
        T.light(n, X(x), Y(y), c, radius=26.0, height=3.0)

    T.timer("Tick", 100)
    T.timer("FastTick", -1, x=80.0)   # every frame: the web flippers and the bird follow
    T.textbox("ScoreText", 20.0, 14.0, 560.0, 100.0, '#f4c95d', 260000, "SIGNAL")
    T.textbox("InfoText", 20.0, 104.0, 560.0, 150.0, '#3ef2a8', 130000, "PRESS START")

    # ------------------------------------------------ LED walls around the city (swap with the city and the modes)
    led_images = {}
    for i, c in enumerate(CITIES):
        led_images[f"LED City {i}"] = ASSETS / f"backgrounds/city_{c.replace('-', '_')}.jpg"
    for n in ("zara", "nadia", "imani", "soraia", "tasha"):
        led_images[f"LED Robin {n}"] = ASSETS / f"sprites/rally_{n}.jpg"
    led_images["LED Emblem"] = ASSETS / "sprites/crimson_emblem.jpg"
    led_images["LED Crew"] = ASSETS / "backgrounds/backbox_art.jpg"
    def led_quad(name, corners, image):
        """corners: 4 points (VPX units) counter-clockwise seen from the viewer; an unlit picture panel."""
        from scene2vpx import write_glb
        P = np.array(corners, dtype=np.float64)
        n = np.cross(P[1] - P[0], P[2] - P[0]); n /= np.linalg.norm(n)
        uv = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], dtype=np.float64)   # v from the bottom of the image
        tri = np.array([[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]])         # both sides
        (pack / "meshes" / f"{name}.glb").write_bytes(write_glb(P, np.repeat(n[None], 4, 0), uv, tri))
        prims[name] = {"$type": "primitive", "add_blend": False, "collidable": False, "color": 16777215, "disable_lighting_below": 1.0,
                       "disable_lighting_top": 1.0, "display_texture": False, "draw_textures_inside": True, "backfaces_enabled": True,
                       "alpha": 100.0, "hitEvent": False, "image": image, "toy": True, "lightmap": "", "mesh_file": "", "physics_material": "",
                       "material": "Web Decor Glow", "normal_map": "", "object_space_normal_map": False, "overwrite_physics": True,
                       "depth_bias": 0.0, "reflection_enabled": False, "reflection_probe": "", "refraction_probe": "", "static_rendering": False,
                       "visible": True, "use_mesh": True, "use_depth_mask": True, "position": {"x": 0.0, "y": 0.0, "z": 0.0, "w": 0.0},
                       "size": {"x": 1.0, "y": 1.0, "z": 1.0, "w": 0.0}, "prim_rot1_x": 0.0, "prim_rot1_y": 0.0, "prim_rot1_z": 0.0,
                       "prim_trans_x": 0.0, "prim_trans_y": 0.0, "prim_trans_z": 0.0, "prim_rot2_x": 0.0, "prim_rot2_y": 0.0,
                       "prim_rot2_z": 0.0, "sides": 4, "elasticity": 0.3, "friction": 0.0, "scatter": 0.0, "threshold": 2.0,
                       "mesh": f"meshes/{name}.glb"}
    # back wall: a stadium screen behind the backbox showing the city's skyline
    bw, bh, by, bz = 1500, 640, -660, 120
    led_quad("LedBack", [(X(270 - bw / 2), Y(by), bz * S), (X(270 + bw / 2), Y(by), bz * S), (X(270 + bw / 2), Y(by), (bz + bh) * S),
                         (X(270 - bw / 2), Y(by), (bz + bh) * S)], "LED City 0")
    # side screens behind the dioramas, angled toward the player: the Robins, the crest in the Sheriff's sweeps,
    # the crew in multiball
    for name, x0, x1 in (("LedLeft", -560, -420), ("LedRight", 1100, 960)):
        y0, y1, z0, h = -560, 40, 60, 460
        pts = [(X(x1), Y(y1), z0 * S), (X(x0), Y(y0), z0 * S), (X(x0), Y(y0), (z0 + h) * S), (X(x1), Y(y1), (z0 + h) * S)]
        if name == "LedLeft":
            pts = [pts[1], pts[0], pts[3], pts[2]]
        led_quad(name, pts, "LED Robin zara")

    # every city but Oakland starts hidden; the script shows the current city
    for name, p in prims.items():
        g = p.get("_group", "")
        if g.startswith("City") and g != "City0":
            p["visible"] = False
    for name in sorted(prims):
        T.part(name, prims[name])
    by_group = {}
    for name, p in prims.items():
        by_group.setdefault(p.get("_group", ""), []).append(name)
    head = ["' ---- generated by build_vpz.py: the primitives of each city and of the responder van lights", "Option Explicit",
            "Sub CityVisible(n, v)", "\tSelect Case n"]
    for i in range(8):
        names = sorted(by_group.get(f"City{i}", []))
        head.append(f"\t\tCase {i}" + "".join(f" : {nm}.Visible = v" for nm in names))
    head += ["\tEnd Select", "End Sub", "Sub VanLightsVisible(v)"] + [f"\t{nm}.Visible = v" for nm in sorted(by_group.get("VanLights", []))] + ["End Sub", ""]
    for g in sorted(by_group):  # pivot groups: one Sub moves every primitive of the group
        if g in conv.pivots:
            head.append(f"Sub {g}_Set(tz, rz)")
            head += [f"\t{nm}.TransZ = tz : {nm}.ObjRotZ = rz" for nm in sorted(by_group[g])]
            head.append("End Sub")
    script_path = out / "SIGNAL.script.vbs"
    script_path.write_text("\n".join(head) + "\n" + (HERE / "script.vbs").read_text())
    for name, src in led_images.items():
        im = Image.open(src).convert("RGB")
        im = im.resize((im.width // 4 * 4, im.height // 4 * 4))
        dst = out / f"{name}.webp"
        im.save(dst, quality=88, method=4)
        T.images[name] = dst

    # ------------------------------------------------ materials
    blank_plastic = json.loads((blank / "materials" / "Plastic.json").read_text())
    T.material("Web Decor", '#ffffff', 0.55, base=blank_plastic, glossy='#3a3a3a')
    T.material("Web Decor Glow", '#ffffff', 1.0, base=blank_plastic, glossy='#000000')
    T.material("Web Decor Alpha", '#ffffff', 0.55, base=blank_plastic, glossy='#3a3a3a', opacity=1.0)
    T.material("Web Decor Glow Alpha", '#ffffff', 1.0, base=blank_plastic, glossy='#000000', opacity=1.0)
    T.material("Wall Top", '#3a2a26', 0.6, base=blank_plastic)
    T.material("Wall Side", '#3a2a26', 0.6, base=blank_plastic)
    T.material("Flipper", '#f4e0b8', 0.35, base=blank_plastic)
    T.material("Rubber", '#b8222e', 0.8, base=blank_plastic)

    # ------------------------------------------------ playfield and backglass art (the web table's own)
    pf_src = None
    for t in caps[0].textures:
        if "playfield_mural" in (t.get("src") or "") and t.get("file"):
            pf_src = capdir / t["file"]
    pf = Image.open(pf_src or ASSETS / "backgrounds/playfield_mural.jpg").convert("RGB")
    pf = pf.resize((pf.width // 4 * 4, pf.height // 4 * 4))
    tmp = out / "Playfield SIGNAL.webp"; pf.save(tmp, quality=92, method=6)
    bg = Image.open(ASSETS / "backgrounds/backbox_art.jpg").convert("RGB")
    bg = bg.resize((bg.width // 4 * 4, bg.height // 4 * 4))
    tmp2 = out / "Backglass SIGNAL.webp"; bg.save(tmp2, quality=92, method=6)
    T.images["Playfield SIGNAL"] = tmp
    T.images["Backglass SIGNAL"] = tmp2

    # ------------------------------------------------ sounds (SIGNAL's own recordings)
    for f in sorted((ASSETS / "audio").iterdir()):
        if f.suffix not in (".mp3", ".wav"):
            continue
        music = f.stem.startswith("bgm_")
        T.sounds.append((f.stem, f, "backglass" if (music or f.stem.startswith("vo_")) else "playfield", "96k" if music else "48k"))

    table = {
        "name": "Table1", "right": X(540), "bottom": Y(940), "image": "Playfield SIGNAL", "backdrop_image_0": "Backglass SIGNAL",
        "backdrop_image_1": "", "backdrop_image_2": "", "playfield_material": "Playfield",
        "table_name": "SIGNAL", "author": "Evo (Realitycraft)", "table_version": "0.1", "release_date": "", "author_email": "",
        "web_site": "https://evo.ist",
        "blurb": "Robins' Hood pinball: the Robins light up eight cities, one block at a time, while the Sheriff watches.",
        "description": "Visual Pinball X 10.9 port of SIGNAL, built from the Pillowfort table's own 3D scene, art and sound.",
        "rules": "Clear each city's mission to light the City Gate (right orbit); shoot it to carry the signal to the next city. "
                 "C-L-O-A-K lanes light the Tower Vault lock; 3 locks start Crew Multiball. Hit all five Robins for a Signal Rally. "
                 "Shield targets raise the Safe Zone Shield. All 8 cities lit starts Every Block Lit.",
        "glass_top_height": 420.0, "glass_bottom_height": 160.0, "global_emission_scale": 0.85, "env_emission_scale": 2.5, "exposure": 1.15,
        "win_editor_view_offset_x": X(270), "win_editor_view_offset_y": Y(460),
        "desktop_view": {"mode": 1, "inclination": 55.0, "fov": 50.0, "layback": 0.0, "view_x": 0.0, "view_y": 600.0, "view_z": 2000.0, "vertical_ofs": 0.0},
        "cabinet_view": {"scale_x": 0.86, "scale_y": 0.86, "scale_z": 0.86, "view_y": 380.0},
    }
    pack, z = T.write(out, blank, "SIGNAL", table, script_path,
                      {"name": "SIGNAL (Robins' Hood)", "author": "Evo (Realitycraft)", "version": "0.1", "description": table["description"]})
    tmp.unlink(); tmp2.unlink()
    nverts = sum(p.get("_verts", 0) for p in prims.values())
    groups = sorted({p.get("_group", "") for p in prims.values()})
    print(f"parts {len(T.order)} (primitives {len(prims)}, {nverts} vertices; groups {groups}), sounds {len(T.sounds)} -> {z} "
          f"({z.stat().st_size // 1024} KB); varying meshes {len(varying)}; skipped {len(set(conv.skipped))}")


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]))
