"""Headless Blender script to build Sighisoara 3D pinball hero .glb models."""
import math
import os
import shutil
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)

# Copy textures to /tmp before loading so packing works reliably
TEXTURES = {
    "stone": ("/workspace/assets/textures/medieval_stone.jpg", "/tmp/medieval_stone.jpg"),
    "wood": ("/workspace/assets/textures/rustic_wood.jpg", "/tmp/rustic_wood.jpg"),
    "plaster": ("/workspace/assets/textures/weathered_plaster.jpg", "/tmp/weathered_plaster.jpg"),
    "tower_tiles": ("/workspace/assets/textures/clock_tower_tiles.jpg", "/tmp/clock_tower_tiles.jpg"),
    "clock_face": ("/workspace/assets/textures/clock_face.jpg", "/tmp/clock_face.jpg"),
    "terracotta": ("/workspace/assets/textures/terracotta_roof.jpg", "/tmp/terracotta_roof.jpg"),
}
for src, dst in TEXTURES.values():
    shutil.copy2(src, dst)

STONE_TMP = TEXTURES["stone"][1]
WOOD_TMP = TEXTURES["wood"][1]
PLASTER_TMP = TEXTURES["plaster"][1]
TILES_TMP = TEXTURES["tower_tiles"][1]
CLOCK_TMP = TEXTURES["clock_face"][1]
TERRA_TMP = TEXTURES["terracotta"][1]


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_textured_mat(name: str, img_path: str, roughness: float = 0.78, metallic: float = 0.05, tint=(1.0, 1.0, 1.0)):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic

    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(img_path, check_existing=True)
    img.pack()
    tex.image = img

    if tint != (1.0, 1.0, 1.0):
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs[7].default_value = (tint[0], tint[1], tint[2], 1.0)
        nt.links.new(tex.outputs["Color"], mix.inputs[6])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    else:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def make_pbr_mat(name: str, color, roughness: float = 0.55, metallic: float = 0.2, emission=None, emission_strength: float = 0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (color[0], color[1], color[2], 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (emission[0], emission[1], emission[2], 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_box_uv(obj, scale: float = 1.0):
    """Assign clean box-projected UVs in bmesh so every mesh has TEXCOORD_0."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ax >= ay and ax >= az:
                u, v = co.y * scale, co.z * scale
            else:
                u, v = co.x * scale, co.z * scale
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()


def add_planar_front_uv(obj, min_x, max_x, min_z, max_z):
    """Assign 0..1 planar UVs facing +Y so circular clock faces map cleanly."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    dx = max(1e-5, max_x - min_x)
    dz = max(1e-5, max_z - min_z)
    for face in bm.faces:
        for loop in face.loops:
            co = loop.vert.co
            u = (co.x - min_x) / dx
            v = (co.z - min_z) / dz
            loop[uv_layer].uv = (u, v)
    bm.to_mesh(mesh)
    bm.free()


def finalize_and_export(objs, filename: str, ground_z: bool = True, custom_uv_objs=None, uv_scale: float = 0.55):
    custom_uv_objs = set(custom_uv_objs or [])
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    if ground_z:
        min_z = min(
            (o.matrix_world @ Vector(corner)).z
            for o in objs if o.type == 'MESH'
            for corner in o.bound_box
        )
        for o in objs:
            o.location.z -= min_z

    for o in objs:
        if o.type == 'MESH' and o not in custom_uv_objs:
            add_box_uv(o, scale=uv_scale)

    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        use_selection=True,
        export_lights=False,
        export_image_format='WEBP',
        export_image_quality=85,
    )
    print(f"Exported {out_path}")


def add_cube(parts, mat, loc, scale, rot=(0.0, 0.0, 0.0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    o = bpy.context.active_object
    o.scale = scale
    o.rotation_euler = rot
    o.data.materials.append(mat)
    parts.append(o)
    return o


def add_cyl(parts, mat, loc, radius, depth, verts=12, rot=(0.0, 0.0, 0.0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc)
    o = bpy.context.active_object
    o.rotation_euler = rot
    o.data.materials.append(mat)
    parts.append(o)
    return o


def add_cone(parts, mat, loc, r1, r2, depth, verts=8, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc)
    o = bpy.context.active_object
    o.rotation_euler = rot
    o.scale = scale
    o.data.materials.append(mat)
    parts.append(o)
    return o


def build_tower_gate():
    """Iconic Sighisoara Clock Tower (Turnul cu Ceas) matching unnamed.jpg with clear ramp tunnel."""
    reset_scene()
    mat_stone = make_textured_mat("TowerBaseStone", STONE_TMP, roughness=0.86, metallic=0.04, tint=(0.95, 0.90, 0.80))
    mat_plaster = make_textured_mat("TowerPlaster", PLASTER_TMP, roughness=0.84, metallic=0.02, tint=(0.86, 0.74, 0.54))
    mat_brick = make_textured_mat("GalleryBrick", PLASTER_TMP, roughness=0.82, metallic=0.02, tint=(0.74, 0.50, 0.34))
    mat_wood = make_textured_mat("TowerWood", WOOD_TMP, roughness=0.72, metallic=0.05, tint=(0.72, 0.56, 0.42))
    mat_tiles = make_textured_mat("DiamondTiles", TILES_TMP, roughness=0.45, metallic=0.12)
    mat_clock = make_textured_mat("ClockFace", CLOCK_TMP, roughness=0.58, metallic=0.15)
    mat_copper = make_pbr_mat("PatinaCopper", (0.28, 0.30, 0.28), roughness=0.38, metallic=0.68)
    mat_iron = make_pbr_mat("WroughtIron", (0.14, 0.14, 0.16), roughness=0.42, metallic=0.85)
    mat_gold = make_pbr_mat("SpireGold", (0.88, 0.70, 0.28), roughness=0.28, metallic=0.88)
    mat_dark = make_pbr_mat("RecessDark", (0.08, 0.06, 0.05), roughness=0.92, metallic=0.0)
    mat_glow = make_pbr_mat("NicheGlow", (1.0, 0.78, 0.38), roughness=0.3, metallic=0.0, emission=(1.0, 0.68, 0.24), emission_strength=2.4)

    parts = []
    custom_uv = []

    # 1. Lower weathered stone piers flanking the wide central ramp tunnel (x=±1.22, clear center!)
    for side in (-1, 1):
        add_cube(parts, mat_stone, (side * 1.22, 0.0, 1.15), (0.98, 1.85, 2.30))
        # Subtle stone plinth buttress
        add_cube(parts, mat_stone, (side * 1.72, 0.15, 0.55), (0.32, 1.35, 1.10))

    # Stone arch lintel & timber portcullis beam over ramp tunnel
    add_cube(parts, mat_stone, (0.0, 0.0, 2.38), (3.44, 1.86, 0.42))
    add_cube(parts, mat_wood, (0.0, 0.92, 2.20), (1.60, 0.22, 0.24))
    for ix in (-0.48, -0.16, 0.16, 0.48):
        add_cyl(parts, mat_iron, (ix, 0.88, 1.98), 0.036, 0.45, verts=8)

    # 2. Main upper weathered ochre plaster tower shaft (iconic Sighisoara square body)
    add_cube(parts, mat_plaster, (0.0, 0.0, 3.45), (3.40, 1.92, 1.85))
    # Subtle stringcourse molding ledge between stone base and plaster upper
    add_cube(parts, mat_stone, (0.0, 0.0, 2.56), (3.56, 2.04, 0.16))
    # Upper weathered brick band just beneath the wooden observation gallery
    add_cube(parts, mat_brick, (0.0, 0.0, 4.46), (3.46, 1.98, 0.28))

    # Narrow arched gothic slit windows in lower plaster band (like unnamed.jpg)
    for wx in (-1.15, -0.58, 0.58, 1.15):
        add_cube(parts, mat_dark, (wx, 0.96, 2.86), (0.24, 0.10, 0.42))
        add_cube(parts, mat_stone, (wx, 0.96, 3.10), (0.30, 0.12, 0.08))

    # Wrought-iron wall tie-rod anchors on the plaster facade (signature detail in unnamed.jpg!)
    for ax in (-1.38, 1.38):
        for az in (3.35, 4.08):
            add_cube(parts, mat_iron, (ax, 0.98, az), (0.07, 0.06, 0.30))
            add_cube(parts, mat_iron, (ax, 0.98, az), (0.18, 0.06, 0.06))

    # 3. Iconic Clock Face (left of center on front +Y facade)
    # Recessed wrought-iron bezel ring
    bpy.ops.mesh.primitive_torus_add(major_radius=0.52, minor_radius=0.045, location=(-0.55, 0.98, 3.74))
    bezel = bpy.context.active_object
    bezel.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
    bezel.data.materials.append(mat_iron)
    parts.append(bezel)

    # Clock face disc with dedicated planar front UV so numerals & hands display crisply
    clock_disc = add_cyl(parts, mat_clock, (-0.55, 0.97, 3.74), 0.50, 0.06, verts=24, rot=(math.pi / 2.0, 0.0, 0.0))
    bpy.ops.object.select_all(action='DESELECT')
    clock_disc.select_set(True)
    bpy.context.view_layer.objects.active = clock_disc
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    add_planar_front_uv(clock_disc, -0.50, 0.50, -0.50, 0.50)
    custom_uv.append(clock_disc)

    # 4. Mechanical Figurine Niche (right of center, glowing amber recessed balcony like unnamed.jpg!)
    add_cube(parts, mat_dark, (0.55, 0.92, 3.74), (0.56, 0.20, 0.66))
    add_cube(parts, mat_glow, (0.55, 0.90, 3.72), (0.34, 0.10, 0.44))
    # Wooden arched balcony surround for the figurine niche
    add_cube(parts, mat_wood, (0.55, 1.00, 3.42), (0.64, 0.24, 0.14))
    add_cube(parts, mat_wood, (0.55, 0.98, 4.08), (0.64, 0.20, 0.12))
    for nx in (0.27, 0.83):
        add_cube(parts, mat_wood, (nx, 0.98, 3.74), (0.09, 0.20, 0.68))

    # 5. Covered Wooden Observation Gallery (cantilevered around all 4 sides!)
    # Wooden floor deck & projecting corbel brackets grounding the overhang onto the brick band
    add_cube(parts, mat_wood, (0.0, 0.0, 4.66), (3.86, 2.34, 0.18))
    for cx in (-1.50, -0.75, 0.0, 0.75, 1.50):
        for cy in (-1.04, 1.04):
            add_cube(parts, mat_wood, (cx, cy, 4.50), (0.14, 0.24, 0.20))
    for cy in (-0.62, 0.0, 0.62):
        for cx in (-1.78, 1.78):
            add_cube(parts, mat_wood, (cx, cy, 4.50), (0.24, 0.14, 0.20))

    # Dark shadowed gallery interior core (recessed behind arcade posts)
    add_cube(parts, mat_dark, (0.0, 0.0, 4.98), (3.24, 1.76, 0.52))
    # Front, back & side wooden balustrade rail
    add_cube(parts, mat_wood, (0.0, 1.12, 4.82), (3.84, 0.10, 0.20))
    add_cube(parts, mat_wood, (0.0, -1.12, 4.82), (3.84, 0.10, 0.20))
    add_cube(parts, mat_wood, (-1.88, 0.0, 4.82), (0.10, 2.28, 0.20))
    add_cube(parts, mat_wood, (1.88, 0.0, 4.82), (0.10, 2.28, 0.20))

    # Open gallery wooden arcade posts along front, back & sides
    for px in (-1.84, -1.22, -0.61, 0.0, 0.61, 1.22, 1.84):
        for py in (-1.10, 1.10):
            add_cube(parts, mat_wood, (px, py, 5.02), (0.10, 0.10, 0.56))
    for py in (-0.55, 0.0, 0.55):
        for px in (-1.84, 1.84):
            add_cube(parts, mat_wood, (px, py, 5.02), (0.10, 0.10, 0.56))

    # Gallery overhanging cornice eave (clean rectangular step into the tiled roof)
    add_cube(parts, mat_wood, (0.0, 0.0, 5.30), (4.00, 2.48, 0.14))
    add_cube(parts, mat_wood, (0.0, 0.0, 5.39), (4.14, 2.60, 0.08))

    # 6. Steep Pyramidal Roof with Iconic Green-and-Yellow Diamond Glazed Tiles!
    # Built directly in bmesh as an exact axis-aligned rectangular two-tier bell-cast frustum
    # so the eaves sit 100% square and flush on the wooden gallery with zero skew or overhang gaps.
    roof_mesh = bpy.data.meshes.new("ClockTowerRoofMesh")
    bm = bmesh.new()
    # Rings: (half_x, half_y, z, v_coord)
    rings = [
        (2.12, 1.34, 5.40, 0.00),  # Flared lower eave edge resting cleanly on timber cornice
        (1.86, 1.18, 5.74, 0.24),  # Bell-cast inflection
        (0.48, 0.48, 7.53, 1.55),  # Upper ridge platform meeting the octagonal belfry
    ]
    ring_verts = []
    for hx, hy, rz, _ in rings:
        ring_verts.append([
            bm.verts.new((-hx, -hy, rz)),
            bm.verts.new(( hx, -hy, rz)),
            bm.verts.new(( hx,  hy, rz)),
            bm.verts.new((-hx,  hy, rz)),
        ])
    bm.verts.ensure_lookup_table()
    uv_layer = bm.loops.layers.uv.verify()

    # Side slope quads with clean centered tile UVs
    for r_idx in range(len(rings) - 1):
        v0 = ring_verts[r_idx]
        v1 = ring_verts[r_idx + 1]
        v_bot = rings[r_idx][3]
        v_top = rings[r_idx + 1][3]
        for side in range(4):
            nxt = (side + 1) % 4
            f = bm.faces.new((v0[side], v0[nxt], v1[nxt], v1[side]))
            is_front_back = side in (0, 2)
            for loop in f.loops:
                co = loop.vert.co
                u = (co.x * 0.56 + 0.5) if is_front_back else (co.y * 0.72 + 0.5)
                v = v_top if abs(co.z - rings[r_idx + 1][2]) < 1e-4 else v_bot
                loop[uv_layer].uv = (u, v)

    # Bottom soffit cap and top cap under belfry
    f_bot = bm.faces.new((ring_verts[0][3], ring_verts[0][2], ring_verts[0][1], ring_verts[0][0]))
    for loop in f_bot.loops:
        loop[uv_layer].uv = (loop.vert.co.x * 0.4 + 0.5, loop.vert.co.y * 0.4 + 0.5)
    f_top = bm.faces.new((ring_verts[-1][0], ring_verts[-1][1], ring_verts[-1][2], ring_verts[-1][3]))
    for loop in f_top.loops:
        loop[uv_layer].uv = (loop.vert.co.x * 0.4 + 0.5, loop.vert.co.y * 0.4 + 0.5)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(roof_mesh)
    bm.free()

    roof = bpy.data.objects.new("ClockTowerRoof", roof_mesh)
    bpy.context.collection.objects.link(roof)
    roof.data.materials.append(mat_tiles)
    parts.append(roof)
    custom_uv.append(roof)

    # Copper ridge flashing cap where the tiled roof meets the central belfry lantern
    add_cube(parts, mat_copper, (0.0, 0.0, 7.54), (1.02, 1.02, 0.08))

    # 7. Four Iconic Corner Spirelet Turrets seated symmetrically on the 4 roof corners
    for sx in (-1.54, 1.54):
        for sy in (-0.94, 0.94):
            # Steep diamond-tiled turret base pyramid
            add_cone(parts, mat_tiles, (sx, sy, 5.84), 0.50, 0.16, 0.92, verts=4, rot=(0.0, 0.0, math.pi / 4.0))
            # Tiny open lantern drum
            add_cyl(parts, mat_wood, (sx, sy, 6.44), 0.16, 0.34, verts=8)
            add_cyl(parts, mat_copper, (sx, sy, 6.66), 0.24, 0.10, verts=8)
            # Bulbous miniature dome & finial
            add_cone(parts, mat_copper, (sx, sy, 6.92), 0.22, 0.03, 0.48, verts=10)
            add_cyl(parts, mat_iron, (sx, sy, 7.28), 0.024, 0.34, verts=6)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.065, location=(sx, sy, 7.46))
            orb = bpy.context.active_object
            orb.data.materials.append(mat_gold)
            parts.append(orb)

    # 8. Tall Central Baroque Tiered Spire (signature Sighisoara silhouette!)
    # Lower octagonal open lantern belfry
    add_cyl(parts, mat_dark, (0.0, 0.0, 7.72), 0.42, 0.42, verts=8)
    for i in range(8):
        ang = i * math.pi / 4.0
        add_cyl(parts, mat_wood, (math.cos(ang) * 0.44, math.sin(ang) * 0.44, 7.72), 0.04, 0.44, verts=6)
    # First large baroque bulbous cupola (stacked profiled tiers)
    add_cyl(parts, mat_copper, (0.0, 0.0, 7.98), 0.54, 0.12, verts=12)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=10, radius=0.52, location=(0.0, 0.0, 8.26))
    cupola1 = bpy.context.active_object
    cupola1.scale = (1.0, 1.0, 0.78)
    cupola1.data.materials.append(mat_copper)
    parts.append(cupola1)
    add_cone(parts, mat_copper, (0.0, 0.0, 8.68), 0.40, 0.18, 0.42, verts=12)

    # Upper small lantern & second miniature onion cupola
    add_cyl(parts, mat_dark, (0.0, 0.0, 9.02), 0.18, 0.30, verts=8)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.28, location=(0.0, 0.0, 9.32))
    cupola2 = bpy.context.active_object
    cupola2.scale = (1.0, 1.0, 0.85)
    cupola2.data.materials.append(mat_copper)
    parts.append(cupola2)

    # Tall tapering finial spire + golden weathervane orb
    add_cone(parts, mat_copper, (0.0, 0.0, 9.88), 0.16, 0.022, 0.82, verts=10)
    add_cyl(parts, mat_iron, (0.0, 0.0, 10.45), 0.025, 0.44, verts=6)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.095, location=(0.0, 0.0, 10.68))
    top_orb = bpy.context.active_object
    top_orb.data.materials.append(mat_gold)
    parts.append(top_orb)

    finalize_and_export(parts, "tower_gate.glb", ground_z=True, custom_uv_objs=custom_uv)


def build_house_row(filename: str, house_specs, facing_x: int):
    """Build a row of charming old-world pastel Sighisoara houses perched on an old stone city wall.
    facing_x: +1 if facades face +X (left wall of cabinet), -1 if facades face -X (right wall of cabinet).
    In Blender coords: Y runs along the cabinet length (becomes -Z in glTF/Three.js).
    """
    reset_scene()
    mat_stone = make_textured_mat("CityWallStone", STONE_TMP, roughness=0.86, metallic=0.03, tint=(0.95, 0.91, 0.84))
    mat_roof = make_textured_mat("TerracottaRoof", TERRA_TMP, roughness=0.66, metallic=0.05, tint=(1.0, 0.82, 0.72))
    mat_roof_dark = make_textured_mat("AgedShingleRoof", TERRA_TMP, roughness=0.70, metallic=0.05, tint=(0.82, 0.66, 0.56))
    mat_wood = make_textured_mat("ShutterWood", WOOD_TMP, roughness=0.72, metallic=0.04)
    mat_trim = make_textured_mat("CreamTrim", PLASTER_TMP, roughness=0.74, metallic=0.02, tint=(0.98, 0.95, 0.88))
    mat_yellow_trim = make_textured_mat("YellowTrim", PLASTER_TMP, roughness=0.72, metallic=0.02, tint=(0.98, 0.88, 0.44))
    mat_window = make_pbr_mat("WarmWindow", (0.22, 0.17, 0.14), roughness=0.22, metallic=0.15, emission=(1.0, 0.78, 0.38), emission_strength=0.65)
    mat_iron = make_pbr_mat("WroughtFence", (0.14, 0.15, 0.17), roughness=0.45, metallic=0.82)

    parts = []
    # Continuous old medieval stone city retaining wall along the base of the row
    total_y0 = min(h["y"] - h["len"] * 0.5 for h in house_specs)
    total_y1 = max(h["y"] + h["len"] * 0.5 for h in house_specs)
    total_len = total_y1 - total_y0
    mid_y = (total_y0 + total_y1) * 0.5
    wall_h = 0.64
    add_cube(parts, mat_stone, (0.0, mid_y, wall_h * 0.5), (0.68, total_len + 0.1, wall_h))
    # Stone parapet coping cap
    add_cube(parts, mat_stone, (facing_x * 0.03, mid_y, wall_h + 0.04), (0.74, total_len + 0.12, 0.09))

    for idx, h in enumerate(house_specs):
        hy = h["y"]
        hlen = h["len"]
        hw = h.get("depth", 0.64)
        hh = h["height"]
        col = h["color"]
        trim_mat = mat_yellow_trim if h.get("yellow_trim") else mat_trim
        roof_mat = mat_roof if idx % 2 == 0 else mat_roof_dark

        mat_wall = make_textured_mat(f"PastelWall_{idx}", PLASTER_TMP, roughness=0.78, metallic=0.02, tint=col)

        # House main pastel plaster volume perched atop the stone city wall
        base_z = wall_h + 0.06
        add_cube(parts, mat_wall, (0.0, hy, base_z + hh * 0.5), (hw, hlen - 0.04, hh))

        # Horizontal cornice under roof & pastel gable parapet so pastel color reads strongly from above!
        add_cube(parts, trim_mat, (facing_x * 0.03, hy, base_z + hh - 0.04), (hw + 0.08, hlen - 0.02, 0.09))
        add_cube(parts, mat_stone, (facing_x * 0.01, hy, base_z + 0.09), (hw + 0.03, hlen - 0.03, 0.18))

        # Pitched terracotta roof (stepped back slightly from inner facade so pastel upper wall & dormer pop!)
        roof_h = h.get("roof_h", 0.55)
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=3,
            radius=hw * 0.62,
            depth=hlen + 0.04,
            location=(-facing_x * 0.04, hy, base_z + hh + roof_h * 0.34),
        )
        roof = bpy.context.active_object
        roof.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
        roof.scale = (1.05, 1.0, roof_h / (hw * 0.62))
        roof.data.materials.append(roof_mat)
        parts.append(roof)

        # Prominent pastel front gable dormer facing into the playfield!
        add_cube(parts, mat_wall, (facing_x * (hw * 0.28), hy, base_z + hh + roof_h * 0.30), (0.34, 0.52, 0.34))
        add_cube(parts, trim_mat, (facing_x * (hw * 0.30), hy, base_z + hh + roof_h * 0.49), (0.38, 0.58, 0.07))
        add_cube(parts, mat_window, (facing_x * (hw * 0.46), hy, base_z + hh + roof_h * 0.30), (0.04, 0.26, 0.20))

        # Tiny chimney on alternating houses
        if idx % 2 == 0:
            add_cube(parts, mat_stone, (-facing_x * 0.10, hy + hlen * 0.22, base_z + hh + roof_h * 0.72), (0.14, 0.14, 0.34))

        # Sculpted windows with pastel/cream trim & wooden shutters on the playfield-facing facade
        num_wins = max(1, int(round(hlen / 0.76)))
        for wi in range(num_wins):
            wy = hy - (hlen * 0.5) + (wi + 0.5) * (hlen / num_wins)
            wz = base_z + hh * 0.56
            fx = facing_x * (hw * 0.5 + 0.015)
            add_cube(parts, trim_mat, (fx, wy, wz), (0.05, 0.32, 0.44))
            add_cube(parts, mat_window, (fx + facing_x * 0.015, wy, wz), (0.03, 0.22, 0.32))
            for sy in (-0.19, 0.19):
                add_cube(parts, mat_wood, (fx + facing_x * 0.016, wy + sy, wz), (0.03, 0.08, 0.36))

        # Wrought-iron terrace railing strip along the stone retaining wall (like romania.jpg!)
        add_cube(parts, mat_iron, (facing_x * (hw * 0.5 + 0.04), hy, wall_h + 0.16), (0.03, hlen - 0.08, 0.03))

    finalize_and_export(parts, filename, ground_z=True, uv_scale=0.85)


