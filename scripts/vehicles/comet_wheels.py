"""
Detailed 36-segment functional wheels, front steering pivots, ventilated brake discs,
and non-clipping stationary performance brake calipers for T-60 Comet v2.
"""

import math
import bpy
import bmesh
from mathutils import Vector, Matrix
from comet_body import FRONT_AXLE_X, REAR_AXLE_X, WHEEL_Z, finish_mesh

WHEEL_RADIUS = 0.351  # Exact flush ground contact at Z = 0.000
TRACK_HALF = 0.918    # 1.836 m track width


def _revolve_profile_around_y(bm, profile_ry, segs=36, mat_idx=0):
    rings = []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        ring = [bm.verts.new((r * ca, y, r * sa)) for (r, y) in profile_ry]
        rings.append(ring)
    m = len(profile_ry)
    for i in range(segs):
        ra = rings[i]
        rb = rings[(i + 1) % segs]
        for j in range(m):
            jn = (j + 1) % m
            try:
                f = bm.faces.new((ra[j], rb[j], rb[jn], ra[jn]))
                f.material_index = mat_idx
            except ValueError:
                pass


def _build_single_wheel_mesh(name, side, width, mats, parent, col):
    """
    Build one wheel centered at local (0, 0, 0) with exact outer radius 0.351 m.
    Streamlined to 3 material slots (3 draw calls/wheel):
      0 = Comet_Rubber (tyre + dark center cap)
      1 = Comet_Alloy (outer lip, concave barrel, 5-twin sculpted spokes, hub, lug nuts)
      2 = Comet_BrakeDisc (ventilated rotor cleanly recessed behind spokes!)
    """
    bm = bmesh.new()
    hw = width * 0.5
    R = WHEEL_RADIUS
    r_rim = 0.258

    # 1. Silky 32-segment Rounded Tyre Profile with dual tread grooves (exact max R = 0.351!)
    tyre_profile = [
        (r_rim, -hw * 0.90),
        (0.308, -hw * 1.00),
        (0.340, -hw * 0.96),
        (R, -hw * 0.80),
        (R, -hw * 0.32),
        (R - 0.005, -hw * 0.25),
        (R, -hw * 0.18),
        (R, hw * 0.18),
        (R - 0.005, hw * 0.25),
        (R, hw * 0.32),
        (R, hw * 0.80),
        (0.340, hw * 0.96),
        (0.308, hw * 1.00),
        (r_rim, hw * 0.90),
    ]
    _revolve_profile_around_y(bm, tyre_profile, segs=32, mat_idx=0)

    # 2. Outer Alloy Rim Lip + Deep Concave Barrel
    out_sign = side
    rim_profile = [
        (r_rim + 0.003, out_sign * hw * 0.88),
        (r_rim + 0.003, out_sign * hw * 0.97),
        (r_rim - 0.015, out_sign * hw * 0.97),
        (r_rim - 0.018, out_sign * hw * 0.72),
        (r_rim - 0.024, -out_sign * hw * 0.82),
        (r_rim - 0.002, -out_sign * hw * 0.86),
        (r_rim - 0.002, out_sign * hw * 0.86),
    ]
    _revolve_profile_around_y(bm, rim_profile, segs=28, mat_idx=1)

    # 3. Sculpted Concave Split 5-Twin-Spoke Alloy Rim (sits cleanly IN FRONT of brake caliper!)
    hub_y = out_sign * hw * 0.56
    rim_spoke_y = out_sign * hw * 0.82
    for pair in range(5):
        base_a = 2.0 * math.pi * pair / 5.0
        for sgn in (-1, 1):
            a_hub = base_a + sgn * 0.14
            a_rim = base_a + sgn * 0.24
            p0 = Vector((0.068 * math.cos(a_hub), hub_y, 0.068 * math.sin(a_hub)))
            p1 = Vector(((r_rim - 0.012) * math.cos(a_rim), rim_spoke_y, (r_rim - 0.012) * math.sin(a_rim)))
            d = p1 - p0
            mid = (p0 + p1) * 0.5
            tang = d.normalized()
            ax_n = Vector((0.0, out_sign, 0.0))
            side_n = tang.cross(ax_n).normalized()
            ax_n = side_n.cross(tang).normalized()
            rot_m = Matrix((
                (tang.x, side_n.x, ax_n.x, 0.0),
                (tang.y, side_n.y, ax_n.y, 0.0),
                (tang.z, side_n.z, ax_n.z, 0.0),
                (0.0, 0.0, 0.0, 1.0),
            ))
            scale_m = Matrix.Diagonal((d.length + 0.008, 0.018, 0.020, 1.0))
            ret = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(mid) @ rot_m @ scale_m)
            for f in {f for v in ret["verts"] for f in v.link_faces}:
                f.material_index = 1

    # 4. Central Hub Boss + Dark Center Cap + 5 Lug Nuts
    hub_mat = Matrix.Translation((0.0, hub_y, 0.0)) @ Matrix.Rotation(math.pi * 0.5, 4, "X")
    ret_h = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=20, radius1=0.078, radius2=0.068, depth=0.044, matrix=hub_mat)
    for f in {f for v in ret_h["verts"] for f in v.link_faces}:
        f.material_index = 1

    cap_mat = Matrix.Translation((0.0, hub_y + out_sign * 0.024, 0.0)) @ Matrix.Rotation(math.pi * 0.5, 4, "X")
    ret_c = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.036, radius2=0.036, depth=0.012, matrix=cap_mat)
    for f in {f for v in ret_c["verts"] for f in v.link_faces}:
        f.material_index = 0

    for i in range(5):
        a = 2.0 * math.pi * i / 5.0
        lmat = Matrix.Translation((0.052 * math.cos(a), hub_y + out_sign * 0.022, 0.052 * math.sin(a))) @ Matrix.Rotation(math.pi * 0.5, 4, "X")
        ret_l = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=0.0085, radius2=0.0085, depth=0.015, matrix=lmat)
        for f in {f for v in ret_l["verts"] for f in v.link_faces}:
            f.material_index = 1

    # 5. Ventilated Metallic Brake Disc (recessed cleanly behind spokes & caliper clearance!)
    disc_y = out_sign * hw * 0.02
    disc_mat = Matrix.Translation((0.0, disc_y, 0.0)) @ Matrix.Rotation(math.pi * 0.5, 4, "X")
    ret_d = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=26, radius1=0.186, radius2=0.186, depth=0.022, matrix=disc_mat)
    for f in {f for v in ret_d["verts"] for f in v.link_faces}:
        f.material_index = 2

    return finish_mesh(
        name,
        bm,
        [mats["Comet_Rubber"], mats["Comet_Alloy"], mats["Comet_BrakeDisc"]],
        parent=parent,
        smooth_angle=44.0,
        collection=col,
    )


