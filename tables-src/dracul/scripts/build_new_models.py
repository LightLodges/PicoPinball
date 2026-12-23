"""Headless Blender script to build realistic medieval townsfolk, guards, and Sighisoara Town Square props/traps."""
import math
import os
import shutil
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)

TEXTURES = {
    "stone": ("/workspace/assets/textures/medieval_stone.jpg", "/tmp/medieval_stone.jpg"),
    "wood": ("/workspace/assets/textures/rustic_wood.jpg", "/tmp/rustic_wood.jpg"),
    "plaster": ("/workspace/assets/textures/weathered_plaster.jpg", "/tmp/weathered_plaster.jpg"),
    "terracotta": ("/workspace/assets/textures/terracotta_roof.jpg", "/tmp/terracotta_roof.jpg"),
}
for src, dst in TEXTURES.values():
    if os.path.exists(src):
        shutil.copy2(src, dst)

STONE_TMP = TEXTURES["stone"][1]
WOOD_TMP = TEXTURES["wood"][1]
PLASTER_TMP = TEXTURES["plaster"][1]
TERRA_TMP = TEXTURES["terracotta"][1]


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_textured_mat(name: str, img_path: str, roughness: float = 0.80, metallic: float = 0.04, tint=(1.0, 1.0, 1.0)):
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


def make_pbr_mat(name: str, color, roughness: float = 0.78, metallic: float = 0.05, emission=None, emission_strength: float = 0.0):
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


def finalize_and_export(objs, filename: str, ground_z: bool = True, uv_scale: float = 1.0):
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
        if o.type == 'MESH':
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


def add_cyl(parts, mat, loc, radius, depth, verts=12, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc)
    o = bpy.context.active_object
    o.rotation_euler = rot
    o.scale = scale
    o.data.materials.append(mat)
    parts.append(o)
    return o


def add_cone(parts, mat, loc, r1, r2, depth, verts=12, rot=(0.0, 0.0, 0.0), scale=(1.0, 1.0, 1.0)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc)
    o = bpy.context.active_object
    o.rotation_euler = rot
    o.scale = scale
    o.data.materials.append(mat)
    parts.append(o)
    return o


def add_sphere(parts, mat, loc, radius, scale=(1.0, 1.0, 1.0), rot=(0.0, 0.0, 0.0), segs=12, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc)
    o = bpy.context.active_object
    o.scale = scale
    o.rotation_euler = rot
    o.data.materials.append(mat)
    parts.append(o)
    return o


