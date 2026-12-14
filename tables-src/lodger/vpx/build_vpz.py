#!/usr/bin/env python3
"""
Builds Lodger Pinball as a Visual Pinball X 10.9 table pack (.vpz).

Layout comes from Lodger's own src/physics.ts (Lodger units: main field x -7.2..7.2, casino/study room to
x -10.95, Pinecrest Diner room to x 11.82, z -16.6..12.8 with +z toward the player). Scale: Lodger's ball
(radius 0.36) becomes VPX's standard ball (radius 25 VPU), so 1 unit = 69.44 VPU.

The look comes from the Pillowfort table itself: tools/vpx/capture_scene.mjs records the live three.js scene and an
unlit top-down picture of its floors, and tools/vpx/scene2vpx.py turns the scene into primitives. The cabinet, the
lodge, the diner, the sawmill, the roadhouse, the sheriff's cabin, the trees, the railcar, the furniture, the owls,
the jukebox and every other model are the web table's own. VPX parts the ball touches are invisible where the web
models already draw them; the flippers, drop targets, pop-up curtains, bookshelf door and ceiling fan are their
own primitives so the script can move them.

Usage: python3 build_vpz.py <lodger public dir> <capture dir> <vpx blank pack dir> <out dir>
(capture dir from: node tools/vpx/capture_scene.mjs lodger <dir> --topdown -13.2,-21.5,13.2,15.2,0.09,48)
"""
import json, math, shutil, subprocess, sys, zipfile
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / "tools" / "vpx"))
from scene2vpx import Capture, SceneToVPX, mesh_matrices  # noqa: E402

S = 25.0 / 0.36           # VPU per Lodger unit
OX, OZ = 13.2, 21.5        # table origin offset (units): the web cabinet's outer edge
XMAX, ZMAX = 13.2, 15.2    # table right / bottom edge (units)

def X(x): return round((x + OX) * S, 3)
def Y(z): return round((z + OZ) * S, 3)
def H(h): return round(h * S, 3)
def P(x, z): return {"x": X(x), "y": Y(z)}
def rgb(c):
    v = int(c.lstrip('#'), 16)
    return ((v >> 16) & 255) | (((v >> 8) & 255) << 8) | ((v & 255) << 16)

parts, order = {}, []
def part(name, d):
    assert name not in parts, name
    parts[name] = d
    order.append(name)
    return d

def dp(x, z, slingshot=False, smooth=False, h=0.0):
    return {"center": P(x, z), "ui_locked": False, "ui_visible": True, "position_z": H(h), "smooth": smooth,
            "slingshot": slingshot, "auto_texture": True, "texture_coordinate": 0.0}

def area(pts):
    s = 0.0
    for i in range(len(pts)):
        x1, y1 = X(pts[i][0]), Y(pts[i][1]); x2, y2 = X(pts[(i + 1) % len(pts)][0]), Y(pts[(i + 1) % len(pts)][1])
        s += x1 * y2 - x2 * y1
    return s / 2

def surface(name, pts, top=55.0, sling_idx=None, visible=True, material="Lodge Wall Top", side="Lodge Wall Side",
            elasticity=0.45, hit=False, sling=False, droppable=False, sling_force=70.0):
    visible = False  # the web table's own walls draw these
    flags = [False] * len(pts)
    if sling_idx is not None:
        flags[sling_idx] = True
    if area(pts) > 0:
        n = len(pts)
        pts = [pts[0]] + pts[1:][::-1]
        if sling_idx is not None:
            old_end = (sling_idx + 1) % n
            flags = [False] * n
            flags[(n - old_end) % n] = True
    return part(name, {"$type": "surface", "dragpoints": [dp(x, z, slingshot=f) for (x, z), f in zip(pts, flags)],
                       "collidable": True, "droppable": droppable, "elasticity": elasticity, "elasticity_falloff": 0.0,
                       "height_bottom": 0.0, "height_top": top, "hitEvent": hit, "is_bottom_solid": False,
                       "overwrite_physics": True, "friction": 0.3, "scatter": 0.0, "side_material": side, "top_material": material,
                       "side_visible": visible, "visible": visible, "slingshot_animation": sling, "slingshot_force": sling_force,
                       "slingshot_threshold": 2.0, "threshold": 1.0, "reflection_enabled": True})

def rail(name, x1, z1, x2, z2, thick=0.08, extend=0.04, **kw):
    dx, dz = x2 - x1, z2 - z1
    L = math.hypot(dx, dz)
    ux, uz = dx / L, dz / L
    x1, z1, x2, z2 = x1 - ux * extend, z1 - uz * extend, x2 + ux * extend, z2 + uz * extend
    nx, nz = -uz * thick / 2, ux * thick / 2
    return surface(name, [(x1 + nx, z1 + nz), (x2 + nx, z2 + nz), (x2 - nx, z2 - nz), (x1 - nx, z1 - nz)], **kw)

def kicker(name, x, z, radius, kind=1, enabled=True):
    return part(name, {"$type": "kicker", "center": P(x, z), "enabled": enabled, "fall_through": False, "hit_accuracy": 0.7,
                       "hit_height": 40.0, "orientation": 0.0, "scatter": 0.0, "legacy_mode": False, "material": "Metal",
                       "radius": radius, "surface": "", "type": 0})  # invisible: the web scoops are in the floor art

