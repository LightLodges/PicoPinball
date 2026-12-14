#!/usr/bin/env python3
"""
Builds PRISMATIC as a Visual Pinball X 10.9 table pack (.vpz).

- Physics come from PRISMATIC's own src/physics.ts (web units: 540 x 900 px, ball radius 12 px). VPX's standard ball
  (radius 25 VPU) matches the web ball, so 1 px = 25/12 VPU.
- The look comes from the Pillowfort table itself: tools/vpx/capture_scene.mjs records the live three.js scene and
  tools/vpx/scene2vpx.py turns it into primitives: the cabinet, rails, ramps, bumpers, the crystal guardian, the vault
  and grotto, portals, the Lorentz flux trap, the topper, the backbox and the room are the web table's own models.
- Evo's art: the 8 artworks drive the playfield, the backglass, the art blades and the panoramic backdrop exactly as
  on the web (cover crop on the playfield, mirrored tiles on the blades). Each of the 6 style filters is baked from the
  web's own CSS filter definition, so every artwork exists in every style. The script swaps them by mode and remix.
- The web HUD becomes LED glyph panels: the backbox screens, the playfield centre label and two cabinet LED walls.

Usage: python3 build_vpz.py <capture dir> <capture2 dir> <vpx blank pack dir> <out dir>
  capture dir:  node tools/vpx/capture_scene.mjs prismatic <dir> --state "window.game.setGameMode('vault_heist')" --name vault_heist ...
                (one state per mode: vault_heist crystal_cavern neon_overdrive cyber_grid prismatic_source)
  capture2 dir: node tools/vpx/capture_scene.mjs prismatic <dir2> --state "window.game.startNewGame(1)" --name closed
                --state "window.game.openCreatureMouth()" --name open --topdown -5.46,-9.06,5.46,9.06,0.09,100
"""
import json, math, re, shutil, sys, tempfile, wave
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
sys.path.insert(0, str(REPO / "tools" / "vpx"))
from vpxparts import Table  # noqa: E402
from scene2vpx import Capture, SceneToVPX, mesh_matrices, write_glb  # noqa: E402

S = 25.0 / 12.0               # VPU per web px
ARCH_FRICTION = 0.9
U = 0.02                      # three.js units per web px (renderer3d.ts)
ASSETS = REPO / "public/tables/prismatic/assets"
SRC = REPO / "tables-src/prismatic/src"
ARTS = ["prism_portal", "spectrum_sphere", "summit_spectrum", "prism_citadel", "twilight_bay", "chromatic_pulse",
        "horizon_vision", "nebula_vortex"]
STYLES = ["original", "prism_chrome", "neon_visor", "cyber_holo", "solar_synth", "ultraviolet"]
MODES = ["prism_rush", "vault_heist", "crystal_cavern", "neon_overdrive", "cyber_grid", "prismatic_source"]


def X(px): return round(px * S, 3)
def Y(py): return round(py * S, 3)


def to_vpx(P):
    P = np.asarray(P, dtype=np.float64)
    return np.c_[(P[:, 0] / U + 270) * S, (P[:, 2] / U + 450) * S, P[:, 1] / U * S]


def bbox_px(m):
    """bounding box of a captured mesh in web px: (x, height, y)"""
    if not m.get("position"):
        return None
    P = np.array(m["position"]).reshape(-1, 3)
    Ms = mesh_matrices(m)
    if not Ms:
        return None
    Q = np.vstack([(np.c_[P, np.ones(len(P))] @ M.T)[:, :3] for M in Ms[:80]]) / U + [270, 0, 450]
    return Q.min(0), Q.max(0)