def build_realistic_human_base(
    parts,
    mat_boots,
    mat_hose,
    mat_tunic,
    mat_vest,
    mat_belt,
    mat_buckle,
    mat_skin,
    mat_hair,
    arm_pose: str = "halberd",
):
    """Build a realistic ~1.75m proportioned medieval human figure (head-to-height ~1:7.2, total height ~1.72 units).
    Facing +Y in Blender (faces -Z in Three.js, rotated to face camera cleanly).
    """
    # Feet & leather turnshoe boots (grounded at z=0)
    for side in (-1, 1):
        sx = side * 0.115
        # Boot sole & vamp
        add_cube(parts, mat_boots, (sx, 0.045, 0.045), (0.095, 0.22, 0.085))
        # Boot calf shaft (tapered)
        add_cone(parts, mat_boots, (sx, 0.0, 0.23), 0.052, 0.068, 0.34, verts=10)
        # Knee & thigh (woolen hose)
        add_sphere(parts, mat_hose, (sx, 0.005, 0.42), 0.066, scale=(0.95, 1.0, 1.05), segs=10, rings=6)
        add_cone(parts, mat_hose, (sx, 0.0, 0.62), 0.068, 0.088, 0.38, verts=10)

    # Pelvis & lower tunic skirt (realistic draped wool coat hem reaching mid-thigh)
    add_cone(parts, mat_tunic, (0.0, 0.0, 0.78), 0.21, 0.16, 0.34, verts=14, scale=(1.05, 0.78, 1.0))

    # Waist leather belt & small brass buckle
    add_cyl(parts, mat_belt, (0.0, 0.0, 0.96), 0.165, 0.065, verts=14, scale=(1.04, 0.78, 1.0))
    add_cube(parts, mat_buckle, (0.0, 0.132, 0.96), (0.06, 0.025, 0.055))

    # Upper torso (natural anatomical ribcage tapering to waist, wearing tunic + leather vest/gambeson)
    add_cone(parts, mat_vest, (0.0, 0.0, 1.18), 0.155, 0.205, 0.40, verts=14, scale=(1.08, 0.72, 1.0))
    # Natural sloped shoulders
    add_sphere(parts, mat_vest, (0.0, 0.0, 1.35), 0.19, scale=(1.22, 0.68, 0.52), segs=14, rings=8)

    # Neck (proportionate, not cartoonish)
    add_cyl(parts, mat_skin, (0.0, 0.008, 1.44), 0.056, 0.11, verts=10)

    # Anatomically proportioned head (height ~0.23, width ~0.16 -> 1:7.4 ratio!)
    add_sphere(parts, mat_skin, (0.0, 0.015, 1.575), 0.095, scale=(0.86, 0.96, 1.16), segs=14, rings=10)
    # Subtle nose bridge & brow ridge for realistic human profile
    add_cube(parts, mat_skin, (0.0, 0.105, 1.565), (0.026, 0.032, 0.048))
    # Chin / jaw taper & short medieval beard/stubble
    add_sphere(parts, mat_hair, (0.0, 0.042, 1.505), 0.068, scale=(0.88, 0.85, 0.72), segs=10, rings=6)

    # Arms (articulated upper arm, elbow, forearm, hand)
    # Left arm: natural poised guard/stride stance
    add_sphere(parts, mat_tunic, (-0.22, 0.0, 1.33), 0.065, segs=10, rings=6)
    add_cone(parts, mat_tunic, (-0.25, 0.02, 1.18), 0.048, 0.058, 0.28, verts=10, rot=(0.12, 0.14, 0.0))
    add_cone(parts, mat_tunic, (-0.26, 0.10, 0.98), 0.040, 0.048, 0.26, verts=10, rot=(-0.55, 0.08, 0.0))
    add_sphere(parts, mat_skin, (-0.25, 0.19, 0.88), 0.042, scale=(0.85, 1.1, 0.9), segs=8, rings=6)

    # Right arm: raised forward holding torch, pitchfork, or halberd
    add_sphere(parts, mat_tunic, (0.22, 0.0, 1.33), 0.065, segs=10, rings=6)
    if arm_pose == "torch":
        add_cone(parts, mat_tunic, (0.26, 0.08, 1.24), 0.048, 0.058, 0.28, verts=10, rot=(-0.65, -0.22, 0.0))
        add_cone(parts, mat_tunic, (0.31, 0.22, 1.28), 0.040, 0.048, 0.25, verts=10, rot=(-1.25, -0.15, 0.0))
        add_sphere(parts, mat_skin, (0.33, 0.33, 1.34), 0.042, scale=(0.85, 1.1, 0.9), segs=8, rings=6)
    else:
        # Pitchfork or halberd grip
        add_cone(parts, mat_tunic, (0.25, 0.05, 1.18), 0.048, 0.058, 0.28, verts=10, rot=(-0.35, -0.14, 0.0))
        add_cone(parts, mat_tunic, (0.26, 0.17, 1.04), 0.040, 0.048, 0.26, verts=10, rot=(-1.05, -0.08, 0.0))
        add_sphere(parts, mat_skin, (0.26, 0.28, 1.02), 0.042, scale=(0.85, 1.1, 0.9), segs=8, rings=6)


