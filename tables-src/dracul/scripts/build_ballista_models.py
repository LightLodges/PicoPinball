"""Headless Blender script to build a medieval wall-mounted Guard's Ballista (base + swivel turret)."""
import math
import os
import shutil
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = "/workspace/assets/models"
os.makedirs(OUT_DIR, exist_ok=True)

STONE_SRC = "/workspace/assets/textures/medieval_stone.jpg"
WOOD_SRC = "/workspace/assets/textures/rustic_wood.jpg"
STONE_TMP = "/tmp/medieval_stone.jpg"
WOOD_TMP = "/tmp/rustic_wood.jpg"
if os.path.exists(STONE_SRC):
    shutil.copy2(STONE_SRC, STONE_TMP)
if os.path.exists(WOOD_SRC):
    shutil.copy2(WOOD_SRC, WOOD_TMP)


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


def make_pbr_mat(name: str, color, roughness: float = 0.45, metallic: float = 0.75, emission=None, emission_strength: float = 0.0):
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


def build_base():
    """Stone side-tower bastion mount & iron swivel ring for the Guard's Ballista."""
    reset_scene()
    stone_mat = make_textured_mat("BastionStone", STONE_TMP, roughness=0.86, metallic=0.04, tint=(0.90, 0.84, 0.76))
    iron_mat = make_pbr_mat("WroughtIron", (0.16, 0.17, 0.20), roughness=0.42, metallic=0.86)
    brass_mat = make_pbr_mat("AgedBrass", (0.76, 0.56, 0.22), roughness=0.30, metallic=0.88)

    objs = []

    # Octagonal stone tower plinth
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.48, depth=0.34, location=(0, 0, 0.17))
    plinth = bpy.context.active_object
    plinth.name = "StonePlinth"
    plinth.data.materials.append(stone_mat)
    objs.append(plinth)

    # Lower flared stone collar
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.56, radius2=0.48, depth=0.14, location=(0, 0, 0.07))
    collar = bpy.context.active_object
    collar.name = "StoneCollar"
    collar.data.materials.append(stone_mat)
    objs.append(collar)

    # Wrought-iron swivel bearing ring on top
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.34, minor_radius=0.045, major_segments=16, minor_segments=8, location=(0, 0, 0.35)
    )
    ring = bpy.context.active_object
    ring.name = "SwivelRing"
    ring.data.materials.append(iron_mat)
    objs.append(ring)

    # Central brass pivot axle
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.09, depth=0.18, location=(0, 0, 0.40))
    axle = bpy.context.active_object
    axle.name = "PivotAxle"
    axle.data.materials.append(brass_mat)
    objs.append(axle)

    # Rear stone buttress bracing against the side tower wall (+X in Blender -> +X in glTF)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.38, 0, 0.42))
    buttress = bpy.context.active_object
    buttress.name = "WallButtress"
    buttress.scale = (0.34, 0.62, 0.84)
    buttress.data.materials.append(stone_mat)
    objs.append(buttress)

    # Two decorative stone merlons atop the wall buttress
    for sy in (-0.20, 0.20):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.40, sy, 0.94))
        merlon = bpy.context.active_object
        merlon.name = f"Merlon_{sy:.2f}"
        merlon.scale = (0.28, 0.18, 0.22)
        merlon.data.materials.append(stone_mat)
        objs.append(merlon)

    finalize_and_export(objs, "guard_ballista_base.glb", ground_z=True, uv_scale=1.2)


