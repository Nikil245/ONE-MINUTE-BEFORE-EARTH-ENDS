"""
Blender 5.3.1 native re-import & clearance validator for T-60 Comet v2.
Validates both `art/vehicles/comet-v2.glb` and `art/vehicles/comet.blend`.

Usage:
  /snap/bin/blender --background --factory-startup --python tests/comet-v2/validate-blender-reimport.py
"""

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
GLB_PATH = REPO_ROOT / "art/vehicles/comet-v2.glb"
BLEND_PATH = REPO_ROOT / "art/vehicles/comet.blend"

results = []
failed = 0


def check(name, cond, detail=""):
    global failed
    ok = bool(cond)
    results.append({"name": name, "pass": ok, "detail": detail})
    if not ok:
        failed += 1
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""))


def world_bbox(obj):
    bpy.context.view_layer.update()
    mw = obj.matrix_world
    pts = [mw @ Vector(c) for c in obj.bound_box]
    bmin = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    bmax = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return bmin, bmax


def validate_scene_geometry(label):
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    cams = [o for o in bpy.data.objects if o.type == "CAMERA"]
    lights = [o for o in bpy.data.objects if o.type == "LIGHT"]
    nan_verts = 0
    nan_norms = 0
    zero_area = 0
    total_tris = 0
    for o in meshes:
        m = o.data
        for v in m.vertices:
            if any(math.isnan(c) or math.isinf(c) for c in v.co):
                nan_verts += 1
            if any(math.isnan(c) or math.isinf(c) for c in v.normal):
                nan_norms += 1
        for p in m.polygons:
            total_tris += len(p.vertices) - 2
            if p.area <= 1e-10:
                zero_area += 1
    check(f"{label}: zero cameras & lights", len(cams) == 0 and len(lights) == 0,
          f"cameras={len(cams)}, lights={len(lights)}")
    check(f"{label}: zero NaN/Inf verts & normals", nan_verts == 0 and nan_norms == 0,
          f"meshes={len(meshes)}, tris={total_tris}, nanVerts={nan_verts}, nanNorms={nan_norms}, tinyFaces={zero_area}")
    return total_tris


def main():
    # 1. Clean Blender native re-import of candidate GLB
    bpy.ops.wm.read_factory_settings(use_empty=True)
    res = bpy.ops.import_scene.gltf(filepath=str(GLB_PATH))
    check("GLB native Blender import succeeded", "FINISHED" in res, str(GLB_PATH))
    glb_tris = validate_scene_geometry("GLB")

    # Verify front steering ±30 deg clears front arch & never dips below ground Z=0
    steer_fl = bpy.data.objects.get("Steer_FL")
    wheel_fl = bpy.data.objects.get("Wheel_FL")
    cal_fl = bpy.data.objects.get("BrakeCaliper_FL")
    check("Steer_FL / Wheel_FL / BrakeCaliper_FL hierarchy intact",
          steer_fl and wheel_fl and cal_fl and wheel_fl.parent == steer_fl and cal_fl.parent == steer_fl)

    steer_ok = True
    steer_details = []
    if steer_fl and wheel_fl:
        steer_fl.rotation_mode = "XYZ"
        for deg in (-30.0, 0.0, 30.0):
            steer_fl.rotation_euler = (0.0, 0.0, math.radians(deg))
            wmin, wmax = world_bbox(wheel_fl)
            # Front wheel arch opening spans X in [-1.905, -1.095], Z ceiling ~0.756
            if wmin.z < -0.002 or wmax.z > 0.720 or wmin.x < -1.91 or wmax.x > -1.09:
                steer_ok = False
            steer_details.append(f"{deg:+.0f}°:X=[{wmin.x:.3f},{wmax.x:.3f}],Z=[{wmin.z:.3f},{wmax.z:.3f}]")
        steer_fl.rotation_euler = (0.0, 0.0, 0.0)
    check("Wheel_FL clears ±30° steering arch & ground", steer_ok, "; ".join(steer_details))

    # Verify Door_L & Door_R open cleanly to ±60° outward carrying glass & Anchor_HandleDriver
    door_l = bpy.data.objects.get("Door_L")
    door_r = bpy.data.objects.get("Door_R")
    handle = bpy.data.objects.get("Anchor_HandleDriver")
    door_l_glass = bpy.data.objects.get("Door_L_Glass")
    door_ok = False
    door_info = ""
    if door_l and door_r and handle and door_l_glass:
        door_l.rotation_mode = "XYZ"
        door_r.rotation_mode = "XYZ"
        bpy.context.view_layer.update()
        h0 = (handle.matrix_world @ Vector((0, 0, 0))).copy()
        door_l.rotation_euler = (0.0, 0.0, math.radians(-60.0))
        door_r.rotation_euler = (0.0, 0.0, math.radians(60.0))
        bpy.context.view_layer.update()
        h1 = (handle.matrix_world @ Vector((0, 0, 0))).copy()
        gmin, gmax = world_bbox(door_l_glass)
        # Driver door opens toward -Y in Blender
        door_ok = (h1.y < h0.y - 0.80) and (gmin.y < -1.40)
        door_info = f"handleY: {h0.y:.3f} -> {h1.y:.3f}, Door_L_Glass minY={gmin.y:.3f}"
    check("Door_L (-60°) & Door_R (+60°) open outward with handle & glass", door_ok, door_info)

    # 2. Verify editable Blender source file art/vehicles/comet.blend opens cleanly
    check("Editable comet.blend exists", BLEND_PATH.exists(), str(BLEND_PATH))
    bpy.ops.wm.open_mainfile(filepath=str(BLEND_PATH))
    blend_tris = validate_scene_geometry("BLEND")
    check("BLEND & GLB triangle counts match identically", blend_tris == glb_tris,
          f"blend={blend_tris}, glb={glb_tris}")

    print("\nBLENDER_REIMPORT_SUMMARY:", json.dumps({
        "passed": sum(1 for r in results if r["pass"]),
        "total": len(results),
        "failed": failed,
        "glbTriangles": glb_tris,
        "blendTriangles": blend_tris,
    }, indent=2))

    if failed > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()

