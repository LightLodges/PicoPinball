"""
Turns a captured Pillowfort three.js scene (tools/vpx/capture_scene.mjs) into Visual Pinball X 10.9 primitives,
so a VPX table carries the web table's own 3D design: its models, walls, signs, decals and the world around it.

How it works
- Every mesh is baked into table space (the web table group), then into VPX units by a per-table mapping.
- Meshes are merged into a small number of primitives. Untextured meshes take their colour from a shared palette
  image (one swatch per colour), so all of them can share one primitive; each texture gets its own primitive;
  glowing (emissive) meshes go to unlit primitives so signs, neon and LEDs read as lit.
- A table config decides, mesh by mesh, the group a mesh belongs to (static decor, a city, a pivot that the script
  animates, or skipped because a VPX part draws it instead).
"""
import hashlib, json, math, struct, io
from pathlib import Path
import numpy as np
from PIL import Image

VPU_PER_METER = 50.0 / (0.0254 * 1.0625)


# ------------------------------------------------------------------ capture loading
class Capture:
    def __init__(self, folder: Path, label: str):
        self.folder = Path(folder)
        self.label = label
        self.data = json.loads((self.folder / f"{label}.json").read_text())
        self.meshes = self.data["meshes"]
        self.textures = self.data["textures"]
        counts = {}
        for m in self.meshes:  # stable key: path + ordinal among meshes with that path
            counts[m["path"]] = counts.get(m["path"], 0) + 1
            m["key"] = f'{m["path"]}#{counts[m["path"]]}'
        self._hash = {}

    def tex_file(self, tid):
        if tid is None or tid < 0:
            return None
        f = self.textures[tid].get("file")
        return self.folder / f if f else None

    def tex_hash(self, tid):
        f = self.tex_file(tid)
        if f is None:
            return None
        if f not in self._hash:
            self._hash[f] = hashlib.md5(f.read_bytes()).hexdigest()[:12]
        return self._hash[f]


def mesh_matrices(m):
    if m.get("instances"):
        return [np.array(x, dtype=np.float64).reshape(4, 4).T for x in m["instances"]]
    if m.get("matrix"):
        return [np.array(m["matrix"], dtype=np.float64).reshape(4, 4).T]
    return []


# ------------------------------------------------------------------ geometry
def triangles(m):
    """Yields (material index, positions[N,3], normals[N,3], uvs[N,2] or None, colors[N,3] or None, tri index[N/3,3])
    in the mesh's own space, one entry per material group."""
    if m.get("sprite"):
        return
    P = np.array(m["position"], dtype=np.float64).reshape(-1, 3)
    N = np.array(m["normal"], dtype=np.float64).reshape(-1, 3) if m.get("normal") else None
    UV = np.array(m["uv"], dtype=np.float64).reshape(-1, 2) if m.get("uv") else None
    C = None
    if m.get("color") and m.get("colorSize"):
        C = np.array(m["color"], dtype=np.float64).reshape(-1, m["colorSize"])[:, :3]
    idx = np.array(m["index"], dtype=np.int64) if m.get("index") else np.arange(len(P))
    groups = m.get("groups") or []
    if not groups:
        groups = [[0, len(idx), 0]]
    for start, count, mi in groups:
        count = min(count, len(idx) - start)
        if count <= 0:
            continue
        sub = idx[start:start + count]
        sub = sub[: len(sub) // 3 * 3].reshape(-1, 3)
        yield mi, P, N, UV, C, sub


def face_normals(P, tri):
    a, b, c = P[tri[:, 0]], P[tri[:, 1]], P[tri[:, 2]]
    n = np.cross(b - a, c - a)
    l = np.linalg.norm(n, axis=1, keepdims=True)
    l[l == 0] = 1
    return n / l


# ------------------------------------------------------------------ GLB writer (VPX reads POSITION, NORMAL, TEXCOORD_0, indices)
def write_glb(pos_vpu, nrm, uv, tri):
    """pos_vpu: VPX coords (x right, y toward player, z up). Stored as glTF meters (x, z, y)."""
    p = (pos_vpu[:, [0, 2, 1]] / VPU_PER_METER).astype(np.float32)
    n = nrm[:, [0, 2, 1]].astype(np.float32)
    t = uv.astype(np.float32)
    # VPX reverses the winding on load and swaps two axes, so the triangle order of the table-space mesh is kept
    i = tri.astype(np.uint32).ravel()
    blobs = [p.tobytes(), n.tobytes(), t.tobytes(), i.tobytes()]
    views, acc, off = [], [], 0
    buf = b""
    for k, b in enumerate(blobs):
        pad = (-len(buf)) % 4
        buf += b"\0" * pad
        views.append({"buffer": 0, "byteOffset": len(buf), "byteLength": len(b), **({"target": 34963} if k == 3 else {"target": 34962})})
        buf += b
    acc = [
        {"bufferView": 0, "componentType": 5126, "count": len(p), "type": "VEC3", "min": p.min(0).tolist(), "max": p.max(0).tolist()},
        {"bufferView": 1, "componentType": 5126, "count": len(n), "type": "VEC3"},
        {"bufferView": 2, "componentType": 5126, "count": len(t), "type": "VEC2"},
        {"bufferView": 3, "componentType": 5125, "count": len(i), "type": "SCALAR"},
    ]
    gltf = {"asset": {"version": "2.0", "generator": "evos-arcade scene2vpx"}, "buffers": [{"byteLength": len(buf)}], "bufferViews": views,
            "accessors": acc, "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "TEXCOORD_0": 2}, "indices": 3}]}],
            "nodes": [{"mesh": 0}], "scenes": [{"nodes": [0]}], "scene": 0}
    js = json.dumps(gltf, separators=(",", ":")).encode()
    js += b" " * ((-len(js)) % 4)
    buf += b"\0" * ((-len(buf)) % 4)
    out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(buf))
    out += struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(buf), 0x004E4942) + buf
    return out


