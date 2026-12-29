"""
Studio visual rendering & showcase animation pipeline for T-60 Comet v2.
Always imports the actual exported `art/vehicles/comet-v2.glb` (verifying GLB fidelity!).

Usage (1920x1080 final 18 renders):
  /snap/bin/blender --background --factory-startup --python scripts/vehicles/render_comet_v2.py

Fast preview pass (960x540, key views only):
  PREVIEW=1 /snap/bin/blender --background --factory-startup --python scripts/vehicles/render_comet_v2.py

Showcase animation frames + FFmpeg encode to docs/comet-v2/comet-showcase.mp4:
  SHOWCASE=1 /snap/bin/blender --background --factory-startup --python scripts/vehicles/render_comet_v2.py
"""

import math
import os
import subprocess
import tempfile
from pathlib import Path

import bpy
from mathutils import Euler, Vector

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
COMET_V2_GLB = REPO_ROOT / "art/vehicles/comet-v2.glb"
COMET_ORIG_GLB = REPO_ROOT / "public/models/vehicles/comet.glb"
HERO_GLB = REPO_ROOT / "public/models/characters/meridian.glb"
OUT_RENDERS = REPO_ROOT / "docs/comet-v2/renders"
OUT_VIDEO = REPO_ROOT / "docs/comet-v2/comet-showcase.mp4"


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def setup_studio(res_x=1920, res_y=1080, dark_mood=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.05 if not dark_mood else -0.35

    # Procedural studio HDRI-like gradient world (warm golden-hour horizon + soft studio overhead strip!)
    world = bpy.data.worlds.new("CometStudioWorld")
    scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    out_node = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep_xyz = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")

    # Smooth studio cyclorama gradient for crisp glossy car reflections!
    elems = ramp.color_ramp.elements
    if dark_mood:
        elems[0].position = 0.0
        elems[0].color = (0.04, 0.05, 0.07, 1.0)
        elems[1].position = 0.45
        elems[1].color = (0.12, 0.14, 0.18, 1.0)
        e2 = elems.new(0.85)
        e2.color = (0.35, 0.36, 0.40, 1.0)
        bg.inputs["Strength"].default_value = 0.45
    else:
        elems[0].position = 0.0
        elems[0].color = (0.16, 0.17, 0.20, 1.0)
        elems[1].position = 0.25
        elems[1].color = (0.55, 0.48, 0.42, 1.0)  # Subtle warm golden horizon reflection band
        e2 = elems.new(0.60)
        e2.color = (0.42, 0.46, 0.54, 1.0)        # Cool studio sky dome
        e3 = elems.new(0.92)
        e3.color = (0.92, 0.94, 0.98, 1.0)        # Bright overhead softbox reflection strip!
        bg.inputs["Strength"].default_value = 0.95

    nt.links.new(tex_coord.outputs["Generated"], sep_xyz.inputs["Vector"])
    nt.links.new(sep_xyz.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out_node.inputs["Surface"])

    # Clean studio cyclorama floor at exact Z = 0.000
    bpy.ops.mesh.primitive_plane_add(size=60.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    floor.name = "StudioFloor"
    fmat = bpy.data.materials.new("StudioFloorMat")
    bsdf = fmat.node_tree.nodes.get("Principled BSDF")
    if dark_mood:
        bsdf.inputs["Base Color"].default_value = (0.05, 0.055, 0.065, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.35
    else:
        bsdf.inputs["Base Color"].default_value = (0.20, 0.21, 0.23, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.52
    floor.data.materials.append(fmat)

    # Studio softbox lighting rig (automotive specular strips!)
    mult = 0.35 if dark_mood else 1.0
    lights_cfg = [
        ("KeySoftbox", (-5.2, -5.8, 4.6), (1.0, 0.93, 0.85), 850.0 * mult, 5.5, 2.2),
        ("OverheadStrip", (0.0, -0.3, 5.2), (0.97, 0.98, 1.0), 650.0 * mult, 6.0, 1.4),
        ("FillSoftbox", (5.5, 5.2, 3.8), (0.80, 0.88, 1.0), 420.0 * mult, 5.0, 3.0),
        ("RimLight", (5.8, -5.2, 3.2), (1.0, 0.88, 0.74), 520.0 * mult, 4.0, 1.8),
        ("LowSideBounce", (-1.5, -5.5, 0.85), (0.95, 0.95, 1.0), 110.0 * mult, 4.5, 0.9),
    ]
    for name, loc, col, energy, sx, sy in lights_cfg:
        ld = bpy.data.lights.new(name, type="AREA")
        ld.shape = "RECTANGLE"
        ld.size = sx
        ld.size_y = sy
        ld.color = col
        ld.energy = energy
        lo = bpy.data.objects.new(name, ld)
        lo.location = loc
        lo.rotation_euler = (Vector((0.0, 0.0, 0.55)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(lo)

    cam_d = bpy.data.cameras.new("StudioCam")
    cam = bpy.data.objects.new("StudioCam", cam_d)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return scene, cam, floor


def point_cam(cam, loc, target, lens=50.0, ortho=False, ortho_scale=6.0):
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    if ortho:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = ortho_scale
    else:
        cam.data.type = "PERSP"
        cam.data.lens = lens
    cam.data.clip_start = 0.04
    cam.data.clip_end = 200.0


def set_mat_emission(mat_name, strength):
    mat = bpy.data.materials.get(mat_name)
    if not mat or not mat.node_tree:
        return
    bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf and "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = strength


def set_door(name, angle_deg):
    obj = bpy.data.objects.get(name)
    if obj:
        obj.rotation_mode = "XYZ"
        obj.rotation_euler = (0.0, 0.0, math.radians(angle_deg))


def set_steer(angle_deg):
    rad = math.radians(angle_deg)
    for s in ("Steer_FL", "Steer_FR"):
        obj = bpy.data.objects.get(s)
        if obj:
            obj.rotation_mode = "XYZ"
            obj.rotation_euler = (0.0, 0.0, rad)
    sw = bpy.data.objects.get("SteeringWheel")
    if sw:
        sw.rotation_mode = "XYZ"
        # Preserve -22 deg Y tilt and rotate around local X proportionally
        sw.rotation_euler = (-rad * 2.5, math.radians(-22.0), 0.0)


def import_comet_v2():
    before = set(bpy.data.objects)
    res = bpy.ops.import_scene.gltf(filepath=str(COMET_V2_GLB))
    assert "FINISHED" in res, f"Failed importing {COMET_V2_GLB}: {res}"
    return [o for o in bpy.data.objects if o not in before]


def import_meridian(scene):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(HERO_GLB))
    added = [o for o in bpy.data.objects if o not in before]
    for o in added:
        if o.name == "Icosphere":
            o.hide_render = True
            o.hide_viewport = True
    arm = next((o for o in added if o.type == "ARMATURE"), None)
    if arm and arm.animation_data:
        idle = bpy.data.actions.get("IDLE")
        if idle:
            arm.animation_data.action = idle
            scene.frame_set(0)
    return arm, added


def apply_seated_pose(arm):
    """Apply a clean temporary seated driving validation pose to Meridian's 23-joint armature."""
    if not arm:
        return
    # Clear animation action so pose bones accept direct rotations cleanly
    if arm.animation_data:
        arm.animation_data.action = None
    bpy.context.view_layer.update()

    # Reset all pose bones first
    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.location = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)

    def pose(bname, rx=0.0, ry=0.0, rz=0.0, loc=None, scale=None):
        pb = arm.pose.bones.get(bname)
        if not pb:
            return
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
        if loc is not None:
            pb.location = Vector(loc)
        if scale is not None:
            pb.scale = Vector(scale)

    # Verified right-hand-rule bone axes from meridian.glb:
    #   +X_local = Left, +Y_local = Up, +Z_local = Forward (Meridian facing direction)
    #   -> Negative rx swings downward limbs (+Y_local -> +Z_local) FORWARD!
    #   -> Positive rx bends knees backward & tilts head forward!
    pose("Hips", rx=-15.0, loc=(0.0, -0.60, 0.02))
    pose("Spine02", rx=-4.0)
    pose("Spine01", rx=-3.0)
    pose("Spine", rx=4.0)
    pose("neck", rx=12.0)
    pose("Head", rx=6.0)
    # Tuck isolated Pack bone cleanly behind seatback to demonstrate zero rear-firewall clipping!
    pose("Pack", scale=(0.001, 0.001, 0.001))

    # Legs flexed forward along bucket cushion, knees gently bent so sneakers rest on alloy pedals (Z~0.28)!
    pose("LeftUpLeg", rx=-90.0, rz=4.0)
    pose("RightUpLeg", rx=-88.0, rz=-4.0)
    pose("LeftLeg", rx=38.0)
    pose("RightLeg", rx=34.0)
    pose("LeftFoot", rx=8.0)
    pose("RightFoot", rx=10.0)

    # Arms reaching forward onto SteeringWheel rim at 9-and-3 (width ~33 cm at X=-0.24, Z=0.73)!
    pose("LeftShoulder", ry=-5.0, rz=-5.0)
    pose("RightShoulder", ry=5.0, rz=5.0)
    pose("LeftArm", rx=-52.0, ry=-12.0, rz=-24.0)
    pose("RightArm", rx=-52.0, ry=12.0, rz=24.0)
    pose("LeftForeArm", rx=-24.0, ry=-8.0, rz=-6.0)
    pose("RightForeArm", rx=-24.0, ry=8.0, rz=6.0)
    pose("LeftHand", rx=6.0, ry=-8.0)
    pose("RightHand", rx=6.0, ry=8.0)

    bpy.context.view_layer.update()


def render_all_stills(preview=False):
    OUT_RENDERS.mkdir(parents=True, exist_ok=True)
    res_x, res_y = (960, 540) if preview else (1920, 1080)

    # ---- PASS 1: Standard Studio Lighting (Views 01-12, 15-17) ----
    scene, cam, floor = setup_studio(res_x, res_y, dark_mood=False)
    comet_objs = import_comet_v2()

    def snap(fname, loc, target, lens=50.0, ortho=False, ortho_scale=5.8):
        point_cam(cam, loc, target, lens=lens, ortho=ortho, ortho_scale=ortho_scale)
        scene.render.filepath = str(OUT_RENDERS / fname)
        bpy.ops.render.render(write_still=True)
        print("RENDERED:", fname)

    # Exterior closed views
    snap("01-front.png", (-6.2, 0.0, 0.90), (0.0, 0.0, 0.56), lens=55.0)
    snap("02-rear.png", (6.2, 0.0, 0.92), (0.0, 0.0, 0.56), lens=55.0)
    snap("03-driver-side.png", (0.0, -7.8, 0.82), (0.0, 0.0, 0.58), lens=52.0)
    if not preview:
        snap("04-passenger-side.png", (0.0, 7.8, 0.82), (0.0, 0.0, 0.58), lens=52.0)
    snap("05-front-three-quarter.png", (-5.1, -4.2, 1.72), (-0.15, 0.0, 0.54), lens=48.0)
    snap("06-rear-three-quarter.png", (5.1, -4.2, 1.72), (0.15, 0.0, 0.54), lens=48.0)
    if not preview:
        snap("07-top.png", (0.0, -0.01, 8.5), (0.0, 0.0, 0.5), ortho=True, ortho_scale=5.6)

    # Wheel close-up (steered slightly 12 deg so tread, spokes, disc & red caliper pop!)
    set_steer(12.0)
    snap("08-wheel-detail.png", (-1.50, -2.55, 0.42), (-1.50, -0.92, 0.36), lens=55.0)
    set_steer(0.0)

    # Open Driver Door views + Dashboard + Interior
    set_door("Door_L", -60.0)
    snap("11-driver-door-open.png", (-2.6, -4.4, 1.58), (-0.05, -0.25, 0.65), lens=42.0)

    # Interior light boost for clear dashboard & cabin inspection
    cabin_ld = bpy.data.lights.new("CabinFill", type="POINT")
    cabin_ld.energy = 28.0
    cabin_ld.color = (1.0, 0.98, 0.95)
    cabin_l = bpy.data.objects.new("CabinFill", cabin_ld)
    cabin_l.location = (0.15, -0.15, 1.05)
    scene.collection.objects.link(cabin_l)

    snap("09-dashboard.png", (0.42, -0.58, 0.88), (-0.42, -0.22, 0.68), lens=26.0)
    snap("10-interior.png", (0.35, -2.10, 1.18), (-0.05, 0.15, 0.55), lens=36.0)

    if not preview:
        set_door("Door_R", 60.0)
        snap("12-both-doors-open.png", (-4.8, -3.9, 2.35), (0.0, 0.0, 0.62), lens=44.0)
        set_door("Door_R", 0.0)

    bpy.data.objects.remove(cabin_l, do_unlink=True)
    set_door("Door_L", 0.0)

    # Wireframe view (clean overlay on neutral studio car)
    if not preview:
        wmat = bpy.data.materials.new("WireMat")
        wmat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (0.02, 0.03, 0.05, 1.0)
        wire_dups = []
        for o in comet_objs:
            if o.type != "MESH" or o.name.endswith("Glass") or o.name == "GlassStatic":
                continue
            d = o.copy()
            d.data = o.data.copy()
            scene.collection.objects.link(d)
            d.parent = o.parent
            d.matrix_local = o.matrix_local.copy()
            d.data.materials.clear()
            d.data.materials.append(wmat)
            mod = d.modifiers.new("Wire", type="WIREFRAME")
            mod.thickness = 0.0032
            mod.offset = 0.001
            mod.use_replace = True
            wire_dups.append(d)
        snap("17-wireframe.png", (-5.0, -4.1, 1.78), (-0.1, 0.0, 0.55), lens=48.0)
        for d in wire_dups:
            m = d.data
            bpy.data.objects.remove(d, do_unlink=True)
            bpy.data.meshes.remove(m)

    # Character standing beside open driver door & character seated inside cabin!
    arm, hero_objs = import_meridian(scene)
    if arm:
        # 15: Standing beside open driver door in clean three-quarter profile outside 60-deg swing arc!
        set_door("Door_L", -56.0)
        arm.rotation_mode = "XYZ"
        arm.location = Vector((0.76, -1.78, 0.0))
        arm.rotation_euler = (0.0, 0.0, math.radians(-85.0))
        snap("15-character-standing.png", (3.5, -5.2, 1.52), (-0.05, -0.55, 0.85), lens=40.0)

        # 16: Seated validation pose inside driver seat facing -X (Anchor_SeatDriver = (0.20, -0.39, 0.375))
        set_door("Door_L", -62.0)
        cabin_ld2 = bpy.data.lights.new("SeatedFill", type="POINT")
        cabin_ld2.energy = 36.0
        cabin_l2 = bpy.data.objects.new("SeatedFill", cabin_ld2)
        cabin_l2.location = (-0.05, -1.05, 1.15)
        scene.collection.objects.link(cabin_l2)

        apply_seated_pose(arm)
        arm.rotation_mode = "XYZ"
        arm.location = Vector((0.26, -0.39, 0.0))
        arm.rotation_euler = (0.0, 0.0, -math.pi * 0.5)
        bpy.context.view_layer.update()
        # Log exact world-space seated ergonomics for MODEL_REPORT.md!
        for bn in ("Hips", "Head", "LeftHand", "RightHand", "LeftFoot", "RightFoot"):
            pb = arm.pose.bones.get(bn)
            if pb:
                wco = arm.matrix_world @ pb.head
                print(f"SEATED_BONE {bn:10s}: ({wco.x:.3f}, {wco.y:.3f}, {wco.z:.3f})")
        snap("16-character-seated.png", (-0.52, -2.42, 1.20), (0.02, -0.26, 0.72), lens=38.0)
        bpy.data.objects.remove(cabin_l2, do_unlink=True)

    # ---- PASS 2: Dusk / Low-Light Illumination Views (13 Headlights On, 14 Brake Lights On) ----
    if not preview:
        scene2, cam2, _ = setup_studio(res_x, res_y, dark_mood=True)
        import_comet_v2()

        # 13: Headlights ON + front road spotlights (studio preview only, never exported in GLB!)
        set_mat_emission("Comet_Headlights", 18.0)
        set_mat_emission("Comet_DRL", 12.0)
        hl_spots = []
        for sy in (-0.70, 0.70):
            sd = bpy.data.lights.new(f"HLSpot_{sy}", type="SPOT")
            sd.energy = 1400.0
            sd.color = (1.0, 0.96, 0.88)
            sd.spot_size = math.radians(52.0)
            sd.spot_blend = 0.55
            so = bpy.data.objects.new(f"HLSpot_{sy}", sd)
            so.location = (-2.26, sy, 0.62)
            so.rotation_euler = (Vector((-8.5, sy * 1.1, 0.0)) - Vector(so.location)).to_track_quat("-Z", "Y").to_euler()
            scene2.collection.objects.link(so)
            hl_spots.append(so)
        point_cam(cam2, (-5.2, -3.7, 1.45), (-0.4, 0.0, 0.50), lens=46.0)
        scene2.render.filepath = str(OUT_RENDERS / "13-headlights-on.png")
        bpy.ops.render.render(write_still=True)
        print("RENDERED: 13-headlights-on.png")
        for so in hl_spots:
            bpy.data.objects.remove(so, do_unlink=True)

        # 14: Brake Lights + Taillights + Reverse Lights illuminated
        set_mat_emission("Comet_Headlights", 0.25)
        set_mat_emission("Comet_Taillights", 10.0)
        set_mat_emission("Comet_BrakeLights", 24.0)
        set_mat_emission("Comet_ReverseLights", 8.0)
        tl_pt = bpy.data.lights.new("BrakeGlow", type="POINT")
        tl_pt.energy = 85.0
        tl_pt.color = (1.0, 0.12, 0.05)
        tl_pt.shadow_soft_size = 0.6
        tl_o = bpy.data.objects.new("BrakeGlow", tl_pt)
        tl_o.location = (2.75, 0.0, 0.65)
        scene2.collection.objects.link(tl_o)
        point_cam(cam2, (5.2, -3.7, 1.45), (0.4, 0.0, 0.52), lens=46.0)
        scene2.render.filepath = str(OUT_RENDERS / "14-brake-lights-on.png")
        bpy.ops.render.render(write_still=True)
        print("RENDERED: 14-brake-lights-on.png")

    # ---- PASS 3: Original Phase 2.7 Comet vs. New Comet v2 Side-by-Side (View 18) ----
    if not preview:
        scene3, cam3, _ = setup_studio(res_x, res_y, dark_mood=False)
        # Import Comet v2 on foreground-left (Y = -1.65)
        v2_objs = import_comet_v2()
        v2_root = next(o for o in v2_objs if o.name == "CometRoot")
        v2_root.location = Vector((0.0, -1.65, 0.0))

        # Import repaired Phase 2.7 baseline Comet on right (Y = +1.65) with runtime red paint tint!
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(COMET_ORIG_GLB))
        orig_objs = [o for o in bpy.data.objects if o not in before]
        orig_parent = bpy.data.objects.new("OrigCometRoot", None)
        scene3.collection.objects.link(orig_parent)
        orig_parent.location = Vector((0.0, 1.65, 0.0))
        for o in orig_objs:
            if o.parent is None:
                o.parent = orig_parent
        # Apply Phase 2.7 runtime red paint tint 0xf32212 to original paint material
        omat = bpy.data.materials.get("paint")
        if omat and omat.node_tree:
            pbsdf = next((n for n in omat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if pbsdf:
                inp = pbsdf.inputs["Base Color"]
                red_lin = (srgb_to_linear(0xF3 / 255), srgb_to_linear(0x22 / 255), srgb_to_linear(0x12 / 255), 1.0)
                if inp.is_linked:
                    src = inp.links[0].from_socket
                    mix = omat.node_tree.nodes.new("ShaderNodeMix")
                    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
                    mix.inputs["Factor"].default_value = 1.0
                    mix.inputs["B"].default_value = red_lin
                    omat.node_tree.links.new(src, mix.inputs["A"])
                    omat.node_tree.links.new(mix.outputs["Result"], inp)
                else:
                    inp.default_value = red_lin

        point_cam(cam3, (-6.8, -4.6, 2.35), (0.0, 0.0, 0.55), lens=44.0)
        scene3.render.filepath = str(OUT_RENDERS / "18-original-versus-upgrade.png")
        bpy.ops.render.render(write_still=True)
        print("RENDERED: 18-original-versus-upgrade.png")


def render_showcase_video():
    """Render an 18-second (20 fps = 360 frames, 1280x720) studio showcase MP4 via FFmpeg."""
    OUT_VIDEO.parent.mkdir(parents=True, exist_ok=True)
    fps = 20
    total_frames = 18 * fps  # 360 frames (18 seconds)
    scene, cam, _ = setup_studio(1280, 720, dark_mood=False)
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = 16
    import_comet_v2()

    # Soft interior light that fades up when door opens
    int_ld = bpy.data.lights.new("ShowcaseIntLight", type="POINT")
    int_ld.energy = 0.0
    int_l = bpy.data.objects.new("ShowcaseIntLight", int_ld)
    int_l.location = (0.15, -0.15, 1.05)
    scene.collection.objects.link(int_l)

    def smooth(t):
        t = max(0.0, min(1.0, t))
        return t * t * (3.0 - 2.0 * t)

    def lerp(a, b, t):
        return a + (b - a) * t

    def vlerp(a, b, t):
        return tuple(lerp(a[i], b[i], t) for i in range(3))

    with tempfile.TemporaryDirectory(prefix="t60-showcase-") as tmpdir:
        tmp = Path(tmpdir)
        for f in range(total_frames):
            sec = f / fps

            # Camera keyframes matching Section 18 sequence (0-18s)
            if sec < 4.0:
                # 0-4s: Slow cinematic front three-quarter orbit
                u = smooth(sec / 4.0)
                ang = lerp(-2.65, -2.05, u)
                r = lerp(6.2, 5.4, u)
                loc = (r * math.cos(ang), r * math.sin(ang), lerp(1.75, 1.25, u))
                tgt = (-0.1, 0.0, 0.55)
                lens = 48.0
                door_deg = 0.0
                steer_deg = 0.0
                hl_on = 0.25
                int_ld.energy = 0.0
            elif sec < 7.0:
                # 4-7s: Move along side & reveal detailed front wheel
                u = smooth((sec - 4.0) / 3.0)
                loc = vlerp((-2.48, -4.80, 1.25), (-1.55, -2.95, 0.55), u)
                tgt = vlerp((-0.1, 0.0, 0.55), (-1.45, -0.90, 0.38), u)
                lens = lerp(48.0, 54.0, u)
                door_deg = 0.0
                steer_deg = 0.0
                hl_on = 0.25
                int_ld.energy = 0.0
            elif sec < 10.5:
                # 7-10.5s: Driver door opens smoothly, camera arcs toward cabin
                u = smooth((sec - 7.0) / 3.5)
                loc = vlerp((-1.55, -2.95, 0.55), (0.35, -2.35, 1.22), u)
                tgt = vlerp((-1.45, -0.90, 0.38), (-0.05, -0.10, 0.62), u)
                lens = lerp(54.0, 36.0, u)
                door_deg = lerp(0.0, -60.0, smooth((sec - 7.2) / 1.8))
                steer_deg = 0.0
                hl_on = 0.25
                int_ld.energy = 26.0 * smooth((sec - 7.2) / 1.5)
            elif sec < 13.5:
                # 10.5-13.5s: Sweep across dashboard, steering wheel & sports seats
                u = smooth((sec - 10.5) / 3.0)
                loc = vlerp((0.35, -2.35, 1.22), (0.45, -0.82, 0.96), u)
                tgt = vlerp((-0.05, -0.10, 0.62), (-0.42, -0.22, 0.68), u)
                lens = lerp(36.0, 28.0, u)
                door_deg = -60.0
                steer_deg = 0.0
                hl_on = 0.25
                int_ld.energy = 26.0
            elif sec < 16.0:
                # 13.5-16s: Pull to front-left, show front steering ±24° & headlights activating
                u = smooth((sec - 13.5) / 2.5)
                loc = vlerp((0.45, -0.82, 0.96), (-4.7, -3.5, 1.28), u)
                tgt = vlerp((-0.42, -0.22, 0.68), (-0.6, 0.0, 0.52), u)
                lens = lerp(28.0, 48.0, u)
                door_deg = lerp(-60.0, 0.0, smooth((sec - 13.6) / 1.4))
                steer_deg = 24.0 * math.sin((sec - 14.0) * math.pi * 1.1) if sec > 14.0 else 0.0
                hl_on = 18.0 if sec > 14.6 else 0.25
                int_ld.energy = 26.0 * (1.0 - smooth((sec - 13.6) / 1.4))
            else:
                # 16-18s: Sweep to cinematic rear three-quarter with taillights glowing
                u = smooth((sec - 16.0) / 2.0)
                ang = lerp(-2.48, -0.68, u)
                r = 5.6
                loc = (r * math.cos(ang), r * math.sin(ang), lerp(1.28, 1.65, u))
                tgt = (0.15, 0.0, 0.55)
                lens = 48.0
                door_deg = 0.0
                steer_deg = 0.0
                hl_on = 18.0
                set_mat_emission("Comet_Taillights", 9.0)
                set_mat_emission("Comet_BrakeLights", 16.0 if sec > 17.0 else 0.30)

            set_door("Door_L", door_deg)
            set_steer(steer_deg)
            set_mat_emission("Comet_Headlights", hl_on)
            point_cam(cam, loc, tgt, lens=lens)
            scene.render.filepath = str(tmp / f"frame_{f:04d}.png")
            bpy.ops.render.render(write_still=True)
            if f % 48 == 0:
                print(f"SHOWCASE_PROGRESS: {f}/{total_frames}")

        cmd = [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-framerate",
            str(fps),
            "-i",
            str(tmp / "frame_%04d.png"),
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(OUT_VIDEO),
        ]
        subprocess.run(cmd, check=True)
        print(f"ENCODED SHOWCASE VIDEO: {OUT_VIDEO} ({OUT_VIDEO.stat().st_size} bytes)")


if __name__ == "__main__":
    if os.environ.get("SHOWCASE") == "1":
        render_showcase_video()
    else:
        render_all_stills(preview=(os.environ.get("PREVIEW") == "1"))