def build_realistic_guard():
    """Realistic medieval Sighisoara Citadel Guard with kettle helm, gambeson, crimson tabard & halberd."""
    reset_scene()
    mat_boots = make_pbr_mat("GuardBoots", (0.14, 0.10, 0.08), roughness=0.78, metallic=0.04)
    mat_hose = make_pbr_mat("GuardHose", (0.20, 0.19, 0.18), roughness=0.86, metallic=0.02)
    mat_tunic = make_textured_mat("GuardGambeson", PLASTER_TMP, roughness=0.84, metallic=0.03, tint=(0.30, 0.26, 0.22))
    mat_tabard = make_textured_mat("GuardTabard", PLASTER_TMP, roughness=0.82, metallic=0.04, tint=(0.48, 0.14, 0.13))
    mat_belt = make_pbr_mat("GuardBelt", (0.18, 0.11, 0.07), roughness=0.72, metallic=0.06)
    mat_buckle = make_pbr_mat("GuardBrass", (0.72, 0.56, 0.24), roughness=0.36, metallic=0.82)
    mat_skin = make_pbr_mat("GuardSkin", (0.72, 0.56, 0.45), roughness=0.74, metallic=0.0)
    mat_hair = make_pbr_mat("GuardBeard", (0.18, 0.13, 0.10), roughness=0.88, metallic=0.0)
    mat_steel = make_pbr_mat("GuardSteel", (0.46, 0.48, 0.52), roughness=0.38, metallic=0.82)
    mat_wood = make_textured_mat("HalberdShaft", WOOD_TMP, roughness=0.72, metallic=0.04, tint=(0.65, 0.50, 0.36))

    parts = []
    build_realistic_human_base(
        parts, mat_boots, mat_hose, mat_tunic, mat_tabard, mat_belt, mat_buckle, mat_skin, mat_hair, arm_pose="halberd"
    )

    # Steel kettle helmet (authentic 15th-century Transylvanian guard helm)
    add_sphere(parts, mat_steel, (0.0, 0.01, 1.63), 0.112, scale=(0.95, 1.04, 0.85), segs=14, rings=8)
    add_cone(parts, mat_steel, (0.0, 0.01, 1.59), 0.175, 0.112, 0.065, verts=16)

    # Steel shoulder pauldrons
    for side in (-1, 1):
        add_sphere(parts, mat_steel, (side * 0.21, 0.0, 1.36), 0.082, scale=(1.0, 0.9, 0.65), segs=10, rings=6)

    # Tall medieval halberd held in right hand
    add_cyl(parts, mat_wood, (0.26, 0.29, 1.12), 0.022, 2.10, verts=8)
    # Halberd axe blade + top spike
    add_cube(parts, mat_steel, (0.26, 0.36, 1.98), (0.024, 0.18, 0.26))
    add_cone(parts, mat_steel, (0.26, 0.29, 2.24), 0.036, 0.005, 0.28, verts=6)

    finalize_and_export(parts, "guard_figure.glb", ground_z=True, uv_scale=1.2)


