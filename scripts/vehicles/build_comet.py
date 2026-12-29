"""
Reproducible Blender 5.3.1 Python generator for the T-60 Comet v2 hero sports coupe.

Usage:
  /snap/bin/blender --background --factory-startup --python scripts/vehicles/build_comet.py

Outputs (never touches production public/models/vehicles/comet.glb!):
  - art/vehicles/comet.blend
  - art/vehicles/comet-v2.glb
"""

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent.parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from comet_materials import create_materials
from comet_body import (
    build_body_paint,
    build_doors,
    build_exterior_trim_and_grille,
    build_lights,
    build_static_glass,
)
from comet_wheels import build_wheels
from comet_interior import build_interior
from comet_anchors import build_anchors


def build_comet_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    col = bpy.data.collections.new("Comet")
    scene.collection.children.link(col)

    mats = create_materials()

    # Root Empty at exact ground center (0, 0, 0)
    comet_root = bpy.data.objects.new("CometRoot", None)
    comet_root.empty_display_type = "PLAIN_AXES"
    comet_root.empty_display_size = 0.5
    col.objects.link(comet_root)

    # ChassisBody sub-root for cosmetic suspension pitch/roll/heave (leaves wheels planted on road!)
    chassis_body = bpy.data.objects.new("ChassisBody", None)
    chassis_body.empty_display_type = "PLAIN_AXES"
    chassis_body.empty_display_size = 0.35
    col.objects.link(chassis_body)
    chassis_body.parent = comet_root

    # Build all vehicle subsystems
    body_paint = build_body_paint(chassis_body, mats, col)
    body_trim = build_exterior_trim_and_grille(chassis_body, mats, col)
    glass_static = build_static_glass(chassis_body, mats, col)
    lights = build_lights(chassis_body, mats, col)
    doors = build_doors(chassis_body, mats, col)
    interior = build_interior(chassis_body, mats, col)
    wheels = build_wheels(comet_root, mats, col)
    anchors = build_anchors(comet_root, chassis_body, doors["Door_L"], col)

    # Ensure depsgraph is current for exact world-space measurements
    bpy.context.view_layer.update()

    return {
        "root": comet_root,
        "chassis": chassis_body,
        "body_paint": body_paint,
        "body_trim": body_trim,
        "glass_static": glass_static,
        "lights": lights,
        "doors": doors,
        "interior": interior,
        "wheels": wheels,
        "anchors": anchors,
        "materials": mats,
    }


def compute_stats():
    total_verts = 0
    total_tris = 0
    draw_calls = 0
    nan_verts = 0
    bmin = [math.inf, math.inf, math.inf]
    bmax = [-math.inf, -math.inf, -math.inf]
    body_bmin = [math.inf, math.inf, math.inf]
    body_bmax = [-math.inf, -math.inf, -math.inf]
    mesh_list = []

    bpy.context.view_layer.update()
    for obj in sorted(bpy.data.objects, key=lambda o: o.name):
        if obj.type != "MESH":
            continue
        mesh = obj.data
        verts = len(mesh.vertices)
        tris = sum(len(p.vertices) - 2 for p in mesh.polygons)
        slots = max(1, len({p.material_index for p in mesh.polygons}))
        total_verts += verts
        total_tris += tris
        draw_calls += slots
        mw = obj.matrix_world
        omin = [math.inf, math.inf, math.inf]
        omax = [-math.inf, -math.inf, -math.inf]
        for v in mesh.vertices:
            co = mw @ v.co
            if any(math.isnan(c) or math.isinf(c) for c in co):
                nan_verts += 1
                continue
            for a in range(3):
                omin[a] = min(omin[a], co[a])
                omax[a] = max(omax[a], co[a])
                bmin[a] = min(bmin[a], co[a])
                bmax[a] = max(bmax[a], co[a])
                if obj.name == "BodyPaint":
                    body_bmin[a] = min(body_bmin[a], co[a])
                    body_bmax[a] = max(body_bmax[a], co[a])
        mesh_list.append({
            "name": obj.name,
            "parent": obj.parent.name if obj.parent else None,
            "verts": verts,
            "tris": tris,
            "materialSlots": slots,
            "materials": [m.name for m in mesh.materials],
            "threeMin": [round(omin[0], 4), round(omin[2], 4), round(-omax[1], 4)],
            "threeMax": [round(omax[0], 4), round(omax[2], 4), round(-omin[1], 4)],
        })

    return {
        "totalMeshes": len(mesh_list),
        "totalObjects": len(bpy.data.objects),
        "totalMaterials": len(bpy.data.materials),
        "totalVertices": total_verts,
        "totalTriangles": total_tris,
        "estimatedDrawCalls": draw_calls,
        "nanVerts": nan_verts,
        "overallThreeMin": [round(bmin[0], 4), round(bmin[2], 4), round(-bmax[1], 4)],
        "overallThreeMax": [round(bmax[0], 4), round(bmax[2], 4), round(-bmin[1], 4)],
        "overallThreeSize": [
            round(bmax[0] - bmin[0], 4),
            round(bmax[2] - bmin[2], 4),
            round(bmax[1] - bmin[1], 4),
        ],
        "bodyOnlyThreeSize": [
            round(body_bmax[0] - body_bmin[0], 4),
            round(body_bmax[2] - body_bmin[2], 4),
            round(body_bmax[1] - body_bmin[1], 4),
        ],
        "meshes": mesh_list,
    }


def main():
    out_dir = REPO_ROOT / "art/vehicles"
    out_dir.mkdir(parents=True, exist_ok=True)
    blend_path = out_dir / "comet.blend"
    glb_path = out_dir / "comet-v2.glb"

    build_comet_scene()
    stats = compute_stats()
    assert stats["nanVerts"] == 0, f"Detected {stats['nanVerts']} NaN/Inf vertices!"

    # Save clean editable Blender source (no cameras, no lights, no ground plane, no character!)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    backup_blend = out_dir / "comet.blend1"
    if backup_blend.exists():
        backup_blend.unlink()

    # Export clean glTF 2.0 binary (.glb) compatible with bare Three.js GLTFLoader (no Draco!)
    bpy.ops.export_scene.gltf(
        filepath=str(glb_path),
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_draco_mesh_compression_enable=False,
    )

    stats["glbBytes"] = glb_path.stat().st_size
    stats["blendBytes"] = blend_path.stat().st_size
    print("COMET_V2_BUILD_STATS:", json.dumps(stats, indent=2))
    print(f"SAVED BLEND: {blend_path} ({stats['blendBytes']} bytes)")
    print(f"EXPORTED GLB: {glb_path} ({stats['glbBytes']} bytes)")


if __name__ == "__main__":
    main()

