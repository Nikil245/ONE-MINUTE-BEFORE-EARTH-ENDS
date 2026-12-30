"""Run from the project root with blender -b --factory-startup --python-exit-code 1 -P scripts/validate-vehicles.py."""
from math import isfinite
from pathlib import Path

import bpy

for name, expected, triangles in [
    ("comet", (4.76965, 2.23191, 1.256), 18870),
    ("sedan", (4.571, 2.242, 1.482), 4168),
]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    path = Path("public/models/vehicles", name + ".glb").resolve()
    assert bpy.ops.import_scene.gltf(filepath=str(path)) == {"FINISHED"}
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if name == "comet":
        assert len(meshes) == 24 and path.read_bytes() == Path("art/vehicles/comet-v2.glb").read_bytes()
    else:
        assert {o.name for o in meshes} == {"paint", "trim", "windows", "lights", "details"}
    assert sum(len(o.data.loop_triangles) for o in meshes) == triangles
    points = []
    for obj in meshes:
        mesh = obj.data
        assert mesh.materials and (mesh.materials[0].name == obj.name if name == "sedan" else mesh.materials[0].name.startswith("Comet_"))
        assert all(isfinite(c) for normal in mesh.corner_normals for c in normal.vector)
        for v in mesh.vertices:
            pos = obj.matrix_world @ v.co
            assert all(isfinite(c) for c in (*pos, *v.normal))
            points.append(pos)
    low = [min(axis) for axis in zip(*points)]
    high = [max(axis) for axis in zip(*points)]
    size = [b - a for a, b in zip(low, high)]
    assert all(abs(a - b) < 0.0001 for a, b in zip(size, expected)), size
    # glTF Y-up becomes Blender Z-up. Both front wheels are on the negative X side.
    assert abs(low[2]) < 1e-6
    for axle in (-1.5, 1.48):
        for side in (-1, 1):
            assert any(abs(p.x - axle) < 0.001 and p.y * side > 0.7 and abs(p.z) < 1e-6 for p in points)
    print(name, "Blender", bpy.app.version_string, "OK", triangles, "triangles", size, "ground", low[2])