def build_realistic_townsfolk(filename: str, weapon: str):
    """Realistic medieval Sighisoara townsfolk (peasant/artisan) with muted wool, leather vest, hood/cap."""
    reset_scene()
    mat_boots = make_pbr_mat("PeasantBoots", (0.18, 0.13, 0.09), roughness=0.84, metallic=0.02)
    mat_hose = make_pbr_mat("PeasantHose", (0.24, 0.22, 0.19), roughness=0.88, metallic=0.01)
    if weapon == "torch":
        tunic_tint = (0.34, 0.38, 0.28)  # Muted moss wool
        vest_tint = (0.28, 0.20, 0.14)   # Weathered brown leather jerkin
        cap_color = (0.24, 0.20, 0.16)   # Dark wool hood
    else:
        tunic_tint = (0.52, 0.46, 0.36)  # Unbleached homespun linen
        vest_tint = (0.32, 0.24, 0.18)   # Dark russet wool vest
        cap_color = (0.22, 0.16, 0.12)   # Sheepskin/felt peasant cap

    mat_tunic = make_textured_mat("PeasantTunic", PLASTER_TMP, roughness=0.88, metallic=0.01, tint=tunic_tint)
    mat_vest = make_textured_mat("PeasantVest", PLASTER_TMP, roughness=0.84, metallic=0.02, tint=vest_tint)
    mat_belt = make_pbr_mat("PeasantBelt", (0.20, 0.13, 0.08), roughness=0.78, metallic=0.04)
    mat_buckle = make_pbr_mat("PeasantIronBuckle", (0.35, 0.36, 0.38), roughness=0.50, metallic=0.75)
    mat_skin = make_pbr_mat("PeasantSkin", (0.70, 0.53, 0.42), roughness=0.76, metallic=0.0)
    mat_hair = make_pbr_mat("PeasantHair", (0.20, 0.15, 0.11), roughness=0.90, metallic=0.0)
    mat_cap = make_pbr_mat("PeasantCap", cap_color, roughness=0.88, metallic=0.0)
    mat_wood = make_textured_mat("ToolWood", WOOD_TMP, roughness=0.76, metallic=0.03, tint=(0.62, 0.48, 0.34))
    mat_iron = make_pbr_mat("ToolIron", (0.36, 0.38, 0.40), roughness=0.45, metallic=0.82)

    parts = []
    build_realistic_human_base(
        parts,
        mat_boots,
        mat_hose,
        mat_tunic,
        mat_vest,
        mat_belt,
        mat_buckle,
        mat_skin,
        mat_hair,
        arm_pose=weapon,
    )

    # Authentic medieval peasant headwear (hooded chaperon or felt cap)
    if weapon == "torch":
        # Draped wool hood & liripipe tail
        add_sphere(parts, mat_cap, (0.0, -0.005, 1.60), 0.108, scale=(0.94, 1.05, 1.12), segs=12, rings=8)
        add_cone(parts, mat_cap, (0.0, -0.10, 1.56), 0.075, 0.025, 0.22, verts=8, rot=(-1.1, 0.0, 0.0))
        # Shoulder cowl capelet
        add_cone(parts, mat_cap, (0.0, 0.0, 1.38), 0.24, 0.12, 0.16, verts=12, scale=(1.05, 0.80, 1.0))

        # Wooden torch handle & iron fire-basket (flame added dynamically in Three.js)
        add_cyl(parts, mat_wood, (0.35, 0.34, 1.52), 0.024, 0.62, verts=8, rot=(-0.18, -0.12, 0.0))
        add_cone(parts, mat_iron, (0.38, 0.38, 1.82), 0.030, 0.055, 0.12, verts=8, rot=(-0.18, -0.12, 0.0))
    else:
        # Traditional Wallachian/Saxon felt cap
        add_cone(parts, mat_cap, (0.0, 0.005, 1.66), 0.102, 0.072, 0.14, verts=12)
        add_cyl(parts, mat_hair, (0.0, -0.04, 1.54), 0.088, 0.12, verts=10)

        # Wooden pitchfork with wrought-iron 3-tine head
        add_cyl(parts, mat_wood, (0.26, 0.29, 1.05), 0.020, 1.75, verts=8)
        add_cube(parts, mat_iron, (0.26, 0.29, 1.92), (0.24, 0.03, 0.03))
        for tx in (-0.10, 0.0, 0.10):
            add_cone(parts, mat_iron, (0.26 + tx, 0.29, 2.06), 0.015, 0.004, 0.26, verts=6)

    finalize_and_export(parts, filename, ground_z=True, uv_scale=1.2)