def _add_caliper_bm(bm, side, is_front, width, loc_offset=(0.0, 0.0, 0.0)):
    """Add sculpted racing caliper straddling the brake disc cleanly BEHIND the spinning spokes."""
    out_sign = side
    disc_y = out_sign * width * 0.02
    cx = (0.146 if is_front else -0.146) + loc_offset[0]
    cy = disc_y + out_sign * 0.012 + loc_offset[1]  # Cleanly behind spoke plane (hub_y = 0.56*hw)!
    cz = 0.032 + loc_offset[2]
    mat = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(0.22 if is_front else -0.22, 4, "Y") @ Matrix.Diagonal((0.078, 0.064, 0.148, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    edges = list({e for v in ret["verts"] for e in v.link_edges})
    bmesh.ops.bevel(bm, geom=edges, offset=0.014, segments=2, affect="EDGES", clamp_overlap=True)


def build_wheels(comet_root, mats, col):
    """Create Steer_FL/FR, 4 independent rotating Wheel_* nodes, and stationary brake calipers."""
    nodes = {}

    for sname, wname, cname, side in (
        ("Steer_FL", "Wheel_FL", "BrakeCaliper_FL", -1),
        ("Steer_FR", "Wheel_FR", "BrakeCaliper_FR", 1),
    ):
        steer = bpy.data.objects.new(sname, None)
        steer.empty_display_type = "ARROWS"
        steer.empty_display_size = 0.22
        steer.location = (FRONT_AXLE_X, side * TRACK_HALF, WHEEL_Z)
        col.objects.link(steer)
        steer.parent = comet_root

        wheel = _build_single_wheel_mesh(wname, side, width=0.215, mats=mats, parent=steer, col=col)
        wheel.location = (0.0, 0.0, 0.0)

        bm_cal = bmesh.new()
        _add_caliper_bm(bm_cal, side, True, 0.215)
        caliper = finish_mesh(cname, bm_cal, mats["Comet_BrakeCaliper"], parent=steer, smooth_angle=35.0, collection=col)

        nodes[sname] = steer
        nodes[wname] = wheel
        nodes[cname] = caliper

    # Rear Left & Rear Right wheels + single combined stationary RearBrakeCalipers mesh (saves 1 draw call!)
    bm_rcal = bmesh.new()
    for wname, side in (("Wheel_RL", -1), ("Wheel_RR", 1)):
        wheel = _build_single_wheel_mesh(wname, side, width=0.232, mats=mats, parent=comet_root, col=col)
        wheel.location = (REAR_AXLE_X, side * TRACK_HALF, WHEEL_Z)
        _add_caliper_bm(bm_rcal, side, False, 0.232, loc_offset=(REAR_AXLE_X, side * TRACK_HALF, WHEEL_Z))
        nodes[wname] = wheel
    nodes["RearBrakeCalipers"] = finish_mesh("RearBrakeCalipers", bm_rcal, mats["Comet_BrakeCaliper"], parent=comet_root, smooth_angle=35.0, collection=col)

    return nodes
