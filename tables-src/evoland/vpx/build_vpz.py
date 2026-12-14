#!/usr/bin/env python3
"""
Builds Evoland as a Visual Pinball X 10.9 table pack (.vpz).

Geometry comes from Evoland's own tableConfig.ts (positions in Evoland units: x -8..8,
z -12..12, +z toward the player). Scale: the Evoland ball (radius 0.34) becomes VPX's
standard ball (radius 25 VPU), so 1 unit = 73.5 VPU and every part keeps its size
relative to the ball. The result is a wide-body table (about 1176 x 1823 VPU).

The look comes from the Pillowfort table itself: tools/vpx/capture_scene.mjs records the live three.js scene and an
unlit top-down picture of its floors, and tools/vpx/scene2vpx.py turns the scene into primitives. The cabinet, the
backbox, the rides, the coaster tracks, the shops, the carousel and the park around the table are the web table's
own models and art. VPX parts the ball touches are invisible where the web models already draw them; the flippers,
drop targets and the carousel are their own primitives so the script can move them.

Usage: python3 build_vpz.py <evoland public dir> <capture dir> <vpx blank pack dir> <out dir>
  capture dir: node tools/vpx/capture_scene.mjs evoland <dir> --topdown -9.6,-13.8,11.8,13.4,0.09,56
  evoland public dir: public/tables/evoland (art + audio)
  vpx blank pack dir: VPX 10.9 source src/assets/blankTable.vpz (materials, ball/env images)
  out dir: receives Evoland/ (pack folder) and Evoland.vpz (zip)
"""
import json, math, os, shutil, subprocess, sys, zipfile
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / "tools" / "vpx"))
from scene2vpx import Capture, SceneToVPX, mesh_matrices  # noqa: E402

S = 73.5  # VPU per Evoland unit
ZMAX = 12.8  # bottom of play (the drain sits just below z = 12.15)
OX, OZ = 9.6, 13.8          # table origin: the web cabinet and park edge
TRIGHT, TBOTTOM = 11.8, 13.4


def X(x): return round((x + OX) * S, 3)
def Y(z): return round((z + OZ) * S, 3)
def H(h): return round(h * S, 3)
def P(x, z): return {"x": X(x), "y": Y(z)}
def rgb(hexstr):  # '#rrggbb' or 0xRRGGBB -> VPX BGR int
    v = int(hexstr.lstrip('#'), 16) if isinstance(hexstr, str) else hexstr
    r, g, b = (v >> 16) & 255, (v >> 8) & 255, v & 255
    return r | (g << 8) | (b << 16)


parts = {}   # name -> json
order = []   # z-order

def part(name, d):
    assert name not in parts, name
    parts[name] = d
    order.append(name)
    return d

def dp(x, z, slingshot=False, smooth=False, h=0.0):
    return {"center": P(x, z), "ui_locked": False, "ui_visible": True, "position_z": H(h),
            "smooth": smooth, "slingshot": slingshot, "auto_texture": True, "texture_coordinate": 0.0}


def area(pts):  # signed area in VPX screen coords (y down)
    s = 0.0
    for i in range(len(pts)):
        x1, y1 = X(pts[i][0]), Y(pts[i][1])
        x2, y2 = X(pts[(i + 1) % len(pts)][0]), Y(pts[(i + 1) % len(pts)][1])
        s += x1 * y2 - x2 * y1
    return s / 2


def surface(name, pts, top=50.0, sling_idx=None, visible=True, material="Evo Wall Top", side="Evo Wall Side",
            elasticity=0.4, hit=False, sling=False):
    """pts in Evoland units, any winding: written with the winding VPX's own template uses."""
    visible = False  # the web table's own walls draw these
    flags = [False] * len(pts)
    if sling_idx is not None:
        flags[sling_idx] = True
    if area(pts) > 0:  # make it match the template (negative area)
        pts = [pts[0]] + pts[1:][::-1]
        if sling_idx is not None:
            # the edge i->i+1 becomes (i+1)->i after reversal: flag moves to the new start of that edge
            n = len(pts)
            old_end = (sling_idx + 1) % n
            new_start = (n - old_end) % n
            flags = [False] * n
            flags[new_start] = True
    return part(name, {
        "$type": "surface",
        "dragpoints": [dp(x, z, slingshot=f) for (x, z), f in zip(pts, flags)],
        "collidable": True, "droppable": False, "elasticity": elasticity, "elasticity_falloff": 0.0,
        "height_bottom": 0.0, "height_top": top, "hitEvent": hit, "is_bottom_solid": False,
        "overwrite_physics": True, "friction": 0.3, "scatter": 0.0,
        "side_material": side, "top_material": material, "side_visible": visible, "visible": visible,
        "slingshot_animation": sling, "slingshot_force": 70.0 if sling else 80.0, "slingshot_threshold": 2.0,
        "threshold": 1.0, "reflection_enabled": True,
    })