def build_town_well():
    """Authentic medieval Sighisoara stone wishing well with timber posts & terracotta roof."""
    reset_scene()
    mat_stone = make_textured_mat("WellStone", STONE_TMP, roughness=0.86, metallic=0.03, tint=(0.92, 0.88, 0.80))
    mat_wood = make_textured_mat("WellWood", WOOD_TMP, roughness=0.76, metallic=0.04, tint=(0.74, 0.58, 0.44))
    mat_roof = make_textured_mat("WellRoof", TERRA_TMP, roughness=0.68, metallic=0.04, tint=(0.95, 0.78, 0.68))
    mat_water = make_pbr_mat("WellWater", (0.12, 0.26, 0.34), roughness=0.14, metallic=0.25)
    mat_iron = make_pbr_mat("WellIron", (0.18, 0.19, 0.21), roughness=0.45, metallic=0.82)

    parts = []
    # Stone plinth & circular masonry wellhead
    add_cyl(parts, mat_stone, (0.0, 0.0, 0.06), 0.62, 0.12, verts=12)
    add_cyl(parts, mat_stone, (0.0, 0.0, 0.38), 0.50, 0.56, verts=14)
    # Stone coping rim
    add_cyl(parts, mat_stone, (0.0, 0.0, 0.68), 0.55, 0.09, verts=14)
    # Dark water surface recessed at top
    add_cyl(parts, mat_water, (0.0, 0.0, 0.67), 0.38, 0.04, verts=14)

    # Two sturdy oak support posts & windlass roller
    for sx in (-0.42, 0.42):
        add_cube(parts, mat_wood, (sx, 0.0, 1.05), (0.10, 0.10, 0.82))
    add_cyl(parts, mat_wood, (0.0, 0.0, 1.12), 0.055, 0.88, verts=10, rot=(0.0, math.pi / 2.0, 0.0))
    # Iron crank handle
    add_cube(parts, mat_iron, (0.50, 0.0, 1.12), (0.08, 0.03, 0.03))
    add_cube(parts, mat_iron, (0.54, 0.0, 1.04), (0.03, 0.03, 0.16))
    # Hanging bucket
    add_cone(parts, mat_wood, (0.0, 0.0, 0.84), 0.09, 0.12, 0.18, verts=10)
    add_cyl(parts, mat_iron, (0.0, 0.0, 0.99), 0.012, 0.24, verts=6)

    # Pitched medieval gable roof over well
    bpy.ops.mesh.primitive_cylinder_add(vertices=3, radius=0.58, depth=1.18, location=(0.0, 0.0, 1.62))
    roof = bpy.context.active_object
    roof.rotation_euler = (math.pi / 2.0, 0.0, math.pi / 2.0)
    roof.scale = (1.0, 1.15, 0.72)
    roof.data.materials.append(mat_roof)
    parts.append(roof)

    finalize_and_export(parts, "town_well.glb", ground_z=True, uv_scale=1.1)


def build_pillory_trap():
    """Medieval wooden pillory / stocks on a cobblestone plinth for the Town Square trap."""
    reset_scene()
    mat_stone = make_textured_mat("PilloryPlinth", STONE_TMP, roughness=0.86, metallic=0.03, tint=(0.88, 0.84, 0.76))
    mat_wood = make_textured_mat("PilloryOak", WOOD_TMP, roughness=0.74, metallic=0.04, tint=(0.68, 0.52, 0.38))
    mat_iron = make_pbr_mat("PilloryIron", (0.16, 0.17, 0.19), roughness=0.42, metallic=0.84)

    parts = []
    # Stepped stone base
    add_cube(parts, mat_stone, (0.0, 0.0, 0.08), (1.10, 0.64, 0.16))
    # Twin upright oak posts
    for sx in (-0.42, 0.42):
        add_cube(parts, mat_wood, (sx, 0.0, 0.66), (0.13, 0.13, 1.06))
        # Iron reinforcement strap
        add_cube(parts, mat_iron, (sx, 0.0, 0.96), (0.15, 0.15, 0.06))
    # Lower & upper stock beams (leaving classic head & wrist notches visual)
    add_cube(parts, mat_wood, (0.0, 0.0, 0.84), (0.96, 0.11, 0.18))
    add_cube(parts, mat_wood, (0.0, 0.0, 1.06), (0.96, 0.11, 0.18))
    # Iron hinge & padlock latch on the ends
    add_cube(parts, mat_iron, (-0.45, 0.07, 0.95), (0.09, 0.04, 0.24))
    add_cube(parts, mat_iron, (0.45, 0.07, 0.95), (0.09, 0.04, 0.24))
    # Crossbar foot brace
    add_cube(parts, mat_wood, (0.0, 0.0, 0.24), (0.94, 0.12, 0.10))

    finalize_and_export(parts, "pillory_trap.glb", ground_z=True, uv_scale=1.1)