# ------------------------------------------------------------------ palette for untextured colours
class Palette:
    """A 512x512 image of 8x8 px colour swatches (4096 colours). UVs point at swatch centres."""
    CELL, SIZE = 8, 512

    def __init__(self):
        self.colors = {}

    def uv(self, rgb):
        key = tuple(int(max(0, min(255, round(c * 255)))) for c in rgb)
        key = tuple((v // 2) * 2 for v in key)  # merge near-identical colours
        if key not in self.colors:
            if len(self.colors) >= (self.SIZE // self.CELL) ** 2:
                best = min(self.colors, key=lambda k: sum((a - b) ** 2 for a, b in zip(k, key)))
                return self.colors[best][1]
            n = len(self.colors)
            per = self.SIZE // self.CELL
            cx, cy = n % per, n // per
            u = (cx * self.CELL + self.CELL / 2) / self.SIZE
            v = 1 - (cy * self.CELL + self.CELL / 2) / self.SIZE  # VPX reads glTF v from the bottom
            self.colors[key] = ((cx, cy), (u, v))
        return self.colors[key][1]

    def image(self):
        img = Image.new("RGB", (self.SIZE, self.SIZE), (255, 0, 255))
        px = img.load()
        for rgb, ((cx, cy), _) in self.colors.items():
            for y in range(cy * self.CELL, cy * self.CELL + self.CELL):
                for x in range(cx * self.CELL, cx * self.CELL + self.CELL):
                    px[x, y] = rgb
        return img


def hex_rgb(h):
    return ((h >> 16) & 255) / 255.0, ((h >> 8) & 255) / 255.0, (h & 255) / 255.0


def srgb(c):
    """three.js colours are linear in the material; the palette stores display (sRGB) values."""
    c = np.clip(np.asarray(c, dtype=np.float64), 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)


# ------------------------------------------------------------------ the builder
class Bucket:
    def __init__(self, name):
        self.name = name
        self.P, self.N, self.UV, self.T = [], [], [], []
        self.count = 0

    def add(self, P, N, UV, T):
        self.P.append(P); self.N.append(N); self.UV.append(UV); self.T.append(T + self.count)
        self.count += len(P)

    def arrays(self):
        return np.vstack(self.P), np.vstack(self.N), np.vstack(self.UV), np.vstack(self.T)


class SceneToVPX:
    """
    to_vpx(points[N,3] in table space) -> VPX coords; classify(mesh, capture) -> group name or None (skip).
    Group names become primitive name prefixes. A group listed in `pivots` gets its own primitive with its position
    at the pivot point, so the script can rotate it.
    """

    def __init__(self, to_vpx, classify, pivots=None, tint_cache=None, simplify=None):
        self.to_vpx = to_vpx
        self.classify = classify
        self.pivots = pivots or {}
        self.palette = Palette()
        self.buckets = {}       # (group, kind, image key) -> Bucket
        self.images = {}        # image name -> PIL image
        self.image_keys = {}    # (file hash, tint) -> image name
        self.skipped = []
        self.simplify = simplify or {}   # group -> share of triangles to remove from dense one-colour meshes (scenery)

    # image for a texture with a colour tint baked in
    def texture_image(self, cap, tid, tint, opacity):
        f = cap.tex_file(tid)
        if f is None:
            return None
        tint = tuple(round(float(x) * 10) / 10 for x in tint)   # near-identical tints share one image
        tint_key = tint + (round(opacity, 1),)
        key = (cap.tex_hash(tid), tint_key)
        if key in self.image_keys:
            return self.image_keys[key]
        img = Image.open(f).convert("RGBA")
        t = cap.textures[tid]
        tiled = max(abs(t["repeat"][0]), abs(t["repeat"][1])) > 1.01
        limit = 512 if tiled else 2048   # tiling materials (wood, metal, fabric) repeat, so 512 px is plenty
        k = min(1.0, limit / max(img.size))
        w4, h4 = max(4, int(img.width * k) // 4 * 4), max(4, int(img.height * k) // 4 * 4)   # GPU compression wants multiples of 4
        if (w4, h4) != img.size:
            img = img.resize((w4, h4), Image.LANCZOS)
        if any(abs(x - 1) > 0.01 for x in tint) or opacity < 0.99:
            a = np.asarray(img).astype(np.float32)
            a[..., :3] *= np.array(tint, dtype=np.float32)
            a[..., 3] *= opacity
            img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")
        src = Path(cap.textures[tid].get("src") or f"tex{tid}").stem
        name = f"Web {src} {len(self.images):03d}"
        self.images[name] = img
        self.image_keys[key] = name
        return name

    def bucket(self, group, kind, image):
        k = (group, kind, image)
        if k not in self.buckets:
            self.buckets[k] = Bucket(f"{group}")
        return self.buckets[k]

    def add_capture(self, cap: Capture, only=None):
        for m in cap.meshes:
            if only and not only(m):
                continue
            group = self.classify(m, cap)
            if group is None:
                self.skipped.append(m["key"])
                continue
            if m.get("sprite"):
                self.add_sprite(cap, m, group)
                continue
            mats = mesh_matrices(m)
            for mi, P0, N0, UV0, C0, tri in triangles(m):
                mat = m["materials"][min(mi, len(m["materials"]) - 1)]
                # shadow catchers, invisible helpers and custom shaders (sky domes, gradient grounds) have no VPX equivalent
                if mat["type"] in ("ShadowMaterial", "ShaderMaterial", "RawShaderMaterial") or mat["opacity"] < 0.02:
                    continue
                for inst_i, M in enumerate(mats):
                    self.add_triangles(cap, m, group, mat, M, P0, N0, UV0, C0, tri, inst_i)

    def add_triangles(self, cap, m, group, mat, M, P0, N0, UV0, C0, tri, inst_i):
        used = np.unique(tri)
        remap = -np.ones(len(P0), dtype=np.int64)
        remap[used] = np.arange(len(used))
        T = remap[tri]
        P = (np.c_[P0[used], np.ones(len(used))] @ M.T)[:, :3]
        if np.linalg.det(M[:3, :3]) < 0:
            T = T[:, [0, 2, 1]]
        if N0 is not None:
            Nm = np.linalg.inv(M[:3, :3]).T
            N = N0[used] @ Nm.T
        else:
            N = None
        has_tex = (mat["map"] is not None and mat["map"] >= 0) or (mat.get("emissiveMap") or -1) >= 0
        ratio = self.simplify.get(group, 0)
        if ratio and not has_tex and not (C0 is not None and mat.get("vertexColors")) and len(P) >= 200:
            try:
                import fast_simplification
                Ps, Ts = fast_simplification.simplify(P.astype(np.float32), T.astype(np.int64), target_reduction=ratio)
                if len(Ts) > 0:
                    P, T, N = Ps.astype(np.float64), Ts.astype(np.int64), None
            except Exception:
                pass
        V = self.to_vpx(P)
        if N is not None:
            NV = self.to_vpx(P + N * 0.01) - V
            l = np.linalg.norm(NV, axis=1, keepdims=True); l[l == 0] = 1
            NV /= l
        base = np.array(hex_rgb(mat["color"]))  # getHex() is already display (sRGB)
        if m.get("instanceColor"):
            ic = np.array(m["instanceColor"]).reshape(-1, 3)[inst_i]
            base = base * srgb(ic)
        emis = np.array(hex_rgb(mat["emissive"])) * min(2.0, mat.get("emissiveIntensity") or 0)
        glow = mat["type"] == "MeshBasicMaterial" or float(np.max(emis)) > 0.6 or not mat.get("toneMapped", True)
        transparent = mat["transparent"] and mat["opacity"] < 0.98
        tex = mat["map"] if mat["map"] is not None and mat["map"] >= 0 else (mat["emissiveMap"] if (mat.get("emissiveMap") or -1) >= 0 else -1)
        if tex >= 0 and cap.tex_file(tex) is not None and UV0 is not None:
            tint = base if mat["map"] >= 0 else np.clip(emis, 0, 1)
            image = self.texture_image(cap, tex, tint, mat["opacity"] if transparent else 1.0)
            t = cap.textures[tex]
            uv = UV0[used].copy()
            # three.js texture transform (repeat, offset, rotation about 0,0 as set by the table code)
            rep, ofs, rot = t["repeat"], t["offset"], t.get("rotation") or 0
            if rot:
                c, s = math.cos(rot), math.sin(rot)
                uv = np.c_[c * uv[:, 0] - s * uv[:, 1], s * uv[:, 0] + c * uv[:, 1]]
            uv = uv * np.array(rep) + np.array(ofs)
            # VPX reads glTF v from the bottom of the image, as three.js does for flipY textures
            if not t.get("flipY", True):
                uv[:, 1] = 1 - uv[:, 1]
            kind = ("glow" if glow else "lit") + ("_alpha" if (transparent or self.images[image].mode == "RGBA" and self.has_alpha(image)) else "")
            if N is None:
                NV = np.repeat(face_normals(V, T)[:1], len(V), axis=0)
            self.bucket(group, kind, image).add(V, NV, uv, T)
            return
        # untextured: per-face palette colours (vertex colours averaged per face)
        col = base + (emis if not glow else 0)
        if glow:
            col = np.maximum(base * (1 if mat["type"] == "MeshBasicMaterial" else 0.35), emis)
        kind = ("glow" if glow else "lit") + ("_alpha" if transparent else "")
        image = "Web Palette"
        if transparent:
            image = f"Web Palette a{int(round(mat['opacity'] * 10)) * 10:02d}"
        if C0 is not None and mat.get("vertexColors"):
            # vertex colours: one palette colour per face
            Pf = V[T].reshape(-1, 3)
            Nf = (NV[T].reshape(-1, 3) if N is not None else np.repeat(face_normals(V, T), 3, axis=0))
            Cv = srgb(C0[used])
            Cf = Cv[T].mean(axis=1) * col
            uvs = np.array([self.palette.uv(c) for c in Cf])
            self.bucket(group, kind, image).add(Pf, Nf, np.repeat(uvs, 3, axis=0), np.arange(len(Pf)).reshape(-1, 3))
            return
        # one colour: keep the mesh welded, every vertex on the same swatch
        if N is None:
            NV = np.zeros_like(V)
            fn = face_normals(V, T)
            for k in range(3):
                np.add.at(NV, T[:, k], fn)
            l = np.linalg.norm(NV, axis=1, keepdims=True); l[l == 0] = 1
            NV = NV / l
        uv = np.repeat(np.array([self.palette.uv(col)]), len(V), axis=0)
        self.bucket(group, kind, image).add(V, NV, uv, T)

    def has_alpha(self, image):
        img = self.images[image]
        if img.mode != "RGBA":
            return False
        return img.getchannel("A").getextrema()[0] < 250

    def add_sprite(self, cap, m, group):
        x, y, z, sx, sy = m["spriteAt"]
        mat = m["materials"][0]
        tex = mat["map"]
        if tex is None or tex < 0 or cap.tex_file(tex) is None:
            return
        # an upright card facing the player
        P = np.array([[x - sx / 2, y - sy / 2, z], [x + sx / 2, y - sy / 2, z], [x + sx / 2, y + sy / 2, z], [x - sx / 2, y + sy / 2, z]])
        V = self.to_vpx(P)
        N = np.repeat(np.array([[0, 1.0, 0]]), 4, axis=0)
        uv = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], dtype=np.float64)
        T = np.array([[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]])
        image = self.texture_image(cap, tex, hex_rgb(mat["color"]), mat["opacity"])
        self.bucket(group, "glow_alpha", image).add(V, N, uv, T)

    # ------------------------------------------------------------------ output
    def emit(self, pack: Path, material_name="Web Decor", depth_bias_flat=-5.0):
        """Writes meshes and images into the pack. Returns (part dicts by name, image names, material defs)."""
        (pack / "meshes").mkdir(parents=True, exist_ok=True)
        (pack / "images").mkdir(parents=True, exist_ok=True)
        parts = {}
        pal = self.palette.image()
        self.images["Web Palette"] = pal
        for k in list(self.buckets):
            if k[2].startswith("Web Palette a"):
                self.images[k[2]] = pal.copy()
        used_images = set()
        by_group = {}
        for (group, kind, image), b in sorted(self.buckets.items(), key=lambda kv: (kv[0][0], kv[0][1], kv[0][2])):
            by_group.setdefault(group, []).append((kind, image, b))
        for group, items in by_group.items():
            for n, (kind, image, b) in enumerate(items):
                P, N, UV, T = b.arrays()
                name = f"{group}{n:02d}" if len(items) > 1 else group
                pivot = self.pivots.get(group)
                pos = np.array(pivot if pivot is not None else [0.0, 0.0, 0.0])
                glb = write_glb(P - pos, N, UV, T)
                (pack / "meshes" / f"{name}.glb").write_bytes(glb)
                flat = float(P[:, 2].max() - P[:, 2].min()) < 2.0
                alpha = kind.endswith("_alpha")
                glow = kind.startswith("glow")
                opacity = 100.0
                if image.startswith("Web Palette a"):
                    opacity = float(image.split("a")[-1])
                    image_used = "Web Palette"
                else:
                    image_used = image
                used_images.add(image_used)
                parts[name] = {
                    "$type": "primitive", "add_blend": False, "collidable": False, "color": 16777215,
                    "disable_lighting_below": 0.0 if alpha else 1.0, "disable_lighting_top": 1.0 if glow else 0.0,
                    "display_texture": False, "draw_textures_inside": True, "backfaces_enabled": True,
                    "alpha": opacity, "hitEvent": False, "image": image_used, "toy": True, "lightmap": "", "mesh_file": "",
                    "physics_material": "", "material": material_name + (" Glow" if glow else "") + (" Alpha" if alpha else ""), "normal_map": "",
                    "object_space_normal_map": False, "overwrite_physics": True, "depth_bias": depth_bias_flat if flat else 0.0,
                    "reflection_enabled": not flat, "reflection_probe": "", "refraction_probe": "", "static_rendering": pivot is None,
                    "visible": True, "use_mesh": True, "use_depth_mask": not (alpha and opacity < 100),
                    "position": {"x": float(pos[0]), "y": float(pos[1]), "z": float(pos[2]), "w": 0.0},
                    "size": {"x": 1.0, "y": 1.0, "z": 1.0, "w": 0.0},
                    "prim_rot1_x": 0.0, "prim_rot1_y": 0.0, "prim_rot1_z": 0.0, "prim_trans_x": 0.0, "prim_trans_y": 0.0, "prim_trans_z": 0.0,
                    "prim_rot2_x": 0.0, "prim_rot2_y": 0.0, "prim_rot2_z": 0.0, "sides": 4, "elasticity": 0.3, "friction": 0.0,
                    "scatter": 0.0, "threshold": 2.0, "mesh": f"meshes/{name}.glb", "_group": group, "_kind": kind,
                    "_verts": int(len(P)),
                }
        for name in used_images:
            img = self.images[name]
            opaque = not (img.mode == "RGBA" and img.getchannel("A").getextrema()[0] < 250)
            if name.startswith("Web Palette"):
                path = pack / "images" / f"{name}.webp"   # lossless: exact swatch colours
                img.convert("RGB").save(path, lossless=True, method=4)
            else:
                path = pack / "images" / f"{name}.webp"
                (img.convert("RGB") if opaque else img).save(path, quality=88, method=4)
            (pack / "images" / f"{name}.json").write_text(json.dumps({"$type": "image", "import_path": path.name, "width": img.width,
                                                                       "height": img.height, "alpha_test": -1.0 if opaque else 8.0, "opaque": opaque}, indent=2))
        return parts, sorted(used_images)
