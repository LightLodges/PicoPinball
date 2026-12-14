"""
Shared helpers for writing Visual Pinball X 10.9 table packs (.vpz): parts in VPX units, materials, images, sounds,
table.json and the zip. Table builders map their own coordinates to VPX units and call these.
"""
import json, math, shutil, subprocess, zipfile
from pathlib import Path


def rgb(c):
    v = int(c.lstrip('#'), 16) if isinstance(c, str) else int(c)
    return ((v >> 16) & 255) | (((v >> 8) & 255) << 8) | ((v & 255) << 16)


class Table:
    def __init__(self):
        self.parts, self.order = {}, []
        self.materials = {}
        self.images = {}     # name -> source path
        self.sounds = []     # (name, path, output_target, bitrate)

    # ---------------------------------------------------------------- generic
    def part(self, name, d):
        assert name not in self.parts, name
        self.parts[name] = d
        self.order.append(name)
        return d

    @staticmethod
    def dp(x, y, slingshot=False, smooth=False, z=0.0):
        return {"center": {"x": round(x, 3), "y": round(y, 3)}, "ui_locked": False, "ui_visible": True, "position_z": round(z, 3),
                "smooth": smooth, "slingshot": slingshot, "auto_texture": True, "texture_coordinate": 0.0}

    @staticmethod
    def signed_area(pts):
        s = 0.0
        for i in range(len(pts)):
            x1, y1 = pts[i]; x2, y2 = pts[(i + 1) % len(pts)]
            s += x1 * y2 - x2 * y1
        return s / 2

    def surface(self, name, pts, top=55.0, sling_idx=None, visible=True, material="Wall Top", side="Wall Side", elasticity=0.45,
                hit=False, sling=False, droppable=False, sling_force=70.0, friction=0.3, image="", side_image=""):
        n = len(pts)
        flags = [False] * n
        if sling_idx is not None:
            flags[sling_idx] = True
        if self.signed_area(pts) > 0:  # VPX wants the template's (negative) winding
            pts = [pts[0]] + pts[1:][::-1]
            if sling_idx is not None:
                old_end = (sling_idx + 1) % n
                flags = [False] * n
                flags[(n - old_end) % n] = True
        return self.part(name, {"$type": "surface", "dragpoints": [self.dp(x, y, slingshot=f) for (x, y), f in zip(pts, flags)],
                                "collidable": True, "droppable": droppable, "elasticity": elasticity, "elasticity_falloff": 0.0,
                                "height_bottom": 0.0, "height_top": top, "hitEvent": hit, "is_bottom_solid": False,
                                "overwrite_physics": True, "friction": friction, "scatter": 0.0, "side_material": side,
                                "top_material": material, "side_visible": visible, "visible": visible, "slingshot_animation": sling,
                                "slingshot_force": sling_force, "slingshot_threshold": 2.0, "threshold": 1.0,
                                "reflection_enabled": True, "image": image, "side_image": side_image})

    def rail(self, name, x1, y1, x2, y2, thick=12.0, extend=4.0, **kw):
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy)
        ux, uy = dx / L, dy / L
        x1, y1, x2, y2 = x1 - ux * extend, y1 - uy * extend, x2 + ux * extend, y2 + uy * extend
        nx, ny = -uy * thick / 2, ux * thick / 2
        return self.surface(name, [(x1 + nx, y1 + ny), (x2 + nx, y2 + ny), (x2 - nx, y2 - ny), (x1 - nx, y1 - ny)], **kw)

    def kicker(self, name, x, y, radius, kind=1, enabled=True, material="Metal"):
        return self.part(name, {"$type": "kicker", "center": {"x": x, "y": y}, "enabled": enabled, "fall_through": False,
                                "hit_accuracy": 0.7, "hit_height": 40.0, "orientation": 0.0, "scatter": 0.0, "legacy_mode": False,
                                "material": material, "radius": radius, "surface": "", "type": kind})

    def trigger(self, name, x, y, radius, shape=0, visible=True, hit_height=50.0, pts=None):
        if pts is None:
            pts = [(x + math.cos(i / 8 * math.tau) * radius, y + math.sin(i / 8 * math.tau) * radius) for i in range(8)]
        return self.part(name, {"$type": "trigger", "center": {"x": x, "y": y}, "dragpoints": [self.dp(a, b) for a, b in pts],
                                "enabled": True, "radius": radius, "shape": shape, "visible": visible, "material": "Metal",
                                "hit_height": hit_height, "rotation": 0.0, "scale_x": 1.0, "scale_y": 1.0, "wire_thickness": 2.0,
                                "anim_speed": 1.0, "surface": ""})

    def light(self, name, x, y, color, radius=30.0, state=0.0, intensity=10.0, visible=True, height=0.0, bulb=False):
        return self.part(name, {"$type": "light", "center": {"x": x, "y": y}, "radius": radius, "color": rgb(color),
                                "color2": rgb('#ffffff'), "state": state, "blink_pattern": "10", "blink_interval": 180,
                                "intensity": intensity, "bulb_light": bulb, "show_bulb_mesh": False, "falloff_power": 2.0, "fader": 1,
                                "fade_speed_up": 0.2, "fade_speed_down": 0.1, "height": height, "image": "", "image_mode": False,
                                "modulate_vs_add": 0.9, "transmission_scale": 0.5, "show_reflection_on_ball": True, "visible": visible,
                                "surface": "", "dragpoints": [self.dp(x + math.cos(i / 16 * math.tau) * radius,
                                                                       y + math.sin(i / 16 * math.tau) * radius) for i in range(16)]})

    def target(self, name, x, y, kind, rot_deg, material, width=32.0, dropped=False, visible=True, image="", z=0.0, height=32.0):
        return self.part(name, {"$type": "hittarget", "position": {"x": x, "y": y, "z": z}, "size": {"x": width, "y": height, "z": height},
                                "rot_z": round(rot_deg, 2), "target_type": kind, "material": material, "visible": visible,
                                "collidable": True, "is_dropped": dropped, "hitEvent": True, "threshold": 2.0, "elasticity": 0.35,
                                "friction": 0.2, "drop_speed": 0.5, "legacy_mode": False, "image": image})

    def flipper(self, name, x, y, length, base_r, end_r, start_deg, end_deg, strength=2600.0, material="Flipper",
                rubber="Rubber", visible=True, image=""):
        return self.part(name, {"$type": "flipper", "center": {"x": x, "y": y}, "start_angle": round(start_deg, 2),
                                "end_angle": round(end_deg, 2), "base_radius": base_r, "end_radius": end_r,
                                "flipper_radius_max": length, "flipper_radius_min": 0.0, "height": 50.0, "elasticity": 0.88,
                                "elasticity_falloff": 0.15, "enabled": True, "mass": 1.0, "friction": 0.6, "return": 0.058,
                                "strength": strength, "torque_damping": 0.75, "torque_damping_angle": 6.0, "material": material,
                                "rubber_material": rubber, "rubber_height": 19.0, "rubber_thickness": 7.0, "rubber_width": 24.0,
                                "visible": visible, "override_physics": 0, "scatter": 0.0, "ramp_up": 0.0, "surface": "", "image": image,
                                "reflection_enabled": True})

    def bumper(self, name, x, y, radius, material, visible=True, force=12.0, height=85.0, ring=True):
        return self.part(name, {"$type": "bumper", "center": {"x": x, "y": y}, "radius": radius, "force": force, "threshold": 1.0,
                                "scatter": 0.0, "height_scale": height, "ring_speed": 0.5, "orientation": 0.0, "material": material,
                                "base_material": material, "skirt_material": material, "ring_material": "Metal",
                                "cap_visible": visible, "base_visible": visible, "ring_visible": ring, "skirt_visible": visible,
                                "hit_event": True, "collidable": True, "surface": "", "reflection_enabled": True})

    def gate(self, name, x, y, length, rotation, two_way=False, visible=True, height=60.0):
        return self.part(name, {"$type": "gate", "center": {"x": x, "y": y}, "length": length, "height": height, "rotation": rotation,
                                "two_way": two_way, "type": 1, "material": "Metal", "show_bracket": False, "visible": visible,
                                "collidable": True, "angle_min": 0.0, "angle_max": 1.5707963, "damping": 0.95, "elasticity": 0.3,
                                "friction": 0.1, "gravity_factor": 2.0, "surface": ""})

    def spinner(self, name, x, y, length, rotation, visible=True, height=60.0, material="Metal"):
        return self.part(name, {"$type": "spinner", "center": {"x": x, "y": y}, "length": length, "height": height,
                                "rotation": rotation, "angle_max": 0.0, "angle_min": 0.0, "damping": 0.9879, "elasticity": 0.3,
                                "material": material, "show_bracket": False, "visible": visible, "image": "", "surface": "",
                                "reflection_enabled": True})

    def plunger(self, name, x, y, visible=True):
        return self.part(name, {"$type": "plunger", "center": {"x": x, "y": y}, "width": 25.0, "height": 20.0, "stroke": 150.0,
                                "speed_pull": 0.5, "speed_fire": 80.0, "mech_strength": 85.0, "mech_plunger": True, "auto_plunger": False,
                                "park_position": 0.1667, "momentum_transfer": 1.0, "scatter_velocity": 0.0, "type": 3,
                                "material": "Metal", "visible": visible, "surface": "", "anim_frames": 1, "reflection_enabled": True})

    def timer(self, name, interval=100, x=40.0, y=40.0):
        return self.part(name, {"$type": "timer", "center": {"x": x, "y": y}, "timer_enabled": True, "timer_interval": interval})

    def textbox(self, name, x1, y1, x2, y2, color, size, text, back='#0b0b12', font="Arial"):
        return self.part(name, {"$type": "textbox", "v1": {"x": x1, "y": y1}, "v2": {"x": x2, "y": y2}, "alignment": 2,
                                "back_color": rgb(back), "font_color": rgb(color), "transparent": True, "dmd": False,
                                "intensity_scale": 1.5, "text": text,
                                "font": {"name": font, "size": size, "weight": 700, "charset": 0, "italic": False, "underline": False,
                                         "strikethrough": False}})

    def ramp_track(self, name, pts, material, width=46.0, kind=2):
        """pts: [(x, y, z)] in VPX units. A visual wire track (not collidable)."""
        return self.part(name, {"$type": "ramp", "dragpoints": [self.dp(x, y, smooth=True, z=z) for x, y, z in pts], "type": kind,
                                "collidable": False, "visible": True, "height_bottom": 0.0, "height_top": 0.0, "width_bottom": width,
                                "width_top": width, "wire_distance_x": 32.0, "wire_distance_y": 62.0, "material": material, "image": "",
                                "hitEvent": False, "alignment": 0, "depth_bias": 0.0, "reflection_enabled": True,
                                "overwrite_physics": True})

    # ---------------------------------------------------------------- materials, images, sounds
    def material(self, name, color, rough=0.5, base=None, glossy='#5a5a5a', metal=False, opacity=None, edge=1.0):
        m = dict(base or {})
        m.update({"base_color": rgb(color), "glossy_color": rgb(glossy), "roughness": rough})
        if metal:
            m["type"] = 1
        if opacity is not None:
            m["is_opacity_active"] = True
            m["opacity"] = opacity
        self.materials[name] = m

    # ---------------------------------------------------------------- writing
    def write(self, out: Path, blank: Path, pack_name: str, table_overrides: dict, script: Path, manifest: dict,
              extra_images=(), sound_files=(), env_images=("abandoned_games_room_02_1k_17p", "abandoned_games_room_02_1k_35p", "Scratches")):
        pack = out / pack_name
        for d in ("parts", "materials", "images", "sounds", "renderprobes", "collections", "meshes"):
            (pack / d).mkdir(parents=True, exist_ok=True)
        for n in self.order:
            d = {k: v for k, v in self.parts[n].items() if not k.startswith("_")}
            (pack / "parts" / f"{n}.json").write_text(json.dumps(d, indent=1))
        mats = []
        tbase = json.loads((blank / "materials" / "Plastic.json").read_text())
        for f in sorted((blank / "materials").glob("*.json")):
            shutil.copy(f, pack / "materials" / f.name)
            mats.append(f.stem)
        for name, m in self.materials.items():
            d = dict(tbase); d.update(m)
            (pack / "materials" / f"{name}.json").write_text(json.dumps(d, indent=2))
            mats.append(name)
        for n in env_images:
            data = [p for p in (blank / "images").glob(n + ".*") if p.suffix != ".json"][0]
            shutil.copy(data, pack / "images" / data.name)
            shutil.copy(blank / "images" / f"{n}.json", pack / "images" / f"{n}.json")
        for name, src in self.images.items():
            src = Path(src)
            from PIL import Image
            im = Image.open(src)
            dst = pack / "images" / f"{name}{src.suffix}"
            shutil.copy(src, dst)
            opaque = im.mode != "RGBA" or im.getchannel("A").getextrema()[0] >= 250
            (pack / "images" / f"{name}.json").write_text(json.dumps({"$type": "image", "import_path": src.name, "width": im.width,
                                                                       "height": im.height, "alpha_test": -1.0 if opaque else 8.0,
                                                                       "opaque": opaque}, indent=2))
        for name, src, target, rate in self.sounds:
            dst = pack / "sounds" / f"{name}.opus"
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(src), "-c:a", "libopus", "-b:a", rate, str(dst)], check=True)
            (pack / "sounds" / f"{name}.json").write_text(json.dumps({"$type": "sound", "import_path": Path(src).name, "output_target": target,
                                                                       "volume_offset": 0, "left_right_offset": 0, "rear_front_offset": 0}, indent=2))
        shutil.copy(blank / "renderprobes/Playfield Reflections.json", pack / "renderprobes/Playfield Reflections.json")
        t = json.loads((blank / "table.json").read_text())
        t.update({"materials": mats, "renderprobes": ["Playfield Reflections"], "parts": self.order, "collections": [],
                  "image_color_grade": "", "ball_image": "abandoned_games_room_02_1k_17p", "env_image": "abandoned_games_room_02_1k_35p",
                  "ball_image_decal": "Scratches"})
        for k, v in table_overrides.items():
            if isinstance(v, dict) and isinstance(t.get(k), dict):
                t[k].update(v)
            else:
                t[k] = v
        (pack / "table.json").write_text(json.dumps(t, indent=2))
        shutil.copy(script, pack / "script.vbs")
        man = json.loads((blank / "manifest.json").read_text())
        man.update(manifest)
        (pack / "manifest.json").write_text(json.dumps(man, indent=2))
        z = out / f"{pack_name}.vpz"
        if z.exists():
            z.unlink()
        with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
            for f in sorted(pack.rglob("*")):
                if f.is_file():
                    zf.write(f, f.relative_to(pack).as_posix())
        return pack, z