# ---------------------------------------------------------------- CSS filters (the web's style definitions)
def css_matrix(fn, a):
    I = np.eye(3)
    if fn == "saturate":
        s = a
        return np.array([[0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
                         [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
                         [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s]])
    if fn == "hue-rotate":
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        return np.array([[0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928],
                         [0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283],
                         [0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072]])
    if fn == "sepia":
        k = 1 - a
        return np.array([[0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k],
                         [0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k],
                         [0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k]])
    return I


def style_filters():
    """{style id: [(fn, amount)]} read from src/config.ts"""
    txt = (SRC / "config.ts").read_text()
    out = {}
    for sid in STYLES:
        m = re.search(r"id:\s*'" + sid + r"'[\s\S]*?cssFilter:\s*'([^']*)'", txt)
        f = []
        for fn, val, unit in re.findall(r"([a-z-]+)\(([-\d.]+)(deg)?\)", m.group(1) if m else ""):
            f.append((fn, float(val)))
        out[sid] = f
    return out


def apply_css(img, filters):
    a = np.asarray(img.convert("RGB")).astype(np.float32) / 255.0
    for fn, v in filters:
        if fn == "contrast":
            a = (a - 0.5) * v + 0.5
        elif fn == "brightness":
            a = a * v
        else:
            a = a @ css_matrix(fn, v).T
        a = np.clip(a, 0, 1)
    return Image.fromarray((a * 255 + 0.5).astype(np.uint8), "RGB")


def m4(w, h):
    return max(4, int(w) // 4 * 4), max(4, int(h) // 4 * 4)


def bake_art(img_dir: Path):
    """every artwork in every style: playfield (cover crop to the board), raw (backglass, backdrop), blade (mirrored tiles)"""
    filters = style_filters()
    names = {}
    board = 540 / 900
    wall_aspect = 18.0 / (1.65 - 0.18)
    for ai, aid in enumerate(ARTS):
        src = Image.open(ASSETS / f"art/evo_{aid}.jpg").convert("RGB")
        w, h = src.size
        asp = w / h
        # playfield: cover crop, centred (renderer3d.ts registerArtTexture)
        if asp > board:
            cw = h * board
            pf = src.crop((int((w - cw) / 2), 0, int((w + cw) / 2), h))
        else:
            ch = w / board
            pf = src.crop((0, int((h - ch) / 2), w, int((h + ch) / 2)))
        ph = min(pf.height, 900)
        pf = pf.resize(m4(ph * board, ph), Image.LANCZOS)          # the source's own resolution, no upscaling
        k = min(960 / w, 540 / h)
        raw = src.resize(m4(w * k, h * k), Image.LANCZOS)
        # blades: mirrored repeat, tilesX across, the middle repY of the picture
        tiles = 6 if asp < 1.25 else 4
        rep_y = min(1.0, asp / (wall_aspect / tiles))
        band = src.crop((0, int(h * (1 - rep_y) / 2), w, int(h * (1 + rep_y) / 2)))
        tw = 1024 // tiles
        tile = band.resize((tw, 96), Image.LANCZOS)
        blade = Image.new("RGB", (tw * tiles, 96))
        for t in range(tiles):
            blade.paste(tile if t % 2 == 0 else tile.transpose(Image.FLIP_LEFT_RIGHT), (t * tw, 0))
        blade = blade.resize(m4(blade.width, 96))
        for si, sid in enumerate(STYLES):
            for kind, im, q in (("PF", pf, 86), ("Raw", raw, 84), ("Blade", blade, 80)):
                name = f"Art{kind}_{ai}_{si}"
                out = apply_css(im, filters[sid]) if filters[sid] else im
                p = img_dir / f"{name}.webp"
                out.save(p, quality=q, method=4)
                names[name] = p
    return names


# ---------------------------------------------------------------- LED glyphs
GLYPHS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:/%!+-'#?()<>=*^@|&"
SPECIAL = {"*": "◆", "^": "▲", "@": "✖", "|": "█", "&": "★"}   # prism, cursor, glitch, block, star
LED_COLORS = {"c": (0, 229, 255), "y": (255, 212, 0), "m": (255, 46, 147), "g": (57, 255, 20), "w": (236, 244, 255),
              "v": (168, 85, 247)}


def bake_glyphs(img_dir: Path):
    names = {}
    fpath = ASSETS / "fonts/ChakraPetch-Bold.ttf"
    sym = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    W, H = 40, 60
    for ck, col in LED_COLORS.items():
        for ch in GLYPHS:
            big = Image.new("RGB", (W * 4, H * 4), (4, 6, 14))
            d = ImageDraw.Draw(big)
            # LED dot grid behind the character
            for yy in range(0, H * 4, 12):
                for xx in range(0, W * 4, 12):
                    d.ellipse((xx + 3, yy + 3, xx + 8, yy + 8), fill=(16, 20, 34))
            txt = SPECIAL.get(ch, ch)
            if ch != " ":
                font = ImageFont.truetype(sym if ch in SPECIAL else str(fpath), 150 if ch in SPECIAL else 190)
                layer = Image.new("L", big.size, 0)
                ImageDraw.Draw(layer).text((W * 2, H * 2 + 6), txt, font=font, fill=255, anchor="mm")
                glow = layer.filter(ImageFilter.GaussianBlur(14))
                base = np.asarray(big).astype(np.float32)
                g = np.asarray(glow).astype(np.float32)[..., None] / 255.0
                l = np.asarray(layer).astype(np.float32)[..., None] / 255.0
                c = np.array(col, dtype=np.float32)
                base = base * (1 - g * 0.55) + c * g * 0.55
                base = base * (1 - l) + (c * 0.55 + 255 * 0.45) * l
                big = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
            im = big.resize((W, H), Image.LANCZOS)
            name = f"G{ck}_{ord(ch)}"
            p = img_dir / f"{name}.webp"
            im.save(p, quality=90, method=4)
            names[name] = p
    return names


# ---------------------------------------------------------------- sounds: the web table synthesizes its effects too
def synth_sounds(snd_dir: Path):
    sr = 44100
    out = {}

    def save(name, y):
        y = np.clip(y / max(1e-6, np.abs(y).max()) * 0.85, -1, 1)
        p = snd_dir / f"{name}.wav"
        with wave.open(str(p), "w") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
            w.writeframes((y * 32767).astype(np.int16).tobytes())
        out[name] = p

    def t(d): return np.arange(int(sr * d)) / sr

    def env(n, a=0.004, d=0.2):
        x = np.arange(n) / sr
        return np.minimum(1, x / a) * np.exp(-x / d)
    rng = np.random.default_rng(7)
    x = t(0.12); save("sfx_flipper_up", (rng.normal(0, 1, len(x)) * env(len(x), 0.001, 0.02) + np.sin(2 * np.pi * 95 * x) * env(len(x), 0.002, 0.05)))
    x = t(0.1); save("sfx_flipper_down", rng.normal(0, 1, len(x)) * env(len(x), 0.001, 0.015) * 0.6)
    x = t(0.35); save("sfx_bumper", (np.sin(2 * np.pi * (520 + 300 * np.exp(-x * 30)) * x) + 0.5 * np.sin(2 * np.pi * 1310 * x)) * env(len(x), 0.002, 0.09))
    x = t(0.22); save("sfx_sling", (rng.normal(0, 1, len(x)) * 0.5 + np.sin(2 * np.pi * 180 * x)) * env(len(x), 0.001, 0.04))
    x = t(0.6)
    chime = sum(np.sin(2 * np.pi * f * x) * a for f, a in ((1318.5, 1), (1975.5, 0.6), (2637, 0.35), (3951, 0.2)))
    save("sfx_chime", chime * env(len(x), 0.002, 0.18))
    x = t(0.9); save("sfx_ramp", np.sin(2 * np.pi * (300 + 900 * x) * x) * env(len(x), 0.05, 0.5) + 0.3 * np.sin(2 * np.pi * (600 + 1800 * x) * x) * env(len(x), 0.05, 0.4))
    x = t(0.05); save("sfx_spinner", np.sin(2 * np.pi * 2400 * x) * env(len(x), 0.001, 0.01))
    x = t(0.25); save("sfx_target", (np.sin(2 * np.pi * 880 * x) + np.sin(2 * np.pi * 1760 * x) * 0.4) * env(len(x), 0.001, 0.06))
    x = t(0.3); save("sfx_drop", (rng.normal(0, 1, len(x)) * 0.4 + np.sin(2 * np.pi * 140 * x)) * env(len(x), 0.001, 0.08))
    x = t(0.5); save("sfx_plunger", (rng.normal(0, 1, len(x)) * env(len(x), 0.001, 0.03) + np.sin(2 * np.pi * (200 - 120 * x) * x) * env(len(x), 0.005, 0.15)))
    x = t(1.1); save("sfx_drain", np.sin(2 * np.pi * (440 - 300 * x) * x) * env(len(x), 0.01, 0.6))
    x = t(1.0); save("sfx_portal", np.sin(2 * np.pi * (200 + 1400 * x * x) * x) * env(len(x), 0.05, 0.6) * (0.6 + 0.4 * np.sin(2 * np.pi * 18 * x)))
    x = t(0.8); save("sfx_magnet", np.sin(2 * np.pi * 110 * x) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * x)) * env(len(x), 0.02, 0.5))
    x = t(0.7); save("sfx_jackpot", sum(np.sin(2 * np.pi * f * x) for f in (523.25, 659.25, 783.99, 1046.5)) * env(len(x), 0.005, 0.35))
    x = t(0.18); save("sfx_lane", np.sin(2 * np.pi * 1567.98 * x) * env(len(x), 0.002, 0.05))
    x = t(0.4); save("sfx_kickout", (rng.normal(0, 1, len(x)) * 0.3 + np.sin(2 * np.pi * 90 * x)) * env(len(x), 0.001, 0.07))
    return out


# ---------------------------------------------------------------- the classifier
FLIP_KEYS = {"Group/Mesh#109": "FlipL", "Group/Mesh#110": "FlipL", "Group/Mesh#111": "FlipL",
             "Group/Mesh#112": "FlipR", "Group/Mesh#113": "FlipR", "Group/Mesh#114": "FlipR"}
SKIP_KEYS = {"Mesh#1", "Mesh#86", "Mesh#87", "Group/Mesh#21", "Group/Mesh#22", "Group/Mesh#39", "Group/Mesh#115",
             "Mesh#230", "Group/Mesh#32"}
DROPS = [(35 + 2.5 * i, 396 + 38 * i) for i in range(5)]
STEEL = [(465 - 2.5 * i, 396 + 38 * i) for i in range(5)]
POPS = [(118, 566), (382, 566), (176, 622), (324, 622)]
POSTS = {"PostL": (38, 722), "PostR": (463, 722)}
VAULT, GROTTO = (136, 472), (364, 472)
CREATURE = (246, 268)
JAW_BOX = (210, 282, 280, 335)


def is_jaw(m, bb):
    if not m["path"].startswith("Group/Group/Mesh") or bb is None:
        return False
    c = (bb[0] + bb[1]) / 2
    return JAW_BOX[0] < c[0] < JAW_BOX[1] and JAW_BOX[2] < c[2] < JAW_BOX[3] and bb[1][1] < 70


def classify_base(m, cap):
    key, path = m["key"], m["path"]
    if key in SKIP_KEYS:
        return None
    if path.startswith("world:"):
        if key == "world:Mesh#1":
            return "Sky"                # the panoramic backdrop showing the playfield artwork
        return "World"
    if key in FLIP_KEYS:
        return FLIP_KEYS[key]
    if key == "Mesh#2":
        return "Overlay"                # the playfield's light overlay (inserts, labels, mode diamonds)
    if key == "Mesh#113":
        return "Backglass"
    if key in ("Mesh#121", "Mesh#122", "Mesh#123"):
        return "EvoBox" + str(int(key[5:]) - 121)
    k = int(key.split("#")[1]) if key.startswith("Mesh#") else -1
    if 397 <= k <= 409 or k >= 410:       # ball shadow, trail and effect particles
        return None
    bb = bbox_px(m)
    if bb is None:
        return "Deco"
    mn, mx = bb
    c = (mn + mx) / 2
    if is_jaw(m, bb):
        return None                      # the jaw comes from the open and closed captures
    nv = len(m["position"]) // 3
    # BALLS drop target blades
    for i, (x, y) in enumerate(DROPS):
        if path == "Mesh" and nv == 24 and abs(c[0] - x) < 6 and abs(c[2] - y) < 8 and mx[1] > 20:
            return f"V{i}"
    # pop-up targets: body, cap and flash ring (the base stays)
    if path.startswith("Group/Group/Mesh"):
        for i, (x, y) in enumerate(POPS):
            if abs(c[0] - x) < 8 and abs(c[2] - y) < 8 and mx[1] > 15:
                return f"Pop{i}"
    # side lane save posts
    for g, (x, y) in POSTS.items():
        if path == "Group/Mesh" and abs(c[0] - x) < 6 and abs(c[2] - y) < 6 and mx[1] > 12:
            return g
    # trap door lids (hinged at the far edge)
    if abs(c[0] - VAULT[0]) < 22 and abs(c[2] - VAULT[1]) < 22 and 1.5 < mn[1] and mx[1] < 11 and path in ("Group/Mesh", "Group/Group/Mesh"):
        return "VaultLid"
    if abs(c[0] - GROTTO[0]) < 22 and abs(c[2] - GROTTO[1]) < 22 and 1.5 < mn[1] and mx[1] < 9 and path == "Group/Mesh":
        return "GrottoLid"
    # spinner blades
    if key == "Mesh#267":
        return "SpinL"
    if key == "Mesh#271":
        return "SpinR"
    # spinning parts: the guardian's crystal crown, the portal cores, the flux trap
    if path.startswith("Group/Group/Mesh") and abs(c[0] - CREATURE[0]) < 70 and abs(c[2] - 262) < 60 and mn[1] > 90:
        return "Crown"
    if key == "Group/Mesh#80":
        return "Crown"
    if key == "Mesh#323":
        return "PortA"
    if key == "Mesh#326":
        return "PortO"
    if key in ("Group/Mesh#106", "Group/Mesh#107", "Group/Mesh#108"):
        return "Flux"
    return "Deco"


def build(capdir: Path, capdir2: Path, blank: Path, out: Path):
    tmp = Path(tempfile.mkdtemp(prefix="prismatic-"))
    base = Capture(capdir, "base")
    modes = [base] + [Capture(capdir, m) for m in MODES[1:]]
    closed = Capture(capdir2, "closed")
    S_PIV = {
        "FlipL": [X(146), Y(792), 0.0], "FlipR": [X(354), Y(792), 0.0],
        "PostL": [X(38), Y(722), 0.0], "PostR": [X(463), Y(722), 0.0],
        "VaultLid": [X(VAULT[0]), Y(VAULT[1] - 20), 3 * S], "GrottoLid": [X(GROTTO[0]), Y(GROTTO[1] - 20), 3 * S],
        "SpinL": [X(92), Y(345), 24 * S], "SpinR": [X(416), Y(342), 24 * S],
        "PortA": [X(112), Y(190), 0.0], "PortO": [X(392), Y(358), 0.0], "Flux": [X(392), Y(188), 0.0],
        "Crown": [X(246), Y(262.5), 0.0],
    }
    for i, (x, y) in enumerate(DROPS):
        S_PIV[f"V{i}"] = [X(x), Y(y), 0.0]
    for i, (x, y) in enumerate(POPS):
        S_PIV[f"Pop{i}"] = [X(x), Y(y), 0.0]
    conv = SceneToVPX(to_vpx, classify_base, pivots=S_PIV, simplify={"World": 0.5})
    conv.add_capture(base)
    # the guardian's jaw: open (lying flat as a crystal tongue ramp) from the attract capture, closed from a new game
    conv.classify = lambda m, c: "JawO" if is_jaw(m, bbox_px(m)) else None
    conv.add_capture(base)
    conv.classify = lambda m, c: "JawC" if is_jaw(m, bbox_px(m)) else None
    conv.add_capture(closed)
    # the crown spins around its own centre
    crown = [b for k, b in conv.buckets.items() if k[0] == "Crown"]
    if crown:
        P = np.vstack([np.vstack(b.P) for b in crown])
        conv.pivots["Crown"] = [float(P[:, 0].mean()), float(P[:, 1].mean()), 0.0]
    for g in ("PortA", "PortO", "Flux"):
        bs = [b for k, b in conv.buckets.items() if k[0] == g]
        if bs:
            P = np.vstack([np.vstack(b.P) for b in bs])
            conv.pivots[g] = [float(P[:, 0].mean()), float(P[:, 1].mean()), 0.0]

    # images that the script swaps: the overlay per mode and the E-V-O backbox boxes lit / unlit
    swap = {}

    def key_image(cap, key):
        for m in cap.meshes:
            if m["key"] == key:
                mat = m["materials"][0]
                from scene2vpx import hex_rgb
                return conv.texture_image(cap, mat["map"], hex_rgb(mat["color"]), mat["opacity"])
        return None
    swap["Overlay"] = [key_image(c, "Mesh#2") for c in modes]
    for i in range(3):
        swap[f"EvoBox{i}"] = [key_image(closed, f"Mesh#{121 + i}"), key_image(base, f"Mesh#{121 + i}")]

    pack = out / "PRISMATIC"
    if pack.exists():
        shutil.rmtree(pack)
    pack.mkdir(parents=True)
    prims, used = conv.emit(pack)
    T = Table()
    for name, ims in swap.items():
        for im in ims:
            if im and im not in used:
                p = tmp / f"{im}.webp"
                img = conv.images[im]
                opaque = not (img.mode == "RGBA" and img.getchannel("A").getextrema()[0] < 250)
                (img.convert("RGB") if opaque else img).save(p, quality=88, method=4)
                T.images[im] = p
    for name, p in bake_art(tmp).items():
        T.images[name] = p
    for name, p in bake_glyphs(tmp).items():
        T.images[name] = p

    # ---------------------------------------------------------------- custom quads: the art surfaces and LED cells
    def quad_part(name, corners, image, material="Web Decor Glow", visible=True, both=True, uv=None, static=True, depth_bias=0.0, normal=None):
        P = np.array(corners, dtype=np.float64)
        n = np.cross(P[1] - P[0], P[2] - P[0]); n /= np.linalg.norm(n)
        if normal is not None and np.dot(n, normal) < 0:
            n = -n
        uv = np.array(uv if uv is not None else [[0, 0], [1, 0], [1, 1], [0, 1]], dtype=np.float64)
        tri = np.array([[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]]) if both else np.array([[0, 1, 2], [0, 2, 3]])
        (pack / "meshes" / f"{name}.glb").write_bytes(write_glb(P, np.repeat(n[None], 4, 0), uv, tri))
        prims[name] = {"$type": "primitive", "add_blend": False, "collidable": False, "color": 16777215, "disable_lighting_below": 1.0,
                       "disable_lighting_top": 1.0 if "Glow" in material else 0.0, "display_texture": False, "draw_textures_inside": True,
                       "backfaces_enabled": both, "alpha": 100.0, "hitEvent": False, "image": image, "toy": True, "lightmap": "",
                       "mesh_file": "", "physics_material": "", "material": material, "normal_map": "", "object_space_normal_map": False,
                       "overwrite_physics": True, "depth_bias": depth_bias, "reflection_enabled": False, "reflection_probe": "",
                       "refraction_probe": "", "static_rendering": static, "visible": visible, "use_mesh": True, "use_depth_mask": True,
                       "position": {"x": 0.0, "y": 0.0, "z": 0.0, "w": 0.0}, "size": {"x": 1.0, "y": 1.0, "z": 1.0, "w": 0.0},
                       "prim_rot1_x": 0.0, "prim_rot1_y": 0.0, "prim_rot1_z": 0.0, "prim_trans_x": 0.0, "prim_trans_y": 0.0,
                       "prim_trans_z": 0.0, "prim_rot2_x": 0.0, "prim_rot2_y": 0.0, "prim_rot2_z": 0.0, "sides": 4, "elasticity": 0.3,
                       "friction": 0.0, "scatter": 0.0, "threshold": 2.0, "mesh": f"meshes/{name}.glb", "_group": name, "_verts": 4}

    def V(x, h, y):   # web px (x, height, y) -> VPX
        return (X(x), Y(y), h * S)
    # playfield art: the whole board, v = 1 at the far end (image top)
    quad_part("PFArt", [V(0, 1.0, 900), V(0, 1.0, 0), V(540, 1.0, 0), V(540, 1.0, 900)], "ArtPF_1_0", material="PF Art",
              both=True, static=False, depth_bias=0.0, uv=[[0, 0], [0, 1], [1, 1], [1, 0]], normal=(0, 0, 1))
    # art blades on the inner cabinet walls (web: x = 1 and 539, 0..74 px high)
    quad_part("BladeL", [V(1.5, 0, 0), V(1.5, 0, 900), V(1.5, 74, 900), V(1.5, 74, 0)], "ArtBlade_1_0", static=False, normal=(1, 0, 0))
    quad_part("BladeR", [V(538.5, 0, 900), V(538.5, 0, 0), V(538.5, 74, 0), V(538.5, 74, 900)], "ArtBlade_1_0", static=False, normal=(-1, 0, 0))

    # LED panels: (name, origin, right vector, up vector [px], cols, rows, cell w, cell h, gap)
    led_panels = []

    def led_panel(pname, origin, right, up, cols, rows, cw, chh, gap=2.0, both=False):
        o = np.array(origin, dtype=np.float64); r = np.array(right, dtype=np.float64); u = np.array(up, dtype=np.float64)
        r /= np.linalg.norm(r); u /= np.linalg.norm(u)
        cells = []
        for row in range(rows):
            for col in range(cols):
                p0 = o + r * (col * (cw + gap)) - u * ((row + 1) * (chh + gap))
                cs = [p0, p0 + r * cw, p0 + r * cw + u * chh, p0 + u * chh]
                name = f"{pname}{row}_{col:02d}"
                quad_part(name, [V(c[0], c[1], c[2]) for c in cs], "Gw_32", static=False, both=True)
                cells.append(name)
        led_panels.append((pname, cols, rows, cells))
    # backbox screens (web: the BALL and LOCKS screens, 166 x 52 px at z = -24)
    led_panel("LB", (4, 133, -23.4), (1, 0, 0), (0, 1, 0), 10, 2, 15.0, 23.0, 1.6)
    led_panel("LK", (372, 133, -23.4), (1, 0, 0), (0, 1, 0), 10, 2, 15.0, 23.0, 1.6)
    # playfield centre label (web: '1X' / mode name, 88 x 54 px at the playfield centre)
    led_panel("LC", (209, 7.6, 515), (1, 0, 0), (0, 0, -1), 6, 2, 12.6, 21.0, 1.5)
    # cabinet LED walls, angled toward the player
    for pname, cx, ang in (("LL", -330, 32), ("LR", 870, -32)):
        a = math.radians(ang)
        right = (math.cos(a), 0, math.sin(a))
        cols, rows, cw, chh, gap = 12, 8, 30.0, 42.0, 3.0
        wdt = cols * (cw + gap)
        origin = (cx - right[0] * wdt / 2, 30 + rows * (chh + gap), 260 - right[2] * wdt / 2)
        led_panel(pname, origin, right, (0, 1, 0), cols, rows, cw, chh, gap, both=False)

    # the ramp balls: a chrome ball that rides each wrap-around ramp
    def sphere(name, r):
        n1, n2 = 10, 16
        P, N, UVs = [], [], []
        for i in range(n1 + 1):
            th = math.pi * i / n1
            for j in range(n2 + 1):
                ph = 2 * math.pi * j / n2
                d = np.array([math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)])
                P.append(d * r); N.append(d); UVs.append([j / n2, 1 - i / n1])
        tri = []
        for i in range(n1):
            for j in range(n2):
                a, b = i * (n2 + 1) + j, (i + 1) * (n2 + 1) + j
                tri += [[a, b, a + 1], [a + 1, b, b + 1]]
        (pack / "meshes" / f"{name}.glb").write_bytes(write_glb(np.array(P), np.array(N), np.array(UVs), np.array(tri)))
        prims[name] = dict(prims["PFArt"], image="", material="Ramp Ball", mesh=f"meshes/{name}.glb", visible=False,
                           disable_lighting_below=1.0, disable_lighting_top=0.0, backfaces_enabled=False, _group=name, _verts=len(P),
                           reflection_enabled=True, depth_bias=0.0)
    for i in range(3):
        sphere(f"RampBall{i}", 25.0)

    # a new table starts with the jaw closed; the backdrop keeps the web's tint on whichever artwork it shows
    for name, p in prims.items():
        if p.get("_group") == "JawO":
            p["visible"] = False
        if p.get("_group") == "Sky":
            p["material"] = "Sky Tint"
            p["image"] = "ArtRaw_1_0"
        if p.get("_group") == "Backglass":
            p["image"] = "ArtRaw_0_0"
        if p.get("_group") == "Overlay":
            p["position"] = dict(p["position"], z=p["position"]["z"] + 1.25)   # just above the playfield art (1 px)
            p["static_rendering"] = False          # drawn after the (dynamic) playfield art, so it blends over it
            p["use_depth_mask"] = False

    # ---------------------------------------------------------------- physics (src/physics.ts buildTableGeometry)
    def rail(n, x1, y1, x2, y2, e=0.5, thick=10, top=70, friction=0.3):
        T.rail(n, X(x1), Y(y1), X(x2), Y(y2), thick=thick, extend=3, visible=False, elasticity=e, top=top, friction=friction)
    cx, cy, rx, ry = 274, 165, 256, 148
    px, py = cx - rx, cy
    for i in range(1, 45):
        a = math.pi + i / 44 * math.pi
        nx, ny = cx + math.cos(a) * rx, cy + math.sin(a) * ry
        # the web arch (restitution 0.28) bleeds speed, so a plunged ball drops into the E-V-O lanes
        rail(f"Arch{i:02d}", px, py, nx, ny, 0.28, thick=12, friction=ARCH_FRICTION)
        px, py = nx, ny
    # the plunger lane runs below the web's floor (y 865) so the VPX plunger has room for its full stroke
    walls = [("LeftRail", 18, 165, 18, 755, 0.74), ("RightRail", 530, 165, 530, 915, 0.65), ("PlungerFloor", 484, 918, 530, 918, 0.4),
             ("LaneWall", 484, 195, 484, 915, 0.6),
             ("LeftOutlane", 18, 755, 142, 855, 0.48), ("LeftInlane", 58, 625, 58, 732, 0.7), ("LeftInlane2", 58, 732, 146, 781, 0.58),
             ("RightOutlane", 484, 755, 358, 855, 0.48), ("RightInlane", 442, 625, 442, 732, 0.7), ("RightInlane2", 442, 732, 354, 781, 0.58),
             ("LeftSlingBack", 98, 636, 98, 712, 0.74), ("LeftSlingBottom", 98, 712, 150, 734, 0.74),
             ("RightSlingBack", 402, 636, 402, 712, 0.74), ("RightSlingBottom", 402, 712, 350, 734, 0.74)]
    for i, lx in enumerate((150, 212, 274, 336)):
        walls.append((f"LaneDiv{i}", lx, 92, lx, 156, 0.74))
    for n, x1, y1, x2, y2, e in walls:
        rail(n, x1, y1, x2, y2, e)
    # flared ramp mouth walls
    ramps = [("RampL", [(102, 274), (58, 175), (84, 84), (248, 62), (418, 92), (448, 255), (440, 520), (422, 695)], 14.5, (-28, 285), 1.55),
             ("RampC", [(326, 386), (352, 248), (386, 132), (306, 92), (176, 100), (102, 168), (78, 440), (78, 695)], 15.0, (28, 285), 2.05),
             ("RampR", [(404, 262), (446, 152), (404, 74), (252, 50), (90, 76), (56, 215), (64, 520), (78, 695)], 14.5, (32, 275), 2.45)]
    for rn, pts, er, ev, peak in ramps:
        (x0, y0), (x1, y1) = pts[0], pts[1]
        L = math.hypot(x1 - x0, y1 - y0); dx, dy = (x1 - x0) / L, (y1 - y0) / L
        qx, qy = -dy, dx
        for sgn, side in ((-1, "A"), (1, "B")):
            rail(f"{rn}Mouth{side}", x0 + qx * 21.5 * sgn, y0 + qy * 21.5 * sgn, x0 + dx * 26 + qx * 18.5 * sgn, y0 + dy * 26 + qy * 18.5 * sgn, 0.84, thick=6)
    # rubber caps on the lane dividers, inlanes, sling tips and target-bank guards
    for n, x, y, r, f in (("PostE0", 150, 90, 6.5, 0), ("PostE1", 212, 90, 6.5, 0), ("PostE2", 274, 90, 6.5, 0), ("PostE3", 336, 90, 6.5, 0),
                          ("CapL", 58, 623, 7.0, 0), ("CapR", 442, 623, 7.0, 0), ("TipL", 98, 634, 7.5, 4.0), ("TipR", 402, 634, 7.5, 4.0),
                          ("GuardL", 28, 372, 7.5, 5.0), ("GuardR", 472, 372, 7.5, 5.0)):
        if f:
            T.bumper(n, X(x), Y(y), round(r * S, 1), "Web Decor", visible=False, ring=False, force=f)
        else:
            T.surface(n, [(X(x + math.cos(k / 10 * math.tau) * r), Y(y + math.sin(k / 10 * math.tau) * r)) for k in range(10)],
                      visible=False, elasticity=0.75, top=60)
    # slingshots
    T.surface("LeftSling", [(X(98), Y(636)), (X(150), Y(734)), (X(98), Y(712))], sling_idx=0, hit=True, sling=True, visible=False, elasticity=0.7, top=50)
    T.surface("RightSling", [(X(402), Y(636)), (X(402), Y(712)), (X(350), Y(734))], sling_idx=2, hit=True, sling=True, visible=False, elasticity=0.7, top=50)
    # one-way gate at the top of the plunger lane (x = 484, y 120..195)
    T.gate("LaneGate", X(484), Y(157.5), round(75 * S, 1), -90.0, visible=False)
    T.trigger("LaneExit", X(430), Y(120), 40, visible=False)
    # flippers (invisible: the web flippers follow them)
    T.flipper("LeftFlipper", X(146), Y(792), round(76 * S, 2), round(11 * S, 2), round(6.5 * S, 2), math.degrees(0.44) + 90, math.degrees(-0.52) + 90, visible=False)
    T.flipper("RightFlipper", X(354), Y(792), round(76 * S, 2), round(11 * S, 2), round(6.5 * S, 2), math.degrees(math.pi - 0.44) + 90 - 360,
              math.degrees(math.pi + 0.52) + 90 - 360, visible=False)
    # plunger lane, drain
    # VPX plunger: y is the fully pulled-back tip, the stroke (150 VPU = 72 px) runs forward from it and the tip rests at
    # 1/6 of the stroke: so the tip rests at y 838 and the ball waits at y 826, as on the web
    pl = T.plunger("Plunger", X(508), Y(898))
    pl["width"] = 46.0          # fills the lane, so a ball never perches on its edge
    pl["speed_fire"] = 6.0      # the script launches the ball (web launch speeds); the tip only returns, slower than the ball
    T.kicker("BallRelease", X(508), Y(826), 25.0, kind=0, enabled=False)
    T.trigger("Drain", X(250), Y(895), 30.0, visible=False, pts=[(X(110), Y(884)), (X(390), Y(884)), (X(390), Y(902)), (X(110), Y(902))])
    T.rail("BottomWall", X(100), Y(912), X(400), Y(912), thick=20, visible=False, top=40)
    T.trigger("MagnetZone", X(250), Y(854), 30.0, visible=False, pts=[(X(195), Y(830)), (X(305), Y(830)), (X(305), Y(878)), (X(195), Y(878))])
    # bumpers PRISM, PULSE, VOLT and the crystal guardian
    for n, x, y in (("BumperPrism", 246, 184), ("BumperPulse", 160, 292), ("BumperVolt", 332, 292)):
        T.bumper(n, X(x), Y(y), round(21 * S, 1), "Web Decor", visible=False, ring=False, force=10.5)
    T.bumper("Guardian", X(246), Y(268), round(23 * S, 1), "Web Decor", visible=False, ring=False, force=9.0)
    T.kicker("Mouth", X(246), Y(307), round(14 * S, 1), kind=0, enabled=False)
    # E-V-O rollovers
    for n, (x, y) in zip(("LaneE", "LaneV", "LaneO"), ((181, 124), (243, 124), (305, 124))):
        T.trigger(n, X(x), Y(y), round(15 * S, 1), visible=False)
    # B-A-L-L-S drop targets (left bank, facing right) and S-T-E-E-L standups (right bank, facing left)
    for i, (x, y) in enumerate(DROPS):
        T.target(f"Balls{i}", X(x), Y(y), 3, -90.0, "Web Decor", width=round(15 * S, 1), visible=False)
    for i, (x, y) in enumerate(STEEL):
        T.target(f"Steel{i}", X(x), Y(y), 9, 90.0, "Web Decor", width=round(15 * S, 1), visible=False)
    # pop-up targets: drop targets that pop back up (2 hits each)
    for i, (x, y) in enumerate(POPS):
        T.target(f"PopT{i}", X(x), Y(y), 3, 0.0, "Web Decor", width=round(15 * S, 1), visible=False)
    # twin spinners
    T.spinner("SpinnerL", X(92), Y(345), round(34 * S, 1), 0.0, visible=False)
    T.spinner("SpinnerR", X(416), Y(342), round(34 * S, 1), 0.0, visible=False)
    # ramp entrances and exits
    for rn, pts, er, ev, peak in ramps:
        T.trigger(f"{rn}In", X(pts[0][0]), Y(pts[0][1]), round(er * S, 1), visible=False, hit_height=30.0)
        T.kicker(f"{rn}Out", X(pts[-1][0]), Y(pts[-1][1]), 25.0, kind=0, enabled=False)
    # trap doors, portals, flux trap, side lane save posts
    T.kicker("Vault", X(VAULT[0]), Y(VAULT[1]), round(18 * S, 1), kind=0, enabled=False)
    T.kicker("Grotto", X(GROTTO[0]), Y(GROTTO[1]), round(18 * S, 1), kind=0, enabled=False)
    T.kicker("PortalA", X(112), Y(190), round(18 * S, 1), kind=0, enabled=False)
    T.kicker("PortalO", X(392), Y(358), round(18 * S, 1), kind=0, enabled=False)
    T.kicker("FluxTrap", X(392), Y(188), round(18 * S, 1), kind=0, enabled=True)
    T.trigger("SaveL", X(38), Y(722), round(20 * S, 1), visible=False)
    T.trigger("SaveR", X(463), Y(722), round(20 * S, 1), visible=False)

    # ---------------------------------------------------------------- insert lights (state on top of the web's own inserts)
    lights = [("LE", 181, 124, '#39ff14', 15), ("LV", 243, 124, '#39ff14', 15), ("LO", 305, 124, '#39ff14', 15),
              ("LLock1", 196, 434, '#00e5ff', 16), ("LLock2", 250, 434, '#00e5ff', 16), ("LLock3", 304, 434, '#00e5ff', 16),
              ("LVault", 136, 472, '#39ff14', 22), ("LGrotto", 364, 472, '#dd6fff', 22), ("LMouth", 246, 335, '#00e5ff', 18),
              ("LPortalA", 112, 190, '#6febff', 24), ("LPortalO", 392, 358, '#ff6fd3', 24), ("LFlux", 392, 188, '#00e5ff', 24),
              ("LPostL", 38, 722, '#39ff14', 14), ("LPostR", 463, 722, '#39ff14', 14),
              ("LRampL", 101, 310, '#00e5ff', 14), ("LRampC", 326, 420, '#ffd400', 14), ("LRampR", 404, 298, '#ff2e93', 14),
              ("LSpinL", 92, 375, '#00e5ff', 12), ("LSpinR", 416, 372, '#ff2e93', 12), ("LVaultArrow", 136, 515, '#ff7b00', 12),
              ("LGrottoArrow", 364, 515, '#a855f7', 12), ("LMult", 78, 725, '#00e5ff', 14), ("LSpec", 422, 725, '#ff2e93', 14),
              ("LShootAgain", 250, 806, '#ffd400', 14), ("LWizard", 250, 600, '#ff2e93', 30)]
    for i, (x, y) in enumerate(((118, 656), (170, 672), (223, 682), (277, 682), (330, 672), (382, 656))):
        lights.append((f"LM{i}", x, y, ['#00e5ff', '#39ff14', '#a855f7', '#ff7b00', '#00f5d4', '#ff2e93'][i], 13))
    for i in range(5):
        lights.append((f"LB{i}", 56 + 2.5 * i, 396 + 38 * i, '#ff956f', 10))
        lights.append((f"LS{i}", 444 - 2.5 * i, 396 + 38 * i, '#6ff7ff', 10))
    for n, x, y, c, r in lights:
        T.light(n, X(x), Y(y), c, radius=round(r * S, 1), height=7.0, intensity=8.0)

    T.timer("Tick", 100)
    T.timer("FastTick", -1, x=80.0)
    T.textbox("ScoreText", 20.0, 14.0, 560.0, 100.0, '#00e5ff', 260000, "PRISMATIC", font="Arial")
    T.textbox("InfoText", 20.0, 104.0, 560.0, 150.0, '#ffd400', 130000, "PRESS START")

    # the conversion's own copies of the backglass and backdrop art are replaced by the baked art
    referenced = {p.get("image") for p in prims.values()}
    for f in (pack / "images").glob("Web evo_*.json"):
        if f.stem not in referenced and not any(f.stem in v for v in swap.values()):
            f.unlink()
            for g in (pack / "images").glob(f.stem + ".*"):
                g.unlink()
    for name in sorted(prims):
        prims[name]["disable_lighting_below"] = 1.0      # no translucency from below anywhere (audit)
        T.part(name, prims[name])

    # ---------------------------------------------------------------- generated script header
    by_group = {}
    for name, p in prims.items():
        by_group.setdefault(p.get("_group", ""), []).append(name)
    head = ["' ---- generated by build_vpz.py: primitive groups, art swaps, LED panels and ramp paths", "Option Explicit"]
    for g in sorted(by_group):
        if g in conv.pivots:
            head.append(f"Sub {g}_Set(tz, rz)")
            head += [f"\t{nm}.TransZ = tz : {nm}.ObjRotZ = rz" for nm in sorted(by_group[g])]
            head.append("End Sub")
    for g in ("VaultLid", "GrottoLid", "SpinL", "SpinR"):
        head.append(f"Sub {g}_RotX(a)")
        head += [f"\t{nm}.ObjRotX = a" for nm in sorted(by_group.get(g, []))]
        head.append("End Sub")
    head.append("Sub JawShow(isOpen)")
    head += [f"\t{nm}.Visible = isOpen" for nm in sorted(by_group.get("JawO", []))]
    head += [f"\t{nm}.Visible = Not isOpen" for nm in sorted(by_group.get("JawC", []))]
    head.append("End Sub")
    # art: playfield art, art blades and backdrop follow the playfield artwork; the backglass its own
    head.append("Sub ArtSet(pf, bg, st)")
    head.append('\tPFArt.Image = "ArtPF_" & pf & "_" & st')
    head.append('\tBladeL.Image = "ArtBlade_" & pf & "_" & st : BladeR.Image = "ArtBlade_" & pf & "_" & st')
    head += [f'\t{nm}.Image = "ArtRaw_" & pf & "_" & st' for nm in sorted(by_group.get("Sky", []))]
    head += [f'\t{nm}.Image = "ArtRaw_" & bg & "_" & st' for nm in sorted(by_group.get("Backglass", []))]
    head.append("End Sub")
    ov = swap["Overlay"]
    head.append("Sub OverlaySet(m)")
    head.append("\tDim im : im = Array(" + ", ".join(f'"{x}"' for x in ov) + ")(m)")
    head += [f"\t{nm}.Image = im" for nm in sorted(by_group.get("Overlay", []))]
    head.append("End Sub")
    head.append("Sub EvoBoxSet(i, lit)")
    head.append("\tSelect Case i")
    for i in range(3):
        unlit, lit = swap[f"EvoBox{i}"]
        nms = sorted(by_group.get(f"EvoBox{i}", []))
        head.append(f"\t\tCase {i}" + "".join(f' : If lit Then {nm}.Image = "{lit}" Else {nm}.Image = "{unlit}"' for nm in nms))
    head.append("\tEnd Select")
    head.append("End Sub")
    # LED panels
    head.append(f"Dim LedCells({len(led_panels) - 1}), LedCols({len(led_panels) - 1}), LedRows({len(led_panels) - 1}), LedCache({len(led_panels) - 1})")
    head.append("Sub LedInit()")
    for pi, (pname, cols, rows, cells) in enumerate(led_panels):
        head.append(f"\tLedCols({pi}) = {cols} : LedRows({pi}) = {rows}")
        chunks = [cells[i:i + 12] for i in range(0, len(cells), 12)]
        head.append(f"\tLedCells({pi}) = Array(" + ", _\n\t\t".join(", ".join(c) for c in chunks) + ")")
        head.append(f"\tLedCache({pi}) = Array(" + ", ".join(['""'] * rows) + ")")
    head.append("End Sub")
    head.append("' panels: " + ", ".join(f"{i} = {p[0]} ({p[1]} x {p[2]})" for i, p in enumerate(led_panels)))
    # ramp paths (VPX units) and peaks
    head.append("Dim RampPX(2), RampPY(2), RampCL(2), RampLen(2), RampPeak(2)")
    head.append("Sub RampInit()")
    for ri, (rn, pts, er, ev, peak) in enumerate(ramps):
        cl = [0.0]
        for (a, b), (c, d) in zip(pts[:-1], pts[1:]):
            cl.append(cl[-1] + math.hypot(c - a, d - b) * S)
        head.append(f"\tRampPX({ri}) = Array(" + ", ".join(f"{X(p[0])}" for p in pts) + ")")
        head.append(f"\tRampPY({ri}) = Array(" + ", ".join(f"{Y(p[1])}" for p in pts) + ")")
        head.append(f"\tRampCL({ri}) = Array(" + ", ".join(f"{c:.1f}" for c in cl) + ")")
        head.append(f"\tRampLen({ri}) = {cl[-1]:.1f} : RampPeak({ri}) = {peak / U * S:.1f}")
    head.append("End Sub")
    script_path = tmp / "PRISMATIC.script.vbs"
    body = (HERE / "script.vbs").read_text().replace("Option Explicit\n", "", 1)
    script_path.write_text("\n".join(head) + "\n" + body)

    # ---------------------------------------------------------------- materials
    blank_plastic = json.loads((blank / "materials" / "Plastic.json").read_text())
    T.material("Web Decor", '#ffffff', 0.55, base=blank_plastic, glossy='#3a3a3a')
    T.material("Web Decor Glow", '#ffffff', 1.0, base=blank_plastic, glossy='#000000')
    T.material("Web Decor Alpha", '#ffffff', 0.55, base=blank_plastic, glossy='#3a3a3a', opacity=1.0)
    T.material("Web Decor Glow Alpha", '#ffffff', 1.0, base=blank_plastic, glossy='#000000', opacity=1.0)
    T.material("Sky Tint", '#8696b8', 1.0, base=blank_plastic, glossy='#000000')
    T.material("PF Art", '#ffffff', 0.4, base=blank_plastic, glossy='#2a2a2a')
    T.material("Ramp Ball", '#e8eef8', 0.12, base=blank_plastic, glossy='#ffffff', metal=True)
    T.material("Wall Top", '#101626', 0.6, base=blank_plastic)
    T.material("Wall Side", '#101626', 0.6, base=blank_plastic)
    T.material("Flipper", '#dbeafe', 0.35, base=blank_plastic)
    T.material("Rubber", '#ffd400', 0.8, base=blank_plastic)

    # ---------------------------------------------------------------- playfield (the web table's top-down look) and backglass
    td = Image.open(capdir2 / "topdown.png").convert("RGB")      # 2 px per web px, from (-3, -3)
    pf = Image.new("RGB", (548 * 2, 920 * 2), (5, 7, 14))
    pf.paste(td, (-6, -6))
    pf = pf.resize((548, 920), Image.LANCZOS)                     # under the playfield art: a fallback only
    pfp = tmp / "Playfield PRISMATIC.webp"; pf.save(pfp, quality=90, method=6)
    T.images["Playfield PRISMATIC"] = pfp
    T.images["Backglass PRISMATIC"] = T.images["ArtRaw_0_0"]

    # ---------------------------------------------------------------- sounds: PRISMATIC's own voice and music, synthesized effects
    for f in sorted((ASSETS / "audio").iterdir()):
        if f.suffix != ".mp3":
            continue
        music = not f.stem.startswith("vo_")
        T.sounds.append((f.stem, f, "backglass", "96k" if music else "48k"))
    for name, p in synth_sounds(tmp).items():
        T.sounds.append((name, p, "playfield", "48k"))

    table = {
        "name": "Table1", "right": X(548), "bottom": Y(920), "image": "Playfield PRISMATIC", "backdrop_image_0": "Backglass PRISMATIC",
        "backdrop_image_1": "", "backdrop_image_2": "", "playfield_material": "Playfield",
        "table_name": "PRISMATIC", "author": "Evo (Realitycraft)", "table_version": "0.1", "release_date": "", "author_email": "",
        "web_site": "https://evo.ist",
        "blurb": "Retro sci-fi crystal pinball: six modes, twin spinners, wrap-around crossover ramps, the vault and the grotto.",
        "description": "Visual Pinball X 10.9 port of PRISMATIC, built from the Pillowfort table's own 3D scene, art and voice. "
                       "Art & Design by Evo. Creative Commons: CC BY.",
        "rules": "Shoot 8 ramps to open the Underground Vault; 3 vault locks start Trinity Multiball. Hit the guardian twice to open its "
                 "jaws: jackpots in multiball, the vault in single ball. E-V-O lanes raise the multiplier. B-A-L-L-S and S-T-E-E-L "
                 "open the Obsidian Grotto; every 4th grotto starts video mode. Charge the portals to warp between Alpha and Omega. "
                 "Master all six modes for Retro Wizard Mode. Spend credits in the Tycoon shop between balls.",
        "glass_top_height": 420.0, "glass_bottom_height": 160.0, "global_emission_scale": 0.85, "env_emission_scale": 2.5, "exposure": 1.1,
        "win_editor_view_offset_x": X(270), "win_editor_view_offset_y": Y(450),
        "desktop_view": {"mode": 1, "inclination": 55.0, "fov": 50.0, "layback": 0.0, "view_x": 0.0, "view_y": 600.0, "view_z": 2000.0, "vertical_ofs": 0.0},
        "cabinet_view": {"scale_x": 0.86, "scale_y": 0.86, "scale_z": 0.86, "view_y": 380.0},
    }
    pack, z = T.write(out, blank, "PRISMATIC", table, script_path,
                      {"name": "PRISMATIC", "author": "Evo (Realitycraft)", "version": "0.1", "description": table["description"]})
    shutil.rmtree(tmp, ignore_errors=True)
    nverts = sum(p.get("_verts", 0) for p in prims.values())
    groups = sorted({p.get("_group", "") for p in prims.values() if not p.get("_group", "").startswith("L")})
    print(f"parts {len(T.order)} (primitives {len(prims)}, {nverts} vertices; groups {groups}), images {len(T.images)}, "
          f"sounds {len(T.sounds)} -> {z} ({z.stat().st_size // 1024} KB); skipped {len(set(conv.skipped))}")


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]))