def rail(name, x1, z1, x2, z2, thick=0.16, **kw):
    dx, dz = x2 - x1, z2 - z1
    L = math.hypot(dx, dz)
    nx, nz = -dz / L * thick / 2, dx / L * thick / 2
    return surface(name, [(x1 + nx, z1 + nz), (x2 + nx, z2 + nz), (x2 - nx, z2 - nz), (x1 - nx, z1 - nz)], **kw)


def kicker(name, x, z, radius, kind=1, enabled=True, material="Metal"):
    # kind: 0 invisible, 1 hole, 2 cup, 3 hole simple, 4 williams, 5 gottlieb, 6 cup2
    return part(name, {"$type": "kicker", "center": P(x, z), "enabled": enabled, "fall_through": False,
                       "hit_accuracy": 0.7, "hit_height": 40.0, "orientation": 0.0, "scatter": 0.0,
                       "legacy_mode": False, "material": material, "radius": radius, "surface": "", "type": 0})  # the web scoops are in the floor art


def trigger(name, x, z, radius, shape=0, visible=True, material="Metal", hit_height=50.0):
    # shape: 0 none (invisible), 1 wire A, 2 star, 3 wire B, 4 button, 5 wire C, 6 wire D, 7 inder
    pts = []
    for i in range(8):
        a = i / 8 * math.tau
        pts.append(dp(x + math.cos(a) * radius / S, z + math.sin(a) * radius / S))
    return part(name, {"$type": "trigger", "center": P(x, z), "dragpoints": pts, "enabled": True,
                       "radius": radius, "shape": 0, "visible": False, "material": material,
                       "hit_height": hit_height, "rotation": 0.0, "scale_x": 1.0, "scale_y": 1.0, "wire_thickness": 2.0,
                       "anim_speed": 1.0, "surface": ""})


def light(name, x, z, color, radius=34.0, state=0.0, blink="10", intensity=6.0, bulb=False):
    return part(name, {"$type": "light", "center": P(x, z), "radius": radius, "color": rgb(color), "color2": rgb('#ffffff'),
                       "state": state, "blink_pattern": blink, "blink_interval": 160, "intensity": intensity,
                       "bulb_light": bulb, "show_bulb_mesh": False, "falloff_power": 2.0, "fader": 1,
                       "fade_speed_up": 0.2, "fade_speed_down": 0.1, "height": 0.0, "image": "", "image_mode": False,
                       "modulate_vs_add": 0.9, "transmission_scale": 0.5, "show_reflection_on_ball": True,
                       "visible": True, "surface": "", "dragpoints": [
                           dp(x + math.cos(i / 16 * math.tau) * radius / S, z + math.sin(i / 16 * math.tau) * radius / S)
                           for i in range(16)]})


def hittarget(name, x, z, kind, rot, color_mat, size=(32, 32, 32), drop=False):
    # kind: 1 drop beveled, 2 drop simple, 3 hit round, 4 hit rectangle, 5 fat rectangle, 6 fat square, 7 drop flat, 8 slim, 9 fat slim
    return part(name, {"$type": "hittarget", "position": {"x": X(x), "y": Y(z), "z": 0.0}, "size": {"x": size[0], "y": size[1], "z": size[2]},
                       "rot_z": rot, "target_type": kind, "material": color_mat, "visible": False, "collidable": True,
                       "is_dropped": False, "hitEvent": True, "threshold": 2.0, "elasticity": 0.35, "friction": 0.2,
                       "drop_speed": 0.5, "legacy_mode": False, "image": ""})


def face_toward(x, z, tx, tz):
    """rot_z (degrees) so a target at (x,z) faces the point (tx,tz). VPX targets face +y (the player) at 0."""
    return round(math.degrees(math.atan2(-(tx - x), (tz - z))), 2)


# ------------------------------------------------------------------ the table