def trigger(name, x, z, radius, shape=0, visible=True, hit_height=50.0):
    pts = [dp(x + math.cos(i / 8 * math.tau) * radius / S, z + math.sin(i / 8 * math.tau) * radius / S) for i in range(8)]
    return part(name, {"$type": "trigger", "center": P(x, z), "dragpoints": pts, "enabled": True, "radius": radius, "shape": 0,
                       "visible": False, "material": "Metal", "hit_height": hit_height, "rotation": 0.0, "scale_x": 1.0,
                       "scale_y": 1.0, "wire_thickness": 2.0, "anim_speed": 1.0, "surface": ""})

def light(name, x, z, color, radius=30.0, state=0.0, intensity=10.0):
    return part(name, {"$type": "light", "center": P(x, z), "radius": radius, "color": rgb(color), "color2": rgb('#ffffff'),
                       "state": state, "blink_pattern": "10", "blink_interval": 180, "intensity": intensity, "bulb_light": False,
                       "show_bulb_mesh": False, "falloff_power": 2.0, "fader": 1, "fade_speed_up": 0.2, "fade_speed_down": 0.1,
                       "height": 0.0, "image": "", "image_mode": False, "modulate_vs_add": 0.9, "transmission_scale": 0.5,
                       "show_reflection_on_ball": True, "visible": True, "surface": "",
                       "dragpoints": [dp(x + math.cos(i / 16 * math.tau) * radius / S, z + math.sin(i / 16 * math.tau) * radius / S) for i in range(16)]})

def target(name, x, z, kind, rot_deg, mat, width=0.9, dropped=False):
    w = max(24.0, min(48.0, width * S * 0.55))
    return part(name, {"$type": "hittarget", "position": {"x": X(x), "y": Y(z), "z": 0.0}, "size": {"x": w, "y": 32.0, "z": 32.0},
                       "rot_z": round(rot_deg, 2), "target_type": kind, "material": mat, "visible": False, "collidable": True,
                       "is_dropped": dropped, "hitEvent": True, "threshold": 2.0, "elasticity": 0.35, "friction": 0.2,
                       "drop_speed": 0.5, "legacy_mode": False, "image": ""})

def line_rot(angle):
    """Lodger targets give the direction of their face line (radians, from +x toward +z). VPX rot_z: degrees, same sense."""
    return math.degrees(angle)

def kick_angle(vx, vz):
    """VPX kick angle (0 = up the table, clockwise) for a Lodger velocity."""
    return round(math.degrees(math.atan2(vx, -vz)) % 360, 1)