def build_turret():
    """Articulated medieval siege ballista turret centered at pivot (0,0,0), pointing along -X."""
    reset_scene()
    wood_mat = make_textured_mat("OakStock", WOOD_TMP, roughness=0.62, metallic=0.08, tint=(0.62, 0.42, 0.26))
    iron_mat = make_pbr_mat("ForgedIron", (0.15, 0.16, 0.19), roughness=0.38, metallic=0.88)
    brass_mat = make_pbr_mat("BrassTrim", (0.82, 0.62, 0.24), roughness=0.26, metallic=0.90)
    string_mat = make_pbr_mat("BowString", (0.85, 0.78, 0.62), roughness=0.75, metallic=0.05)
    glow_mat = make_pbr_mat("SightAmber", (1.0, 0.78, 0.28), roughness=0.2, metallic=0.2, emission=(1.0, 0.55, 0.15), emission_strength=2.2)

    objs = []

    # Main carved oak stock beam pointing along -X (muzzle at x = -0.78, tail at x = +0.44)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.18, 0, 0.08))
    stock = bpy.context.active_object
    stock.name = "BallistaStock"
    stock.scale = (1.22, 0.18, 0.14)
    stock.data.materials.append(wood_mat)
    objs.append(stock)

    # Twin iron rail guides flanking the ball trough
    for sy in (-0.11, 0.11):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.22, sy, 0.17))
        rail = bpy.context.active_object
        rail.name = f"GuideRail_{sy:.2f}"
        rail.scale = (1.12, 0.04, 0.08)
        rail.data.materials.append(iron_mat)
        objs.append(rail)

    # Heavy bronze/iron bow mounting yoke near the front (x = -0.58)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.58, 0, 0.12))
    yoke = bpy.context.active_object
    yoke.name = "BowYoke"
    yoke.scale = (0.20, 0.36, 0.20)
    yoke.data.materials.append(iron_mat)
    objs.append(yoke)

    # Curved laminated bow prod arms sweeping back to left (+Y) and right (-Y)
    for side in (-1, 1):
        # Inner torsion arm
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.50, side * 0.36, 0.15))
        arm1 = bpy.context.active_object
        arm1.name = f"BowArmInner_{side}"
        arm1.scale = (0.11, 0.44, 0.09)
        arm1.rotation_euler = (0, 0, side * -0.34)
        arm1.data.materials.append(wood_mat)
        objs.append(arm1)

        # Outer recurve steel tip
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.34, side * 0.68, 0.15))
        arm2 = bpy.context.active_object
        arm2.name = f"BowArmOuter_{side}"
        arm2.scale = (0.08, 0.36, 0.07)
        arm2.rotation_euler = (0, 0, side * -0.68)
        arm2.data.materials.append(iron_mat)
        objs.append(arm2)

        # Brass torsion coil housing
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.075, depth=0.22, location=(-0.58, side * 0.20, 0.14))
        coil = bpy.context.active_object
        coil.name = f"TorsionCoil_{side}"
        coil.data.materials.append(brass_mat)
        objs.append(coil)

        # Glowing amber sight tip on bow end
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.045, location=(-0.22, side * 0.80, 0.16))
        tip = bpy.context.active_object
        tip.name = f"BowTipGlow_{side}"
        tip.data.materials.append(glow_mat)
        objs.append(tip)

        # Drawn bowstring segment from bow tip back to catch at x = +0.18
        p0 = Vector((-0.22, side * 0.80, 0.16))
        p1 = Vector((0.18, 0.0, 0.16))
        mid = (p0 + p1) * 0.5
        diff = p1 - p0
        length = diff.length
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.014, depth=length, location=mid)
        s_obj = bpy.context.active_object
        s_obj.name = f"BowString_{side}"
        s_obj.rotation_euler = (0, math.pi * 0.5, math.atan2(diff.y, diff.x))
        s_obj.data.materials.append(string_mat)
        objs.append(s_obj)

    # Brass windlass crank & ratchet wheel at rear tail (x = +0.36)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.09, depth=0.24, location=(0.36, 0, 0.16))
    windlass = bpy.context.active_object
    windlass.name = "Windlass"
    windlass.rotation_euler = (math.pi * 0.5, 0, 0)
    windlass.data.materials.append(brass_mat)
    objs.append(windlass)

    # Front brass muzzle sight ring
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.08, minor_radius=0.018, major_segments=12, minor_segments=6, location=(-0.76, 0, 0.22)
    )
    sight = bpy.context.active_object
    sight.name = "MuzzleSight"
    sight.rotation_euler = (0, math.pi * 0.5, 0)
    sight.data.materials.append(glow_mat)
    objs.append(sight)

    # Keep pivot at (0,0,0) with bottom resting cleanly at z=0
    finalize_and_export(objs, "guard_ballista_turret.glb", ground_z=True, uv_scale=1.5)


if __name__ == "__main__":
    build_base()
    build_turret()