def build_street_lantern():
    """Wrought-iron medieval Sighisoara town square lantern post."""
    reset_scene()
    mat_iron = make_pbr_mat("LanternIron", (0.14, 0.15, 0.17), roughness=0.44, metallic=0.84)
    mat_stone = make_textured_mat("LanternPlinth", STONE_TMP, roughness=0.86, metallic=0.03)
    mat_glow = make_pbr_mat("LanternAmber", (1.0, 0.80, 0.42), roughness=0.22, metallic=0.0, emission=(1.0, 0.68, 0.22), emission_strength=2.6)

    parts = []
    add_cyl(parts, mat_stone, (0.0, 0.0, 0.12), 0.16, 0.24, verts=8)
    add_cyl(parts, mat_iron, (0.0, 0.0, 0.92), 0.045, 1.48, verts=8)
    add_cyl(parts, mat_iron, (0.0, 0.0, 0.30), 0.08, 0.12, verts=8)
    # Lantern cage
    add_cone(parts, mat_iron, (0.0, 0.0, 1.66), 0.06, 0.14, 0.08, verts=6)
    add_cyl(parts, mat_glow, (0.0, 0.0, 1.82), 0.11, 0.24, verts=6)
    add_cone(parts, mat_iron, (0.0, 0.0, 2.02), 0.16, 0.02, 0.18, verts=6)

    finalize_and_export(parts, "street_lantern.glb", ground_z=True, uv_scale=1.0)


def build_market_barrels():
    """Cluster of rustic oak wine barrels & medieval market crate for town square edges."""
    reset_scene()
    mat_wood = make_textured_mat("BarrelWood", WOOD_TMP, roughness=0.76, metallic=0.04, tint=(0.76, 0.58, 0.42))
    mat_crate = make_textured_mat("CrateWood", WOOD_TMP, roughness=0.80, metallic=0.03, tint=(0.86, 0.72, 0.52))
    mat_iron = make_pbr_mat("BarrelHoop", (0.16, 0.17, 0.19), roughness=0.45, metallic=0.82)

    parts = []
    # Upright oak barrel
    add_cyl(parts, mat_wood, (-0.18, 0.0, 0.28), 0.19, 0.56, verts=12)
    for hz in (0.12, 0.28, 0.44):
        add_cyl(parts, mat_iron, (-0.18, 0.0, hz), 0.198, 0.032, verts=12)

    # Slightly smaller second barrel
    add_cyl(parts, mat_wood, (0.20, -0.10, 0.24), 0.16, 0.48, verts=12)
    for hz in (0.10, 0.36):
        add_cyl(parts, mat_iron, (0.20, -0.10, hz), 0.168, 0.028, verts=12)

    # Rustic market crate tucked beside barrels
    add_cube(parts, mat_crate, (0.12, 0.22, 0.17), (0.34, 0.30, 0.34), rot=(0.0, 0.0, 0.28))

    finalize_and_export(parts, "market_barrels.glb", ground_z=True, uv_scale=1.2)


if __name__ == "__main__":
    build_realistic_guard()
    build_realistic_townsfolk("townsfolk_torch.glb", "torch")
    build_realistic_townsfolk("townsfolk_pitchfork.glb", "pitchfork")
    build_town_well()
    build_pillory_trap()
    build_street_lantern()
    build_market_barrels()