def build(evo: Path, capdir: Path, blank: Path, out: Path):
    pack = out / "Evoland"
    if pack.exists():
        shutil.rmtree(pack)
    for d in ("parts", "materials", "images", "sounds", "renderprobes", "collections"):
        (pack / d).mkdir(parents=True)

    # ---------------- outer cabinet walls: one U-shaped wall around the playfield
    inner = [(-8.0, ZMAX)] + [(-8.0, -8.2)]
    for i in range(1, 24):
        a = math.pi + i / 24 * math.pi
        inner.append((math.cos(a) * 8.0, -8.2 + math.sin(a) * 3.8))
    inner += [(8.0, -8.2), (8.0, ZMAX)]
    outer = [(8.6, ZMAX), (8.6, -8.2)]
    for i in range(23, 0, -1):
        a = math.pi + i / 24 * math.pi
        outer.append((math.cos(a) * 8.6, -8.2 + math.sin(a) * 4.4))
    outer += [(-8.6, -8.2), (-8.6, ZMAX)]
    surface("OuterWall", inner + outer, top=80.0, elasticity=0.55)
    rail("BottomWall", -8.0, ZMAX - 0.05, 8.0, ZMAX - 0.05, thick=0.3, top=40.0, visible=False)

    # ---------------- inner walls from createTableWalls()
    W = [
        ("PlungerBottom", 6.82, 11.2, 8.0, 11.2),
        ("PlungerDivider", 6.82, -7.5, 6.82, 11.2),
        ("LeftApron", -8.0, 8.35, -4.2, 10.65), ("LeftApron2", -4.2, 10.65, -2.0, 12.15),
        ("LeftInlaneDivider", -6.52, 5.1, -6.52, 7.2), ("LeftInlaneRail", -6.52, 7.2, -3.84, 8.65),
        ("RightApron", 6.82, 8.35, 3.02, 10.65), ("RightApron2", 3.02, 10.65, 0.82, 12.15),
        ("RightInlaneDivider", 5.34, 5.1, 5.34, 7.2), ("RightInlaneRail", 5.34, 7.2, 2.66, 8.65),
        ("UpperLeftGuide", -8.0, -0.55, -7.1, 0.85), ("UpperRightGuide", 6.82, -1.9, 5.95, -0.45),
        ("ManorWallL", -6.25, -8.8, -5.65, -7.65), ("ManorWallR", -3.05, -8.8, -3.65, -7.65),
        ("LaneDivider1", -2.075, -9.55, -2.075, -8.1), ("LaneDivider2", -0.825, -9.55, -0.825, -8.1),
        ("LaneDivider3", 0.425, -9.55, 0.425, -8.1), ("LaneDivider4", 1.675, -9.55, 1.675, -8.1),
    ]
    for n, x1, z1, x2, z2 in W:
        rail(n, x1, z1, x2, z2, thick=0.18 if 'Divider' in n or 'Lane' in n else 0.16, elasticity=0.5)

    # slingshots (the edge facing the playfield kicks)
    surface("LeftSlingShot", [(-5.04, 4.35), (-5.04, 6.2), (-3.65, 6.95)], sling_idx=2, top=50.0, hit=True, sling=True,
            material="Evo Sling", side="Evo Sling", elasticity=0.7)
    surface("RightSlingShot", [(3.86, 4.35), (2.47, 6.95), (3.86, 6.2)], sling_idx=0, top=50.0, hit=True, sling=True,
            material="Evo Sling", side="Evo Sling", elasticity=0.7)

    # ---------------- flippers (angles: VPX 0 = pointing up, clockwise)
    def flip(name, x, z, length, rb, rt, rest, active, upper=False):
        part(name, {"$type": "flipper", "center": P(x, z), "start_angle": round(math.degrees(rest) + 90, 2),
                    "end_angle": round(math.degrees(active) + 90, 2), "base_radius": round(rb * S, 2), "end_radius": round(rt * S, 2),
                    "flipper_radius_max": round(length * S, 2), "flipper_radius_min": 0.0, "height": 50.0,
                    "elasticity": 0.88, "elasticity_falloff": 0.15, "enabled": True, "mass": 1.0, "friction": 0.6,
                    "return": 0.058, "strength": 2600.0 if not upper else 2300.0, "torque_damping": 0.75, "torque_damping_angle": 6.0,
                    "material": "Evo Flipper", "rubber_material": "Evo Rubber", "rubber_height": 19.0, "rubber_thickness": 7.0,
                    "rubber_width": 24.0, "visible": False, "override_physics": 0, "scatter": 0.0, "ramp_up": 0.0, "surface": "",
                    "image": "", "reflection_enabled": True})
    flip("LeftFlipper", -3.64, 8.85, 2.52, 0.24, 0.17, 0.42, -0.54)
    flip("RightFlipper", 2.46, 8.85, 2.52, 0.24, 0.17, math.pi - 0.42, math.pi + 0.54)
    flip("LeftFlipper1", -6.85, 1.05, 2.20, 0.22, 0.16, 0.46, -0.52, upper=True)
    flip("RightFlipper1", 5.72, -0.25, 2.20, 0.22, 0.16, math.pi - 0.46, math.pi + 0.52, upper=True)
    # VPX wants the right flippers' angles in -180..0
    for n in ("RightFlipper", "RightFlipper1"):
        parts[n]["start_angle"] -= 360
        parts[n]["end_angle"] -= 360

    # ---------------- plunger lane
    part("Plunger", {"$type": "plunger", "center": P(7.41, 11.05), "width": 25.0, "height": 20.0, "stroke": 160.0,
                     "speed_pull": 0.5, "speed_fire": 80.0, "mech_strength": 85.0, "mech_plunger": True, "auto_plunger": False,
                     "park_position": 0.1667, "momentum_transfer": 1.0, "scatter_velocity": 0.0, "type": 3,
                     "material": "Metal", "visible": True, "surface": "", "anim_frames": 1, "reflection_enabled": True})
    kicker("BallRelease", 7.41, 8.4, 25.0, kind=0, enabled=False)
    part("LaneGate", {"$type": "gate", "center": P(7.385, -8.45), "length": round(2.25 * S * 0.9, 1), "height": 56.0,
                      "rotation": -59.3, "two_way": False, "type": 1, "material": "Metal", "show_bracket": False,
                      "visible": False, "collidable": True, "angle_min": 0.0, "angle_max": 1.5707963, "damping": 0.95,
                      "elasticity": 0.3, "friction": 0.1, "gravity_factor": 2.0, "surface": ""})
    trigger("LaneExit", 7.41, -6.6, 30.0, shape=0, visible=False)

    # ---------------- drain
    # the whole gap between the aprons
    part("Drain", {"$type": "trigger", "center": P(-0.59, 12.45), "enabled": True, "radius": 25.0, "shape": 0, "visible": False,
                   "dragpoints": [dp(-2.2, 12.1), dp(1.0, 12.1), dp(1.0, ZMAX - 0.12), dp(-2.2, ZMAX - 0.12)], "material": "Metal",
                   "hit_height": 50.0, "rotation": 0.0, "scale_x": 1.0, "scale_y": 1.0, "wire_thickness": 2.0,
                   "anim_speed": 1.0, "surface": ""})

    # ---------------- bumpers
    for n, (x, z, col, mat) in {
        "Bumper1": (-0.35, -6.55, '#2dd4bf', "Evo Mint"),
        "Bumper2": (1.75, -5.05, '#ff6b5b', "Evo Coral"),
        "Bumper3": (-2.15, -4.85, '#fbbf24', "Evo Gold"),
    }.items():
        part(n, {"$type": "bumper", "center": P(x, z), "radius": 50.0, "force": 13.0, "threshold": 1.0, "scatter": 0.0,
                 "height_scale": 90.0, "ring_speed": 0.5, "orientation": 0.0, "material": mat, "base_material": "Evo Wall Top",
                 "skirt_material": mat, "ring_material": "Metal", "cap_visible": False, "base_visible": False, "ring_visible": False,
                 "skirt_visible": False, "hit_event": True, "collidable": True, "surface": "", "reflection_enabled": True})
        light(n + "L", x, z, col, radius=70.0, state=1.0, intensity=8.0)
    # small "Astro-Spinner Bumper Cars" bumper
    part("BumperCars", {"$type": "bumper", "center": P(-1.25, 2.75), "radius": 31.0, "force": 10.0, "threshold": 1.0,
                        "height_scale": 70.0, "material": "Evo Pink", "base_material": "Evo Wall Top", "skirt_material": "Evo Pink",
                        "ring_material": "Metal", "hit_event": True, "collidable": True, "surface": "", "cap_visible": False,
                        "base_visible": False, "ring_visible": False, "skirt_visible": False})

    # ---------------- shop targets (round stand-ups facing the middle of the table)
    shops = [("ShopSouvenir", -6.15, -3.5, "Evo Mint"), ("ShopCandy", -6.05, 3.25, "Evo Coral"),
             ("ShopArcade", 4.85, 2.75, "Evo Gold"), ("ShopIceCream", 6.05, -5.25, "Evo Sky"), ("ShopPhoto", 0.70, 0.85, "Evo Tangerine")]
    for n, x, z, m in shops:
        hittarget(n, x, z, 3, face_toward(x, z, -0.6, 7.5), m, size=(36, 36, 36))

    # ---------------- drop target banks (face the middle)
    drops = [("DropLollipop", -3.65, 1.25), ("DropPopcorn", -3.35, 2.15), ("DropBalloon", -3.05, 3.05),
             ("DropTicket", 2.45, 0.85), ("DropPlushie", 2.15, 1.75), ("DropIceCream", 1.85, 2.65)]
    for n, x, z in drops:
        hittarget(n, x, z, 1, face_toward(x, z, -0.6, 7.5), "Evo Drop", size=(32, 32, 32))

    # ---------------- spinners on the orbits
    for n, x, z in (("Carousel", -6.2, -5.4), ("Whirlwind", 4.9, -6.2)):
        part(n, {"$type": "spinner", "center": P(x, z), "length": 90.0, "height": 60.0, "rotation": 0.0, "angle_max": 0.0,
                 "angle_min": 0.0, "damping": 0.9879, "elasticity": 0.3, "material": "Metal", "show_bracket": False,
                 "visible": False, "surface": ""})

    # ---------------- saucers / scoops / ride kickers
    kicker("Manor", -4.65, -8.15, 40.0, kind=1)
    kicker("Funhouse", -0.55, -1.15, 36.0, kind=1)
    kicker("DropTower", -4.35, -4.65, 34.0, kind=1)
    kicker("FerrisWheel", -6.95, -6.95, 34.0, kind=4)
    kicker("LogFlume", 5.45, -7.65, 34.0, kind=1)
    kicker("Monorail", 5.95, 1.45, 30.0, kind=4)
    kicker("Safari", 3.3, -6.0, 32.0, kind=1)
    kicker("Aurora", 2.55, -9.85, 32.0, kind=1)
    trigger("CarRide", 3.7, -8.2, 60.0, shape=2, visible=True, material="Evo Gold")
    hittarget("SwingShip", -3.65, -0.25, 6, face_toward(-3.65, -0.25, 0, 6), "Evo Tangerine", size=(40, 40, 40))
    hittarget("Scrambler", 2.45, -0.85, 3, face_toward(2.45, -0.85, -0.6, 7), "Evo Violet", size=(40, 40, 40))

    # ---------------- E-V-O rollover lanes
    for n, x in (("LaneE", -1.45), ("LaneV", -0.2), ("LaneO", 1.05)):
        trigger(n, x, -8.75, 25.0, shape=1, visible=True)

    # ---------------- coaster entrances (rides) and train tunnels
    rides = [("CoasterWing", -5.25, -1.6), ("CoasterWater", 3.8, -2.4), ("CoasterSusp", -2.6, -2.75), ("CoasterHyper", 1.45, -3.15)]
    for n, x, z in rides:
        trigger(n + "In", x, z, 55.0, shape=0, visible=False, hit_height=30.0)
    exits = [("CoasterWingOut", -5.78, 5.45), ("CoasterWaterOut", 4.6, 5.45), ("CoasterSuspOut", 4.75, -0.85),
             ("CoasterHyperOut", -6.05, 0.2), ("TunnelEastOut", -5.78, 4.55), ("TunnelWestOut", -1.35, -10.55),
             ("MonorailOut", 6.2, -3.1)]
    for n, x, z in exits:
        kicker(n, x, z, 25.0, kind=0, enabled=False)
    trigger("TunnelEastIn", 5.9, 3.85, 34.0, shape=0, visible=False)
    trigger("TunnelWestIn", -7.05, 2.55, 34.0, shape=0, visible=False)
    kicker("TunnelEastMouth", 5.9, 3.85, 34.0, kind=3, enabled=False)  # just the hole graphic
    kicker("TunnelWestMouth", -7.05, 2.55, 34.0, kind=3, enabled=False)

    # the coaster tracks overhead are the web table's own (in the captured scene)

    # ---------------- insert lights (one per ride, letters, shops, modes)
    inserts = [
        ("LWing", -5.0, -0.6, '#38e8ff'), ("LWater", 3.55, -1.4, '#14b8a6'), ("LSusp", -2.45, -1.75, '#ff6b5b'), ("LHyper", 1.35, -2.15, '#fbbf24'),
        ("LCarousel", -6.2, -4.4, '#2dd4bf'), ("LWhirlwind", 4.9, -5.2, '#c084fc'), ("LManor", -4.65, -7.2, '#a78bfa'),
        ("LFunhouse", -0.55, -0.1, '#f472b6'), ("LCarRide", 3.7, -7.0, '#fbbf24'), ("LDropTower", -4.35, -3.75, '#38e8ff'),
        ("LFerris", -6.6, -6.1, '#38e8ff'), ("LLogFlume", 5.2, -6.8, '#22d3ee'), ("LBumperCars", -1.25, 3.55, '#f472b6'),
        ("LMonorail", 5.7, 2.3, '#34d399'), ("LSwingShip", -3.3, 0.55, '#fb923c'), ("LScrambler", 2.3, 0.1, '#c084fc'),
        ("LSafari", 3.3, -5.1, '#2dd4bf'), ("LAurora", 2.55, -9.0, '#fde047'),
        ("LE", -1.45, -7.75, '#5eead4'), ("LV", -0.2, -7.75, '#fde047'), ("LO", 1.05, -7.75, '#ff8a75'),
        ("LLock", -0.55, 0.85, '#f472b6'), ("LExtraBall", -0.59, 9.9, '#ff6b5b'), ("LShootAgain", -0.59, 11.0, '#fbbf24'),
        ("LJackpot", -0.59, -2.6, '#fde047'),
    ]
    for n, x, z, c in inserts:
        light(n, x, z, c, radius=30.0, state=0.0, intensity=10.0)

    # ---------------- timers and the desktop score box
    part("Tick", {"$type": "timer", "center": {"x": 40.0, "y": 40.0}, "timer_enabled": True, "timer_interval": 100})
    part("FastTick", {"$type": "timer", "center": {"x": 80.0, "y": 40.0}, "timer_enabled": True, "timer_interval": -1})  # every frame
    part("ScoreText", {"$type": "textbox", "v1": {"x": 20.0, "y": 14.0}, "v2": {"x": 520.0, "y": 100.0}, "alignment": 2,
                       "back_color": rgb('#0b0626'), "font_color": rgb('#fde047'), "transparent": True, "dmd": False,
                       "intensity_scale": 1.5, "text": "EVOLAND",
                       "font": {"name": "Arial", "size": 260000, "weight": 700, "charset": 0, "italic": False, "underline": False, "strikethrough": False}})
    part("InfoText", {"$type": "textbox", "v1": {"x": 20.0, "y": 104.0}, "v2": {"x": 520.0, "y": 150.0}, "alignment": 2,
                      "back_color": rgb('#0b0626'), "font_color": rgb('#5eead4'), "transparent": True, "dmd": False,
                      "intensity_scale": 1.3, "text": "PRESS START",
                      "font": {"name": "Arial", "size": 130000, "weight": 700, "charset": 0, "italic": False, "underline": False, "strikethrough": False}})

    # ---------------- the web table's own 3D scene as primitives
    cap = Capture(capdir, "base")
    piv = {"FlipL": (-3.64, 8.85), "FlipR": (2.46, 8.85), "FlipL1": (-6.85, 1.05), "FlipR1": (5.72, -0.25)}
    drop_pos = {n: (x, z) for n, x, z in drops}
    carousel = (-6.55, -5.4)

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
        bb = bbox(m)
        if bb is None:
            return "Deco"
        mn, mx = bb
        ctr = (mn + mx) / 2
        nv = len(m["position"]) // 3
        if path.startswith("world:"):         # the theme park built around the table
            return None if (mx - mn).max() > 200 else "World"
        if mx[1] <= 0.09:                     # floors and floor art: in the playfield picture
            return None
        if mx[0] - mn[0] < 0.75 and mx[1] - mn[1] < 0.75 and nv >= 400 and ctr[0] > 6.8 and ctr[2] > 7:   # the ball
            return None
        if path == "Group/Group/Mesh" and nv in (24, 100) and mx[1] < 0.6:
            for g, (fx, fz) in piv.items():
                if abs(ctr[0] - fx) < 1.5 and abs(ctr[2] - fz) < 0.8 and (mx[0] - mn[0]) < 2.8:
                    return g
        if mn[1] > 0.9 and abs(ctr[0] - carousel[0]) < 0.6 and abs(ctr[2] - carousel[1]) < 0.6 and "Scene/" in path:
            return "CarouselSpin"
        if mx[1] < 1.2:
            for n, (x, z) in drop_pos.items():
                if abs(ctr[0] - x) < 0.42 and abs(ctr[2] - z) < 0.42 and (mx[0] - mn[0]) < 1.0 and (mx[2] - mn[2]) < 1.0:
                    return "V" + n
        return "Deco"

    pivots = {g: [X(x), Y(z), 0.0] for g, (x, z) in piv.items()}
    for n, (x, z) in drop_pos.items():
        pivots["V" + n] = [X(x), Y(z), 0.0]
    pivots["CarouselSpin"] = [X(carousel[0]), Y(carousel[1]), 0.0]
    conv = SceneToVPX(to_vpx, classify, pivots=pivots)
    conv.add_capture(cap)
    (pack / "meshes").mkdir(exist_ok=True)
    prims, _imgs = conv.emit(pack, material_name="Web Decor")
    for name in sorted(prims):
        part(name, {k: v for k, v in prims[name].items() if not k.startswith("_")})
    by_group = {}
    for name, d in prims.items():
        by_group.setdefault(d["_group"], []).append(name)
    head = ["' ---- generated by build_vpz.py: Subs that move the web table's own moving pieces", "Option Explicit"]
    for g in sorted(set(list(pivots) + ["CarouselSpin"])):
        head.append(f"Sub {g}_Set(tz, rz)")
        head += [f"\t{nm}.TransZ = tz : {nm}.ObjRotZ = rz" for nm in sorted(by_group.get(g, []))]
        head.append("End Sub")
    head += ["Sub DropVis(n, z)", "\tSelect Case n"] + [f'\t\tCase "{n}" : V{n}_Set z, 0' for n in drop_pos] + ["\tEnd Select", "End Sub"]
    script_path = out / "Evoland.script.vbs"
    body = (HERE / "script.vbs").read_text().replace("Option Explicit\n", "", 1)
    script_path.write_text("\n".join(head) + "\n" + body)
    nverts = sum(d.get("_verts", 0) for d in prims.values())
    print(f"scene: {len(prims)} primitives, {nverts} vertices, groups {sorted(by_group)}")

    for n in order:
        (pack / "parts" / f"{n}.json").write_text(json.dumps(parts[n], indent=2))

    # ---------------- materials: the template's, plus Evoland colours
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
    for name, col, rough in [("Evo Wall Top", '#1b2f6b', 0.5), ("Evo Wall Side", '#145ea8', 0.4), ("Evo Sling", '#2dd4bf', 0.4),
                             ("Evo Flipper", '#f8fbff', 0.3), ("Evo Rubber", '#ff6b5b', 0.8), ("Evo Mint", '#2dd4bf', 0.35),
                             ("Evo Coral", '#ff6b5b', 0.35), ("Evo Gold", '#fbbf24', 0.3), ("Evo Sky", '#38e8ff', 0.35),
                             ("Evo Pink", '#f472b6', 0.35), ("Evo Tangerine", '#fb923c', 0.35), ("Evo Violet", '#c084fc', 0.35),
                             ("Evo Drop", '#fde047', 0.35)]:
        m = dict(base)
        m["base_color"] = rgb(col)
        m["glossy_color"] = rgb('#606060')
        m["roughness"] = rough
        (pack / "materials" / f"{name}.json").write_text(json.dumps(m, indent=2))
        mats.append(name)

    # ---------------- images
    def add_image(name, src: Path, opaque=True, alpha_test=-1.0):
        from PIL import Image
        dst = pack / "images" / f"{name}{src.suffix.lower()}"
        shutil.copy(src, dst)
        w, h = Image.open(src).size
        (pack / "images" / f"{name}.json").write_text(json.dumps({"$type": "image", "import_path": src.name, "width": w, "height": h,
                                                                   "alpha_test": alpha_test, "opaque": opaque}, indent=2))
    for n in ("abandoned_games_room_02_1k_17p", "abandoned_games_room_02_1k_35p", "Scratches"):
        # template images (EXR environment maps etc.): copied with their own sidecars
        side = blank / "images" / f"{n}.json"
        data = [p for p in (blank / "images").glob(n + ".*") if p.suffix != ".json"][0]
        shutil.copy(data, pack / "images" / data.name)
        shutil.copy(side, pack / "images" / side.name)
    # playfield: the web table's own floors, rendered top-down and unlit, across the whole cabinet and park
    from PIL import Image
    pf = Image.open(capdir / "topdown.png").convert("RGB")
    pf = pf.resize((pf.width // 4 * 4, pf.height // 4 * 4))
    tmp = out / "Playfield Evoland.webp"
    pf.save(tmp, quality=92, method=6)
    add_image("Playfield Evoland", tmp)
    tmp.unlink()
    bg = Image.open(evo / "assets/textures/backglass_art.png").convert("RGB")
    tmp = out / "Backglass Evoland.webp"
    bg.save(tmp, quality=90, method=6)
    add_image("Backglass Evoland", tmp)
    tmp.unlink()

    # ---------------- sounds (Evoland's own, as Opus)
    audio = evo / "assets/audio"
    for f in sorted(audio.iterdir()):
        if f.suffix not in (".wav", ".mp3"):
            continue
        name = f.stem
        dst = pack / "sounds" / f"{name}.opus"
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(f), "-c:a", "libopus", "-b:a", "96k" if name.endswith("theme") or name == "park_ambience" else "64k", str(dst)], check=True)
        backglass = name.startswith("vo_") or name in ("evoland_theme", "park_ambience", "park_joy_laughter", "crowd_cheer", "firework")
        (pack / "sounds" / f"{name}.json").write_text(json.dumps({"$type": "sound", "import_path": f.name, "output_target": "backglass" if backglass else "playfield",
                                                                   "volume_offset": 0, "left_right_offset": 0, "rear_front_offset": 0}, indent=2))

    # ---------------- render probe (playfield reflections)
    shutil.copy(blank / "renderprobes/Playfield Reflections.json", pack / "renderprobes/Playfield Reflections.json")

    # ---------------- table.json from the template, with Evoland's size, art and info
    t = json.loads((blank / "table.json").read_text())
    t.update({
        "name": "Table1", "right": X(TRIGHT), "bottom": Y(TBOTTOM), "image": "Playfield Evoland",
        "backdrop_image_0": "Backglass Evoland", "backdrop_image_1": "", "backdrop_image_2": "",
        "playfield_material": "Playfield", "ball_image": "abandoned_games_room_02_1k_17p", "env_image": "abandoned_games_room_02_1k_35p",
        "ball_image_decal": "Scratches", "image_color_grade": "",
        "materials": mats, "renderprobes": ["Playfield Reflections"], "parts": order, "collections": [],
        "table_name": "Evoland", "author": "Evo (Realitycraft)", "table_version": "0.1",
        "release_date": "", "author_email": "", "web_site": "https://evo.ist",
        "blurb": "A sunlit wide-body theme park pinball: 4 flippers, 18 rides, coasters and multiball.",
        "description": "Visual Pinball X 10.9 port of Evoland, built from the web table's own layout, art and sound.",
        "rules": "Ride all 18 rides to become Grand Park Champion. Light E-V-O to light the lock at the Mirage Funhouse; lock 2 balls for multiball. Coasters score jackpots during multiball. Clear a drop-target bank for a bonus; clear both for an extra ball.",
        "glass_top_height": 300.0, "glass_bottom_height": 120.0,
        "global_emission_scale": 0.85, "env_emission_scale": 3.0, "exposure": 1.25,
        "win_editor_view_offset_x": X(0.0), "win_editor_view_offset_y": Y(0.4),
    })
    # views: centre on the wider table
    for v in ("desktop_view", "cabinet_view", "fullsinglescreen_view"):
        if v in t:
            t[v]["view_y"] = t[v].get("view_y", 0.0)
    t["desktop_view"].update({"mode": 1, "inclination": 55.0, "fov": 50.0, "layback": 0.0, "view_x": 0.0, "view_y": 600.0, "view_z": 2100.0, "scale_x": 1.0, "scale_y": 1.0, "vertical_ofs": 0.0})
    # cabinet (portrait screen): the wide-body table needs less zoom than the 20" template
    t["cabinet_view"].update({"scale_x": 0.97, "scale_y": 0.97, "scale_z": 0.97, "view_y": 300.0})
    (pack / "table.json").write_text(json.dumps(t, indent=2))
    shutil.copy(script_path, pack / "script.vbs")

    manifest = json.loads((blank / "manifest.json").read_text())
    manifest.update({"name": "Evoland", "author": "Evo (Realitycraft)", "version": "0.1", "description": t["description"]})
    (pack / "manifest.json").write_text(json.dumps(manifest, indent=2))

    # zip form (.vpz)
    z = out / "Evoland.vpz"
    if z.exists():
        z.unlink()
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(pack.rglob("*")):
            if f.is_file():
                zf.write(f, f.relative_to(pack).as_posix())
    print(f"parts {len(order)}, materials {len(mats)}, sounds {len(list((pack/'sounds').glob('*.opus')))} -> {z} ({z.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]))