def build_back_houses():
    """Build charming pastel Sighisoara houses along the back inner wall flanking the Clock Tower,
    facing straight toward the player camera (+Y in Blender -> facing camera when rotated PI)."""
    reset_scene()
    mat_stone = make_textured_mat("BackCityWall", STONE_TMP, roughness=0.86, metallic=0.03, tint=(0.94, 0.90, 0.82))
    mat_roof = make_textured_mat("BackTerraRoof", TERRA_TMP, roughness=0.66, metallic=0.05, tint=(1.0, 0.80, 0.70))
    mat_trim = make_textured_mat("BackCreamTrim", PLASTER_TMP, roughness=0.74, metallic=0.02, tint=(0.98, 0.95, 0.88))
    mat_yellow_trim = make_textured_mat("BackYellowTrim", PLASTER_TMP, roughness=0.72, metallic=0.02, tint=(0.98, 0.88, 0.44))
    mat_wood = make_textured_mat("BackWood", WOOD_TMP, roughness=0.72, metallic=0.04)
    mat_window = make_pbr_mat("BackWindow", (0.22, 0.17, 0.14), roughness=0.22, metallic=0.15, emission=(1.0, 0.78, 0.38), emission_strength=0.7)

    parts = []
    # 4 pastel houses flanking the central Clock Tower gap (x in [-4.5..-2.1] and [+1.6..+4.2])
    specs = [
        {"x": -3.85, "w": 1.65, "h": 2.05, "d": 0.95, "color": (0.58, 0.88, 0.68), "yellow_trim": True},  # Mint green
        {"x": -2.35, "w": 1.35, "h": 1.75, "d": 0.90, "color": (0.96, 0.82, 0.40), "yellow_trim": False}, # Butter yellow
        {"x": 2.05, "w": 1.40, "h": 1.80, "d": 0.90, "color": (0.92, 0.56, 0.52), "yellow_trim": False},  # Coral rose
        {"x": 3.60, "w": 1.65, "h": 2.10, "d": 0.95, "color": (0.76, 0.58, 0.74), "yellow_trim": False},  # Dusty lavender
    ]

    wall_h = 0.85
    for idx, h in enumerate(specs):
        hx, hw, hh, hd = h["x"], h["w"], h["h"], h["d"]
        trim_mat = mat_yellow_trim if h["yellow_trim"] else mat_trim
        mat_wall = make_textured_mat(f"BackPastel_{idx}", PLASTER_TMP, roughness=0.78, metallic=0.02, tint=h["color"])

        # Stone city wall base
        add_cube(parts, mat_stone, (hx, 0.0, wall_h * 0.5), (hw + 0.06, hd + 0.08, wall_h))
        # Pastel facade volume
        bz = wall_h
        add_cube(parts, mat_wall, (hx, 0.0, bz + hh * 0.5), (hw - 0.04, hd, hh))
        add_cube(parts, trim_mat, (hx, 0.04, bz + hh - 0.04), (hw + 0.04, hd + 0.08, 0.09))

        # Pitched terracotta gable roof
        roof_h = 0.75
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=3,
            radius=hd * 0.68,
            depth=hw + 0.06,
            location=(hx, 0.0, bz + hh + roof_h * 0.36),
        )
        roof = bpy.context.active_object
        roof.rotation_euler = (math.pi / 2.0, 0.0, math.pi / 2.0)
        roof.scale = (1.0, 1.05, roof_h / (hd * 0.68))
        roof.data.materials.append(mat_roof)
        parts.append(roof)

        # Front-facing windows (+Y in Blender -> faces camera when rotated PI in Three.js)
        for wx_off in (-hw * 0.24, hw * 0.24):
            for wz_off in (hh * 0.34, hh * 0.72):
                add_cube(parts, trim_mat, (hx + wx_off, hd * 0.5 + 0.02, bz + wz_off), (0.34, 0.05, 0.42))
                add_cube(parts, mat_window, (hx + wx_off, hd * 0.5 + 0.035, bz + wz_off), (0.22, 0.03, 0.30))
                for sx in (-0.20, 0.20):
                    add_cube(parts, mat_wood, (hx + wx_off + sx, hd * 0.5 + 0.035, bz + wz_off), (0.08, 0.03, 0.34))

    finalize_and_export(parts, "houses_back.glb", ground_z=True, uv_scale=0.85)