def build(lodger: Path, capdir: Path, blank: Path, out: Path):
    pack = out / "Lodger"
    if pack.exists():
        shutil.rmtree(pack)
    for d in ("parts", "materials", "images", "sounds", "renderprobes", "collections"):
        (pack / d).mkdir(parents=True)

    minX, maxX, divX, maxZ = -7.2, 7.2, 5.9, 12.8

    # ------------------------------------------------ walls (src/physics.ts buildTableGeometry, play-ball walls)
    W = [
        ("ShooterBottom", divX, 12.15, maxX, 12.15),
        ("BookshelfDoor", minX, -9.4, minX, -7.5),
        ("StudyWall1", minX, -9.4, -10.35, -11.45), ("StudyWall2", -10.35, -11.45, -10.95, -10.75),
        ("CasinoWall", -10.95, -10.75, -10.95, -2.55), ("CasinoWall2", -10.95, -2.55, -9.85, -1.95),
        ("CasinoReturn", -9.85, -1.95, minX, -1.65),
        ("LeftWall", minX, -1.65, minX, 9.6), ("LeftKicker", minX, 1.35, -6.68, 1.85),
        ("DividerTop", divX, -9.4, divX, -5.45), ("DinerPost1", divX, -2.65, divX, -2.45), ("DinerPost2", divX, -0.25, divX, 0.25),
        ("DinerPost3", divX, 2.95, divX, 3.45), ("ShooterDivider", divX, 5.65, divX, maxZ),
        ("ShooterCross", divX, 5.65, 7.38, 5.65), ("ShooterRight", maxX, 5.65, maxX, maxZ), ("LaneTopRight", maxX, -9.4, maxX, -6.9),
        ("DinerDiagonal", divX, -5.45, 7.38, -7.5), ("DinerTop", 7.38, -7.5, 11.82, -7.5), ("DinerRight", 11.82, -7.5, 11.82, 10.6),
        ("DinerBottom", 11.82, 10.6, 7.38, 10.6), ("DinerLeft", 7.38, 10.6, 7.38, 5.65),
        ("OwlLaneL", -4.45, -13.05, -4.30, -14.20), ("OwlLaneR", -3.05, -13.05, -3.20, -14.20),
        ("LeftApron", minX, 9.6, -3.80, 11.45), ("LeftApron2", -3.80, 11.45, -2.05, 12.6),
        ("RightApron", divX, 9.5, 2.38, 11.45), ("RightApron2", 2.38, 11.45, 0.65, 12.6),
        ("LeftInlane", -6.25, 5.5, -6.25, 8.05), ("LeftInlaneRail", -6.25, 8.05, -3.84, 9.56),
        ("RightInlaneCap", 5.26, 5.32, 5.14, 5.52), ("RightInlane", 5.14, 5.52, 5.14, 7.95), ("RightInlaneRail", 5.14, 7.95, 2.42, 9.56),
        ("UpperLeftGuide", -7.15, -1.0, -6.02, 0.85), ("UpperRightGuide", 5.48, 0.18, 4.86, 1.05),
        ("SheriffLaneL", -5.15, -1.9, -4.75, -4.2), ("SheriffLaneR", -2.45, -1.9, -2.85, -4.2),
        ("PieDivider1", -0.8, -15.45, -0.8, -14.25), ("PieDivider2", 0.8, -15.45, 0.8, -14.25),
    ]
    for n, x1, z1, x2, z2 in W:
        outer = n.startswith(("Casino", "Study", "Diner", "Left", "Shooter", "LaneTop", "Bookshelf")) and "Inlane" not in n and "Apron" not in n and "Kicker" not in n
        rail(n, x1, z1, x2, z2, thick=0.14 if outer else 0.08, top=70.0 if outer else 55.0, elasticity=0.5,
             droppable=(n == "BookshelfDoor"), material="Lodge Wall Top" if n != "BookshelfDoor" else "Lodge Shelf")
    # the top arch (centre (0,-9.4), radius 7.2)
    segs = 26
    for i in range(segs):
        a1 = math.pi + i / segs * math.pi
        a2 = math.pi + (i + 1) / segs * math.pi
        rail(f"Arch{i:02d}", math.cos(a1) * 7.2, -9.4 + math.sin(a1) * 7.2, math.cos(a2) * 7.2, -9.4 + math.sin(a2) * 7.2,
             thick=0.32, top=70.0, extend=0.08, elasticity=0.6)
    # left-wall outlane slingshot, and the two lower slingshots
    rail("LeftWallSling", minX, 4.75, -6.28, 5.45, thick=0.16)
    # mark the inner (playfield-facing) edge of the wall sling as the kicking edge
    lw = parts["LeftWallSling"]
    lw["slingshot_animation"] = True; lw["hitEvent"] = True; lw["slingshot_force"] = 60.0
    # the kicking edge is the long edge facing the playfield (the larger x)
    dps = lw["dragpoints"]
    best, bx = 0, -1e9
    for i in range(4):
        a, b = dps[i]["center"], dps[(i + 1) % 4]["center"]
        if math.hypot(a["x"] - b["x"], a["y"] - b["y"]) > 20 and (a["x"] + b["x"]) / 2 > bx:
            best, bx = i, (a["x"] + b["x"]) / 2
    dps[best]["slingshot"] = True
    surface("LeftSlingShot", [(-5.35, 5.45), (-5.35, 7.55), (-3.82, 8.2)], sling_idx=2, hit=True, sling=True,
            material="Lodge Sling", side="Lodge Sling", elasticity=0.7, top=50.0)
    surface("RightSlingShot", [(4.05, 5.45), (2.52, 8.1), (4.05, 7.5)], sling_idx=0, hit=True, sling=True,
            material="Lodge Sling", side="Lodge Sling", elasticity=0.7, top=50.0)

    # ------------------------------------------------ flippers
    def flip(name, x, z, length, rb, rt, rest, active, upper=False):
        sa, ea = math.degrees(rest) + 90, math.degrees(active) + 90
        if name.startswith("Right"):
            sa -= 360; ea -= 360
        part(name, {"$type": "flipper", "center": P(x, z), "start_angle": round(sa, 2), "end_angle": round(ea, 2),
                    "base_radius": round(rb * S, 2), "end_radius": round(rt * S, 2), "flipper_radius_max": round(length * S, 2),
                    "flipper_radius_min": 0.0, "height": 50.0, "elasticity": 0.88, "elasticity_falloff": 0.15, "enabled": True,
                    "mass": 1.0, "friction": 0.6, "return": 0.058, "strength": 2300.0 if upper else 2600.0, "torque_damping": 0.75,
                    "torque_damping_angle": 6.0, "material": "Lodge Flipper", "rubber_material": "Lodge Rubber", "rubber_height": 19.0,
                    "rubber_thickness": 7.0, "rubber_width": 24.0, "visible": False, "override_physics": 0, "scatter": 0.0,
                    "ramp_up": 0.0, "surface": "", "image": "", "reflection_enabled": True})
    flip("LeftFlipper", -3.80, 9.65, 2.38, 0.24, 0.14, 0.44, -0.62)
    flip("RightFlipper", 2.38, 9.65, 2.38, 0.24, 0.14, math.pi - 0.44, math.pi + 0.54)
    flip("LeftFlipper1", -5.95, 0.9, 1.90, 0.27, 0.17, 0.46, -0.56, upper=True)
    flip("RightFlipper1", 4.82, 1.15, 2.02, 0.27, 0.17, math.pi - 0.44, math.pi + 0.54, upper=True)

    # ------------------------------------------------ plunger lane (a full plunge rides the hidden lane under the diner)
    lx = 6.55
    part("Plunger", {"$type": "plunger", "center": P(lx, 12.05), "width": 25.0, "height": 20.0, "stroke": 150.0, "speed_pull": 0.5,
                     "speed_fire": 80.0, "mech_strength": 85.0, "mech_plunger": True, "auto_plunger": False, "park_position": 0.1667,
                     "momentum_transfer": 1.0, "scatter_velocity": 0.0, "type": 3, "material": "Metal", "visible": True, "surface": "",
                     "anim_frames": 1, "reflection_enabled": True})
    kicker("BallRelease", lx, 10.4, 25.0, kind=0, enabled=False)
    trigger("ShooterRise", lx, 6.45, 28.0, shape=0, visible=False)
    # the top of the lane, above the diner wall: a hidden kicker launches the ball up to the arch and catches it
    # again if it falls back
    kicker("LaneTop", 6.42, -6.95, 25.0, kind=0)
    part("LaneGate", {"$type": "gate", "center": P(divX, -11.45), "length": round(3.6 * S * 0.85, 1), "height": 60.0, "rotation": -90.0,
                      "two_way": False, "type": 1, "material": "Metal", "show_bracket": False, "visible": False, "collidable": True,
                      "angle_min": 0.0, "angle_max": 1.5707963, "damping": 0.95, "elasticity": 0.3, "friction": 0.1,
                      "gravity_factor": 2.0, "surface": ""})
    trigger("LaneExit", 4.9, -11.3, 34.0, shape=0, visible=False)
    # the drain: the whole gap between the aprons
    part("Drain", {"$type": "trigger", "center": P(-0.7, 12.95), "enabled": True, "radius": 25.0, "shape": 0, "visible": False,
                   "dragpoints": [dp(-2.4, 12.62), dp(1.0, 12.62), dp(1.0, 13.25), dp(-2.4, 13.25)], "material": "Metal",
                   "hit_height": 50.0, "rotation": 0.0, "scale_x": 1.0, "scale_y": 1.0, "wire_thickness": 2.0,
                   "anim_speed": 1.0, "surface": ""})
    # the bottom of the Pinecrest Diner returns the ball to the plunger, as on the web table
    part("DinerReturn", {"$type": "trigger", "center": P(9.6, 8.9), "enabled": True, "radius": 25.0, "shape": 0, "visible": False,
                         "dragpoints": [dp(7.5, 7.15), dp(11.7, 7.15), dp(11.7, 10.5), dp(7.5, 10.5)], "material": "Metal",
                         "hit_height": 50.0, "rotation": 0.0, "scale_x": 1.0, "scale_y": 1.0, "wire_thickness": 2.0,
                         "anim_speed": 1.0, "surface": ""})
    rail("BottomWall", -7.4, 13.3, 7.4, 13.3, thick=0.3, top=40.0, visible=False)

    # ------------------------------------------------ bumpers
    bumpers = [("BumperPine", -2.25, -8.35, 0.64, "Lodge Green"), ("BumperCedar", 0.15, -7.55, 0.64, "Lodge Cedar"),
               ("BumperStump", -1.15, -5.65, 0.64, "Lodge Amber"), ("CoilWest", -5.05, -2.35, 0.44, "Lodge Blue"),
               ("CoilEast", -2.55, -2.35, 0.44, "Lodge Blue"), ("BumperEspresso", 8.35, -5.15, 0.46, "Lodge Red"),
               ("BumperBurger", 9.65, -2.05, 0.46, "Lodge Red"), ("BumperBooth", 8.45, -0.55, 0.46, "Lodge Red"),
               ("BumperStudyLamp", -8.85, -9.25, 0.46, "Lodge Amber")]
    for n, x, z, r, m in bumpers:
        part(n, {"$type": "bumper", "center": P(x, z), "radius": round(r * S * 1.0, 1), "force": 12.0, "threshold": 1.0, "scatter": 0.0,
                 "height_scale": 85.0, "ring_speed": 0.5, "orientation": 0.0, "material": m, "base_material": "Lodge Wall Top",
                 "skirt_material": m, "ring_material": "Metal", "cap_visible": False, "base_visible": False, "ring_visible": False,
                 "skirt_visible": False, "hit_event": True, "collidable": True, "surface": "", "reflection_enabled": True})

    # ------------------------------------------------ drop targets (kind 1 = beveled drop)
    drops = [("DropCurtainL1", -4.8, 2.75, math.pi / 2 - 0.14, False), ("DropCurtainL2", -4.55, 3.85, math.pi / 2 - 0.18, False),
             ("DropCurtainL3", -4.25, 4.95, math.pi / 2 - 0.22, False), ("DropCurtainR1", 1.9, 2.85, math.pi / 2 + 0.15, False),
             ("DropCurtainR2", 2.15, 4.05, math.pi / 2 + 0.18, False), ("PopCurtainBL", -3.15, -0.55, 0.32, True),
             ("PopCurtainBR", 0.45, -0.55, -0.32, True), ("PopCurtainFR", 1.75, 5.15, math.pi / 2 + 0.30, True),
             ("DropPie", 4.55, -7.15, math.pi / 2 + 0.14, False), ("DropTart", 4.65, -5.95, math.pi / 2 + 0.06, False),
             ("DropSpecial", 4.45, -0.55, math.pi / 2 - 0.14, False), ("DropOwl1", -2.15, -12.35, 0.35, False),
             ("DropOwl2", -0.35, -12.75, 0.0, False), ("DropOwl3", 1.65, -12.05, -0.35, False)]
    for n, x, z, a, down in drops:
        target(n, x, z, 1, line_rot(a), "Lodge Curtain" if "Curtain" in n else ("Lodge Cream" if n in ("DropPie", "DropTart", "DropSpecial") else "Lodge Owl"),
               width=0.88, dropped=down)

    # ------------------------------------------------ stand-up targets (kind 4 = rectangle, 8 = slim)
    stand = [("Sawmill", -5.35, -12.85, 0.58), ("BookshelfSwitch", -6.55, -6.75, math.pi / 2 + 0.12), ("LodgeDeskBell", 4.55, -10.35, -0.72),
             ("Jukebox", 8.85, 5.55, 0.0), ("Lockers", -6.82, 2.85, math.pi / 2), ("BonusBell", 0.85, -3.55, -0.25),
             ("GottaLight", 1.55, -1.45, -0.35), ("WelcomeSign", -4.95, -11.55, 0.42), ("Percolator", 10.55, 2.75, math.pi / 2),
             ("WhiteHorse", 5.05, -11.95, -0.45), ("Football", 3.35, -13.45, -0.32), ("Border", 4.35, -12.65, -0.58),
             ("CedarLog", -5.55, -10.05, 0.64), ("Diary", -3.75, -10.65, 0.52), ("Donut", 8.20, 3.15, math.pi / 2),
             ("Letter", 2.35, -8.85, -0.45), ("Railcar", 9.10, -6.95, -0.075), ("MealsEdge", 5.56, 5.95, math.pi / 2 - 0.12),
             ("SlotMachine", -9.75, -4.25, math.pi / 2), ("SlotLedger", -10.15, -5.65, math.pi / 2 + 0.18), ("SlotToken", -10.15, -2.85, math.pi / 2 - 0.18),
             ("RoadhouseBooth", -3.15, -12.05, 0.28), ("Tracker", 4.95, -8.15, -1.15), ("Whisperer", -5.45, -6.45, 1.15),
             ("DinerOrderPad", 10.95, -5.85, math.pi / 2 + 0.18), ("DinerPieSafe", 8.30, -2.95, math.pi / 2), ("DinerEnvelope", 10.85, -0.95, math.pi / 2 - 0.18),
             ("DinerCounter", 10.35, 4.55, math.pi / 2 - 0.14), ("DinerMenu", 11.58, -6.70, math.pi / 2), ("DinerPlate", 11.56, -4.75, math.pi / 2),
             ("DinerStool1", 11.54, -2.20, math.pi / 2), ("DinerSign", 11.58, 0.55, math.pi / 2), ("DinerPhone", 11.56, 1.85, math.pi / 2),
             ("DinerStool2", 11.54, 3.55, math.pi / 2), ("StudyMap", -10.25, -10.05, math.pi / 2 + 0.22), ("StudyKey", -10.35, -8.85, math.pi / 2),
             ("StudyFolio", -10.25, -7.65, math.pi / 2 - 0.22)]
    for n, x, z, a in stand:
        # wall-mounted diner targets sit just inside the diner's right wall
        if n.startswith("Diner") and x > 11.4:
            x = 11.45
        target(n, x, z, 4 if n not in ("Tracker", "Whisperer", "MealsEdge") else 8, line_rot(a), "Lodge Target", width=0.9)
    # specials
    target("CoffeeCup", -1.45, -11.35, 3, 0.0, "Lodge Amber")
    target("Mystery", -1.25, -2.15, 3, 0.0, "Lodge Violet")
    target("Stoplight", -0.55, -3.65, 3, 0.0, "Lodge Red")
    for n, x, z in (("Chair", -2.42, 2.38), ("Lamp", -0.18, 1.52), ("Statue", -0.32, 3.18)):
        target(n, x, z, 3, 0.0, "Lodge Gold")

    # ------------------------------------------------ rollovers, scoops, portal, locker, slot lane
    for n, x in (("LaneP", -1.55), ("LaneI", 0.0), ("LaneE", 1.55)):
        trigger(n, x, -14.8, 26.0, shape=1)
    trigger("Millrace", -5.95, -5.25, 36.0, shape=2)
    trigger("UpperClue", -0.9, -9.35, 34.0, shape=2)
    trigger("SlotLane", -7.2, -4.25, 40.0, shape=0, visible=False)
    kicker("Cellar", 3.65, -8.35, 38.0, kind=1)
    kicker("Booth", 4.05, -1.85, 38.0, kind=1)
    kicker("OwlCave", -3.75, -13.65, 36.0, kind=1)
    kicker("Portal", -1.3, 1.8, 46.0, kind=1)
    trigger("GoldenPearl", -1.3, 3.45, 40.0, shape=2)
    kicker("Locker", -6.62, 4.15, 34.0, kind=4)

    # ------------------------------------------------ ramps: entrances, exits and overhead tracks
    for n, x, z, r in (("SheriffIn", -3.8, -3.65, 1.08), ("TimberIn", 2.25, -2.95, 1.12), ("RoadhouseIn", -6.55, -2.55, 0.94)):
        trigger(n, x, z, round(r * S * 0.85, 1), shape=0, visible=False, hit_height=30.0)
    for n, x, z in (("SheriffOut", 5.30, 0.25), ("TimberOut", -5.25, 0.05), ("RoadhouseOut", -5.80, 5.75)):
        kicker(n, x, z, 25.0, kind=0, enabled=False)
    # the overhead ramp tracks are the web table's own (in the captured scene)

    # ------------------------------------------------ inserts
    inserts = [("LSeal1", -2.1, 6.3, '#a78bfa'), ("LSeal2", -1.3, 6.0, '#a78bfa'), ("LSeal3", -0.5, 6.3, '#a78bfa'),
               ("LLock", -1.3, 0.7, '#ff3b3b'), ("LLock1", -2.0, 0.2, '#ff3b3b'), ("LLock2", -0.6, 0.2, '#ff3b3b'),
               ("LPearl", -1.3, 4.35, '#fff3c4'), ("LSheriff", -3.8, -2.5, '#5ab8ff'), ("LTimber", 2.1, -1.9, '#d38b4a'),
               ("LRoadhouse", -6.3, -1.6, '#ff4d6d'), ("LP", -1.55, -13.9, '#ffd166'), ("LI", 0.0, -13.95, '#ffd166'),
               ("LE", 1.55, -13.9, '#ffd166'), ("LCellar", 3.65, -7.4, '#7bd389'), ("LBooth", 3.7, -1.0, '#7bd389'),
               ("LOwlCave", -3.75, -12.6, '#7bd389'), ("LLocker", -6.62, 5.1, '#ff9f1c'), ("LExtraBall", -0.7, 10.6, '#ff3b3b'),
               ("LShootAgain", -0.7, 11.7, '#ffd166'), ("LJackpot", -1.3, -1.0, '#fff3c4'), ("LPieTime", 0.0, -13.0, '#ffd166'),
               ("LStudy", -6.9, -8.45, '#d38b4a'), ("LMeals", 4.9, 5.0, '#ff9f1c')]
    for n, x, z, c in inserts:
        light(n, x, z, c, radius=26.0)

    part("Tick", {"$type": "timer", "center": {"x": 40.0, "y": 40.0}, "timer_enabled": True, "timer_interval": 100})
    part("FastTick", {"$type": "timer", "center": {"x": 80.0, "y": 40.0}, "timer_enabled": True, "timer_interval": -1})  # every frame
    for n, y1, y2, col, size, txt in (("ScoreText", 14.0, 100.0, '#fff3c4', 260000, "LODGER PINBALL"),
                                      ("InfoText", 104.0, 150.0, '#a78bfa', 130000, "PRESS START")):
        part(n, {"$type": "textbox", "v1": {"x": 20.0, "y": y1}, "v2": {"x": 560.0, "y": y2}, "alignment": 2,
                 "back_color": rgb('#0b0b12'), "font_color": rgb(col), "transparent": True, "dmd": False, "intensity_scale": 1.5,
                 "text": txt, "font": {"name": "Arial", "size": size, "weight": 700, "charset": 0, "italic": False,
                                       "underline": False, "strikethrough": False}})

    # ------------------------------------------------ the web table's own 3D scene as primitives
    cap = Capture(capdir, "base")
    piv = {"FlipL": (-3.80, 9.65), "FlipR": (2.38, 9.65), "FlipL1": (-5.95, 0.9), "FlipR1": (4.82, 1.15)}
    drop_pos = {n: (x, z) for n, x, z, a, d in drops}

    def to_vpx(Pts):
        Pts = np.asarray(Pts, dtype=np.float64)
        return np.c_[(Pts[:, 0] + OX) * S, (Pts[:, 2] + OZ) * S, Pts[:, 1] * S]

    def bbox(m):
        if not m.get("position"):
            return None
        Ms = mesh_matrices(m)
        if not Ms:
            return None
        Pp = np.array(m["position"]).reshape(-1, 3)
        Q = (np.c_[Pp, np.ones(len(Pp))] @ Ms[0].T)[:, :3]
        return Q.min(0), Q.max(0)

    def classify(m, c):
        path = m["path"]
        if m.get("sprite"):
            return "Deco"
        bb = bbox(m)
        if bb is None:
            return "Deco"
        mn, mx = bb
        ctr = (mn + mx) / 2
        nv = len(m["position"]) // 3
        if path.startswith("world:"):   # the world built around the table group
            return None if (mx - mn).max() > 200 else "World"
        if mx[1] <= 0.09:          # floors and floor art: in the playfield picture
            return None
        if nv in (841,) and abs(ctr[0] - 6.55) < 0.6 and ctr[2] > 10.5:   # the ball
            return None
        if abs(ctr[0] - 6.55) < 0.4 and mn[2] > 11.2 and mx[1] < 0.7 and nv < 120:  # the web plunger (VPX draws its own)
            return None
        if path == "Group/Mesh" and nv in (24, 100) and mx[1] < 0.7:
            for g, (fx, fz) in piv.items():
                if abs(ctr[0] - fx) < 1.4 and abs(ctr[2] - fz) < 0.8 and (mx[0] - mn[0]) < 2.6:
                    return g
        if "/BookshelfPivot/" in path:
            return "Shelf"
        if "/FanBlade_" in path or "/BladeBracket_" in path:
            return "Fan"
        if mx[1] < 1.3 and mx[1] > 0.15:
            for n, (x, z) in drop_pos.items():
                if abs(ctr[0] - x) < 0.5 and abs(ctr[2] - z) < 0.5 and (mx[0] - mn[0]) < 1.2 and (mx[2] - mn[2]) < 1.2:
                    return "V" + n
        return "Deco"

    pivots = {g: [X(x), Y(z), 0.0] for g, (x, z) in piv.items()}
    for n, (x, z) in drop_pos.items():
        pivots["V" + n] = [X(x), Y(z), 0.0]
    conv = SceneToVPX(to_vpx, classify, pivots=pivots, simplify={"World": 0.6})
    conv.add_capture(cap)
    for g in ("Shelf", "Fan"):  # pivots at their own hinge / hub
        bs = [b for k, b in conv.buckets.items() if k[0] == g]
        if bs:
            Pv = np.vstack([np.vstack(b.P) for b in bs])
            if g == "Shelf":
                conv.pivots[g] = [float(Pv[:, 0].min()), float(Pv[:, 1].min()), 0.0]
            else:
                conv.pivots[g] = [float((Pv[:, 0].min() + Pv[:, 0].max()) / 2), float((Pv[:, 1].min() + Pv[:, 1].max()) / 2), 0.0]
    (pack / "meshes").mkdir(exist_ok=True)
    prims, _imgs = conv.emit(pack, material_name="Web Decor")
    for name in sorted(prims):
        d = {k: v for k, v in prims[name].items() if not k.startswith("_")}
        part(name, d)
    by_group = {}
    for name, d in prims.items():
        by_group.setdefault(d["_group"], []).append(name)
    head = ["' ---- generated by build_vpz.py: Subs that move the web table's own moving pieces", "Option Explicit"]
    for g in sorted(by_group):
        if g in conv.pivots:
            head.append(f"Sub {g}_Set(tz, rz)")
            head += [f"\t{nm}.TransZ = tz : {nm}.ObjRotZ = rz" for nm in sorted(by_group[g])]
            head.append("End Sub")
    for n in drop_pos:
        if "V" + n not in by_group:
            head += [f"Sub V{n}_Set(tz, rz)", "End Sub"]
    head += ["Sub DropVis(n, z)", "\tSelect Case n"] + [f'\t\tCase "{n}" : V{n}_Set z, 0' for n in drop_pos] + ["\tEnd Select", "End Sub"]
    for g in ("Shelf", "Fan", "FlipL", "FlipR", "FlipL1", "FlipR1"):
        if g not in by_group:
            head += [f"Sub {g}_Set(tz, rz)", "End Sub"]
    script_path = out / "Lodger.script.vbs"
    script_path.write_text("\n".join(head) + "\n" + (HERE / "script.vbs").read_text())
    nverts = sum(d.get("_verts", 0) for d in prims.values())
    print(f"scene: {len(prims)} primitives, {nverts} vertices, groups {sorted(by_group)}")

    for n in order:
        (pack / "parts" / f"{n}.json").write_text(json.dumps(parts[n], indent=2))

    # ------------------------------------------------ materials
    mats = []
    for f in sorted((blank / "materials").glob("*.json")):
        shutil.copy(f, pack / "materials" / f.name)
        mats.append(f.stem)
    base = json.loads((blank / "materials" / "Plastic.json").read_text())
    for name, glossy, rough, op in (("Web Decor", '#3a3a3a', 0.55, None), ("Web Decor Glow", '#000000', 1.0, None),
                                    ("Web Decor Alpha", '#3a3a3a', 0.55, 1.0), ("Web Decor Glow Alpha", '#000000', 1.0, 1.0)):
        m = dict(base)
        m.update({"base_color": rgb('#ffffff'), "glossy_color": rgb(glossy), "roughness": rough})
        if op is not None:
            m.update({"is_opacity_active": True, "opacity": op})
        (pack / "materials" / f"{name}.json").write_text(json.dumps(m, indent=2))
        mats.append(name)
    for name, col, rough in [("Lodge Wall Top", '#3b2618', 0.6), ("Lodge Wall Side", '#5a3a22', 0.5), ("Lodge Shelf", '#6b4226', 0.55),
                             ("Lodge Sling", '#7a1f2b', 0.4), ("Lodge Flipper", '#f4efe6', 0.3), ("Lodge Rubber", '#1b1b1b', 0.8),
                             ("Lodge Green", '#2f6b3f', 0.35), ("Lodge Cedar", '#b5652b', 0.35), ("Lodge Amber", '#f2a33a', 0.3),
                             ("Lodge Blue", '#3f8fd8', 0.3), ("Lodge Red", '#c8303f', 0.3), ("Lodge Curtain", '#a3162a', 0.45),
                             ("Lodge Cream", '#f1e3c6', 0.4), ("Lodge Owl", '#8a6a3f', 0.4), ("Lodge Target", '#f2d16b', 0.35),
                             ("Lodge Violet", '#8f6bd8', 0.3), ("Lodge Gold", '#d8b24a', 0.25)]:
        m = dict(base)
        m.update({"base_color": rgb(col), "glossy_color": rgb('#5a5a5a'), "roughness": rough})
        (pack / "materials" / f"{name}.json").write_text(json.dumps(m, indent=2))
        mats.append(name)

    # ------------------------------------------------ images
    for n in ("abandoned_games_room_02_1k_17p", "abandoned_games_room_02_1k_35p", "Scratches"):
        data = [p for p in (blank / "images").glob(n + ".*") if p.suffix != ".json"][0]
        shutil.copy(data, pack / "images" / data.name)
        shutil.copy(blank / "images" / f"{n}.json", pack / "images" / f"{n}.json")
    from PIL import Image, ImageDraw, ImageFont
    tex = lodger / "assets/textures"
    # the playfield: the web table's own floors, rendered top-down and unlit (wood field, casino carpet, study floor,
    # diner checker, inserts, scoops and floor art) across the whole cabinet
    pf = Image.open(capdir / "topdown.png").convert("RGB")
    pf = pf.resize((pf.width // 4 * 4, pf.height // 4 * 4))
    tmp = out / "Playfield Lodger.webp"
    pf.save(tmp, quality=92, method=6)
    def add_image(name, src):
        w, h = Image.open(src).size
        shutil.copy(src, pack / "images" / f"{name}{src.suffix}")
        (pack / "images" / f"{name}.json").write_text(json.dumps({"$type": "image", "import_path": src.name, "width": w, "height": h, "alpha_test": -1.0, "opaque": True}, indent=2))
    add_image("Playfield Lodger", tmp); tmp.unlink()
    bg = Image.open(tex / "backglass_art.png").convert("RGB")
    tmp = out / "Backglass Lodger.webp"; bg.save(tmp, quality=90, method=6); add_image("Backglass Lodger", tmp); tmp.unlink()

    # ------------------------------------------------ sounds (Lodger's own, Opus)
    audio = lodger / "assets/audio"
    files = [f for f in sorted(audio.iterdir()) if f.suffix in (".wav", ".mp3")] + [f for f in sorted((audio / "story").iterdir()) if f.suffix in (".wav", ".mp3")]
    for f in files:
        dst = pack / "sounds" / f"{f.stem}.opus"
        music = f.stem.startswith(("bgm_", "ambient_"))
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(f), "-c:a", "libopus", "-b:a", "96k" if music else "48k", str(dst)], check=True)
        bgl = f.stem.startswith(("vo_", "bgm_", "ambient_", "story_", "phone_", "jackpot"))
        (pack / "sounds" / f"{f.stem}.json").write_text(json.dumps({"$type": "sound", "import_path": f.name, "output_target": "backglass" if bgl else "playfield",
                                                                     "volume_offset": 0, "left_right_offset": 0, "rear_front_offset": 0}, indent=2))
    shutil.copy(blank / "renderprobes/Playfield Reflections.json", pack / "renderprobes/Playfield Reflections.json")

    # ------------------------------------------------ table.json
    t = json.loads((blank / "table.json").read_text())
    t.update({
        "name": "Table1", "right": X(XMAX), "bottom": Y(ZMAX), "image": "Playfield Lodger", "backdrop_image_0": "Backglass Lodger",
        "backdrop_image_1": "", "backdrop_image_2": "", "playfield_material": "Playfield", "ball_image": "abandoned_games_room_02_1k_17p",
        "env_image": "abandoned_games_room_02_1k_35p", "ball_image_decal": "Scratches", "image_color_grade": "",
        "materials": mats, "renderprobes": ["Playfield Reflections"], "parts": order, "collections": [],
        "table_name": "Lodger Pinball", "author": "Evo (Realitycraft)", "table_version": "0.1", "release_date": "",
        "author_email": "", "web_site": "https://evo.ist",
        "blurb": "A four-flipper Pacific Northwest mystery pinball: a sawmill town, a diner, a timber study and a velvet portal.",
        "description": "Visual Pinball X 10.9 port of Lodger Pinball, built from the web table's own layout, art and sound.",
        "rules": "Earn Mirror Seals (ramps, hideaways, Owl Cave, Lockers, Timber Study, Waterfall) to light the lock at the Velvet Portal; lock 2 balls for Mirror Multiball. Six ramps start Echoes of the Mill multiball. P-I-E lanes start Pie Time. The portal opens the Red Lodge when no lock is lit.",
        "glass_top_height": 300.0, "glass_bottom_height": 120.0, "global_emission_scale": 0.8, "env_emission_scale": 2.5, "exposure": 1.2,
        "win_editor_view_offset_x": X(0.5), "win_editor_view_offset_y": Y(-2.0),
    })
    t["desktop_view"].update({"mode": 1, "inclination": 55.0, "fov": 50.0, "layback": 0.0, "view_x": 0.0, "view_y": 700.0, "view_z": 2500.0, "vertical_ofs": 0.0})
    t["cabinet_view"].update({"scale_x": 0.85, "scale_y": 0.85, "scale_z": 0.85, "view_y": 380.0})
    (pack / "table.json").write_text(json.dumps(t, indent=2))
    shutil.copy(script_path, pack / "script.vbs")
    man = json.loads((blank / "manifest.json").read_text())
    man.update({"name": "Lodger Pinball", "author": "Evo (Realitycraft)", "version": "0.1", "description": t["description"]})
    (pack / "manifest.json").write_text(json.dumps(man, indent=2))
    z = out / "Lodger.vpz"
    if z.exists():
        z.unlink()
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(pack.rglob("*")):
            if f.is_file():
                zf.write(f, f.relative_to(pack).as_posix())
    print(f"parts {len(order)}, sounds {len(list((pack / 'sounds').glob('*.opus')))} -> {z} ({z.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]))