def build_sighisoara_houses():
    """Generate left, right, and back inner-edge Sighisoara pastel house rows."""
    MINT = (0.58, 0.88, 0.68)
    YELLOW = (0.98, 0.84, 0.40)
    CORAL = (0.92, 0.56, 0.52)
    LAVENDER = (0.76, 0.58, 0.74)
    OCHRE = (0.90, 0.72, 0.46)
    CREAM = (0.94, 0.89, 0.78)
    ROSE = (0.88, 0.48, 0.56)

    left_specs = [
        {"y": 7.6, "len": 2.2, "height": 1.65, "roof_h": 0.60, "color": MINT, "yellow_trim": True},
        {"y": 5.3, "len": 2.3, "height": 1.52, "roof_h": 0.56, "color": YELLOW},
        {"y": 2.9, "len": 2.4, "height": 1.40, "roof_h": 0.52, "color": CORAL},
        {"y": 0.5, "len": 2.3, "height": 1.28, "roof_h": 0.48, "color": LAVENDER},
        {"y": -1.8, "len": 2.2, "height": 1.12, "roof_h": 0.44, "color": OCHRE},
        {"y": -4.0, "len": 2.1, "height": 0.94, "roof_h": 0.38, "color": CREAM},
        {"y": -6.1, "len": 2.0, "height": 0.74, "roof_h": 0.32, "color": ROSE},
    ]
    build_house_row("houses_left.glb", left_specs, facing_x=+1)

    right_specs = [
        {"y": 7.6, "len": 2.2, "height": 1.62, "roof_h": 0.58, "color": YELLOW},
        {"y": 5.3, "len": 2.3, "height": 1.52, "roof_h": 0.56, "color": ROSE},
        {"y": 2.9, "len": 2.4, "height": 1.38, "roof_h": 0.52, "color": MINT, "yellow_trim": True},
        {"y": 0.5, "len": 2.3, "height": 1.26, "roof_h": 0.48, "color": OCHRE},
        {"y": -1.8, "len": 2.2, "height": 1.10, "roof_h": 0.44, "color": CORAL},
        {"y": -4.0, "len": 2.1, "height": 0.92, "roof_h": 0.38, "color": LAVENDER},
        {"y": -6.1, "len": 2.0, "height": 0.72, "roof_h": 0.32, "color": CREAM},
    ]
    build_house_row("houses_right.glb", right_specs, facing_x=-1)
    build_back_houses()


if __name__ == "__main__":
    build_tower_gate()
    build_sighisoara_houses()
