"""
Sculpted modern sports-car cabin interior for T-60 Comet v2:
- Smooth contoured curved dashboard & hooded digital instrument cluster (with twin dial rings)
- Center infotainment display, flowing center tunnel/console, gear selector & handbrake
- Two sculpted contoured racing bucket seats (curved multi-station lofts with side bolsters & winged headrests)
- Separate rotatable flat-bottom `SteeringWheel` pivoted cleanly in front of driver seat
- Brushed alloy accelerator & brake pedals, headliner, rear bulkhead, and interior rear-view mirror
"""

import math
import bpy
import bmesh
from mathutils import Vector, Matrix
from comet_body import _add_box_bm, _add_cyl_bm, _quad_strip, finish_mesh, w_roof, z_roof

DRIVER_Y = -0.39  # Blender -Y = Three.js +Z
PASS_Y = 0.39
STEERING_PIVOT = Vector((-0.24, DRIVER_Y, 0.725))
STEERING_TILT = math.radians(-22.0)


def _add_sculpted_seat(bm, seat_y, mat_seat=0, mat_accent=1, mat_trim=2):
    """Build a smoothly contoured automotive racing bucket seat (not boxy slabs!)."""
    # 1. Contoured Seat Cushion Pan (multi-station loft with raised curved thigh bolsters)
    c_xs = [-0.12, -0.02, 0.12, 0.26, 0.36]
    c_rows = []
    for x in c_xs:
        t = (x + 0.12) / 0.48
        z_base = 0.315 - 0.045 * t  # Gently bucketed backward slope!
        row = []
        for u in (-1.0, -0.78, -0.45, 0.0, 0.45, 0.78, 1.0):
            y = seat_y + u * 0.245
            au = abs(u)
            # Smooth raised lateral thigh bolsters + concave center cushion!
            bolster = 0.072 * math.exp(-((au - 0.82) / 0.20) ** 2) * (1.0 - 0.2 * t)
            drop = -0.055 if au > 0.96 else 0.0
            row.append(bm.verts.new((x, y, z_base + bolster + drop)))
        c_rows.append(row)
    for k in range(len(c_rows) - 1):
        _quad_strip(bm, c_rows[k], c_rows[k + 1], mat_idx=mat_seat, flip=True)
    # Under-pan thickness
    _add_box_bm(bm, (0.12, seat_y, 0.262), (0.48, 0.44, 0.065), (0.0, -0.09, 0.0), mat_idx=mat_seat, bevel=0.015)

    # 2. Sculpted Contoured Backrest + Integrated Tapered Headrest (single flowing curve!)
    # Sample s from 0 (base of spine X=0.33, Z=0.30) to 1.0 (top of headrest X=0.58, Z=1.04)
    back_specs = [
        # (x_center, z_center, half_width, bolster_depth, thickness)
        (0.33, 0.31, 0.235, 0.065, 0.095),
        (0.38, 0.44, 0.235, 0.080, 0.095),
        (0.43, 0.58, 0.228, 0.078, 0.090),
        (0.48, 0.72, 0.245, 0.068, 0.088),  # Broad sculpted shoulder wings!
        (0.52, 0.84, 0.175, 0.032, 0.085),  # Tapered neck transition
        (0.55, 0.94, 0.125, 0.018, 0.092),  # Contoured headrest mid
        (0.57, 1.03, 0.102, 0.008, 0.075),  # Rounded headrest crown
    ]
    front_rows = []
    rear_rows = []
    us = (-1.0, -0.78, -0.42, 0.0, 0.42, 0.78, 1.0)
    for (xc, zc, hw, bdep, thick) in back_specs:
        frow, rrow = [], []
        for u in us:
            y = seat_y + u * hw
            au = abs(u)
            # Bolsters curve forward (-X) to cradle driver torso!
            fwd_curve = -bdep * (au ** 1.8) + 0.014 * (1.0 - au * au)
            back_bulge = thick * (1.0 - 0.35 * (au ** 2.2))
            frow.append(bm.verts.new((xc + fwd_curve, y, zc)))
            rrow.append(bm.verts.new((xc + back_bulge, y, zc)))
        front_rows.append(frow)
        rear_rows.append(rrow)

    for k in range(len(front_rows) - 1):
        _quad_strip(bm, front_rows[k], front_rows[k + 1], mat_idx=mat_seat, flip=False)
        _quad_strip(bm, rear_rows[k], rear_rows[k + 1], mat_idx=mat_seat, flip=True)
    # Close left/right edges & top crown of seat back
    _quad_strip(bm, [r[0] for r in front_rows], [r[0] for r in rear_rows], mat_idx=mat_seat, flip=True)
    _quad_strip(bm, [r[-1] for r in front_rows], [r[-1] for r in rear_rows], mat_idx=mat_seat, flip=False)
    _quad_strip(bm, front_rows[-1], rear_rows[-1], mat_idx=mat_seat, flip=True)

    # Subtle red racing accent trim strip on shoulder bolster & headrest badge
    for sgn in (-1, 1):
        _add_cyl_bm(bm, (0.35, seat_y + sgn * 0.19, 0.40), (0.45, seat_y + sgn * 0.20, 0.72), 0.008, 0.008, segs=6, mat_idx=mat_accent)
    _add_box_bm(bm, (0.51, seat_y, 0.855), (0.045, 0.115, 0.040), (0.0, 0.28, 0.0), mat_idx=mat_trim, bevel=0.008)

    # Steel seat mounting rails
    for dy in (-0.15, 0.15):
        _add_box_bm(bm, (0.16, seat_y + dy, 0.222), (0.50, 0.028, 0.032), mat_idx=mat_trim)


def build_interior(chassis_parent, mats, col):
    """Build recessed sculpted cabin interior, curved dashboard, seats, console, pedals & SteeringWheel."""
    # Slots: 0=Comet_Interior, 1=Comet_Dashboard, 2=Comet_InteriorAccent, 3=Comet_Cluster, 4=Comet_Chrome
    bm_cab = bmesh.new()

    # 1. Recessed Cabin Floor Pan, Sloped Toe-Board & Tapered Rear Bulkhead (stays INSIDE quarter glass!)
    _add_box_bm(bm_cab, (-0.08, 0.0, 0.202), (1.62, 1.56, 0.028), mat_idx=0)
    _add_box_bm(bm_cab, (-0.86, 0.0, 0.44), (0.075, 1.54, 0.50), (0.0, -0.35, 0.0), mat_idx=0)
    # Contoured trapezoidal rear bulkhead (wide at cabin floor, tapering neatly inside greenhouse!)
    bh_specs = [
        (0.68, 0.20, 0.72),
        (0.73, 0.50, 0.68),
        (0.78, 0.74, 0.60),
        (0.82, 0.92, 0.50),
    ]
    bh_front, bh_back = [], []
    for (bx, bz, bhw) in bh_specs:
        bh_front.append([bm_cab.verts.new((bx, -bhw, bz)), bm_cab.verts.new((bx, bhw, bz))])
        bh_back.append([bm_cab.verts.new((bx + 0.08, -bhw, bz)), bm_cab.verts.new((bx + 0.08, bhw, bz))])
    for k in range(len(bh_front) - 1):
        _quad_strip(bm_cab, bh_front[k], bh_front[k + 1], mat_idx=0, flip=False)
        _quad_strip(bm_cab, bh_back[k], bh_back[k + 1], mat_idx=0, flip=True)
    _quad_strip(bm_cab, bh_front[-1], bh_back[-1], mat_idx=0, flip=True)
    _quad_strip(bm_cab, [r[0] for r in bh_front], [r[0] for r in bh_back], mat_idx=0, flip=True)
    _quad_strip(bm_cab, [r[1] for r in bh_front], [r[1] for r in bh_back], mat_idx=0, flip=False)

    for side in (-1, 1):
        _add_box_bm(bm_cab, (-0.86, side * 0.77, 0.46), (0.34, 0.04, 0.52), mat_idx=0)

    # 2. Flowing Sculpted Center Console Tunnel (meets infotainment cleanly with ZERO overlap!)
    _add_box_bm(bm_cab, (0.08, 0.0, 0.345), (1.38, 0.245, 0.25), mat_idx=1, bevel=0.032)
    _add_box_bm(bm_cab, (-0.34, 0.0, 0.485), (0.26, 0.225, 0.20), (0.0, 0.52, 0.0), mat_idx=1, bevel=0.022)
    _add_box_bm(bm_cab, (0.30, 0.0, 0.48), (0.58, 0.20, 0.052), mat_idx=0, bevel=0.018)
    for side in (-1, 1):
        _add_cyl_bm(bm_cab, (-0.30, side * 0.115, 0.465), (0.55, side * 0.115, 0.465), 0.007, 0.007, segs=6, mat_idx=2)

    # Sports Gear Selector & Handbrake Lever
    _add_box_bm(bm_cab, (-0.11, 0.0, 0.485), (0.13, 0.10, 0.040), mat_idx=0, bevel=0.012)
    _add_cyl_bm(bm_cab, (-0.11, 0.0, 0.495), (-0.09, 0.0, 0.605), 0.011, 0.009, segs=10, mat_idx=4)
    knob_mat = Matrix.Translation((-0.09, 0.0, 0.620)) @ Matrix.Diagonal((0.024, 0.024, 0.028, 1.0))
    ret_k = bmesh.ops.create_icosphere(bm_cab, subdivisions=2, radius=1.0, matrix=knob_mat)
    for f in {f for v in ret_k["verts"] for f in v.link_faces}:
        f.material_index = 1

    _add_cyl_bm(bm_cab, (0.07, -0.092, 0.470), (-0.09, -0.092, 0.550), 0.015, 0.017, segs=10, mat_idx=1)
    _add_cyl_bm(bm_cab, (-0.09, -0.092, 0.550), (-0.11, -0.092, 0.560), 0.012, 0.012, segs=8, mat_idx=4)

    # 3. Smoothly Curved Sculpted Wrap-Around Dashboard (lofted curve, NOT stacked rectangles!)
    dash_ys = [-0.77, -0.62, -0.48, -0.39, -0.26, -0.14, 0.0, 0.18, 0.42, 0.64, 0.77]
    dash_rows = []
    # Cross-section around X/Z: front windshield base -> upper brow -> face -> lower knee roll
    for y in dash_ys:
        # Smooth sculpted binnacle hump directly over driver cluster (Y ≈ -0.39)!
        binnacle = 0.072 * math.exp(-((y - DRIVER_Y) / 0.18) ** 2)
        curve_x = -0.045 * (abs(y) / 0.77) ** 1.8  # Gently wraps backward at outer edges!
        pts_xz = [
            (-0.92, 0.735),
            (-0.62 + curve_x * 0.5, 0.785 + binnacle),
            (-0.42 + curve_x, 0.778 + binnacle * 0.92),
            (-0.385 + curve_x, 0.730 + binnacle * 0.35),
            (-0.415 + curve_x, 0.645),
            (-0.56 + curve_x * 0.5, 0.610),
        ]
        dash_rows.append([bm_cab.verts.new((px, y, pz)) for (px, pz) in pts_xz])
    for k in range(len(dash_rows) - 1):
        _quad_strip(bm_cab, dash_rows[k], dash_rows[k + 1], mat_idx=1, flip=True)
    # Close left & right ends of dashboard cleanly
    try:
        bm_cab.faces.new(tuple(dash_rows[0]))
        bm_cab.faces.new(tuple(reversed(dash_rows[-1])))
    except ValueError:
        pass

    # Subtle red horizontal accent blade along passenger dashboard
    _add_cyl_bm(bm_cab, (-0.390, 0.14, 0.718), (-0.425, 0.68, 0.718), 0.008, 0.008, segs=6, mat_idx=2)

    # Recessed Glowing Digital Instrument Cluster + Twin Sports Dial Bezels (tucked cleanly under hood!)
    _add_box_bm(bm_cab, (-0.432, DRIVER_Y, 0.782), (0.016, 0.255, 0.078), (0.0, -0.16, 0.0), mat_idx=0, bevel=0.005)
    _add_box_bm(bm_cab, (-0.422, DRIVER_Y, 0.782), (0.008, 0.235, 0.064), (0.0, -0.16, 0.0), mat_idx=3)
    for dy in (-0.068, 0.068):
        _add_cyl_bm(bm_cab, (-0.418, DRIVER_Y + dy, 0.782), (-0.408, DRIVER_Y + dy, 0.782), 0.030, 0.030, segs=18, mat_idx=4, cap_ends=False)
        # Red tachometer/speedometer gauge needle
        _add_cyl_bm(bm_cab, (-0.414, DRIVER_Y + dy, 0.782), (-0.414, DRIVER_Y + dy + 0.018, 0.798), 0.003, 0.002, segs=6, mat_idx=2)

    # Center Infotainment Display Bezel (raised cleanly above center console tunnel!)
    _add_box_bm(bm_cab, (-0.386, 0.0, 0.708), (0.022, 0.225, 0.132), (0.0, -0.22, 0.0), mat_idx=0, bevel=0.008)
    _add_box_bm(bm_cab, (-0.373, 0.0, 0.710), (0.008, 0.200, 0.110), (0.0, -0.22, 0.0), mat_idx=3)

    # Twin Circular Chrome-Ringed Side Air Vents
    for vy in (-0.67, 0.67):
        vx = -0.435
        _add_cyl_bm(bm_cab, (vx - 0.02, vy, 0.72), (vx + 0.018, vy, 0.72), 0.040, 0.040, segs=16, mat_idx=4)
        _add_cyl_bm(bm_cab, (vx - 0.01, vy, 0.72), (vx + 0.022, vy, 0.72), 0.031, 0.031, segs=14, mat_idx=0)

    # Steering Column Shroud
    _add_cyl_bm(bm_cab, STEERING_PIVOT + Vector((-0.34, 0.0, 0.09)), STEERING_PIVOT + Vector((-0.03, 0.0, 0.01)), 0.044, 0.036, segs=14, mat_idx=1)

    # Brushed Alloy Driver Pedals (brake & accelerator)
    _add_cyl_bm(bm_cab, (-0.78, DRIVER_Y + 0.05, 0.48), (-0.67, DRIVER_Y + 0.05, 0.32), 0.008, 0.008, segs=8, mat_idx=0)
    _add_box_bm(bm_cab, (-0.665, DRIVER_Y + 0.05, 0.31), (0.014, 0.085, 0.065), (0.0, -0.45, 0.0), mat_idx=4, bevel=0.003)
    _add_cyl_bm(bm_cab, (-0.79, DRIVER_Y + 0.16, 0.47), (-0.70, DRIVER_Y + 0.16, 0.31), 0.008, 0.008, segs=8, mat_idx=0)
    _add_box_bm(bm_cab, (-0.695, DRIVER_Y + 0.16, 0.30), (0.013, 0.052, 0.112), (0.0, -0.42, 0.0), mat_idx=4, bevel=0.003)

    # Interior Roof Headliner
    hl_xs = [-0.34, 0.08, 0.54]
    hl_rows = []
    for x in hl_xs:
        wr = w_roof(x) - 0.038
        zr = z_roof(x) - 0.038
        hl_rows.append([bm_cab.verts.new((x, u * wr, zr - 0.025 * u * u)) for u in (-1.0, -0.35, 0.35, 1.0)])
    for k in range(len(hl_rows) - 1):
        _quad_strip(bm_cab, hl_rows[k], hl_rows[k + 1], mat_idx=0, flip=False)

    # Interior Rear-View Mirror
    _add_cyl_bm(bm_cab, (-0.39, 0.0, 1.158), (-0.37, 0.0, 1.080), 0.009, 0.009, segs=8, mat_idx=0)
    _add_box_bm(bm_cab, (-0.365, 0.0, 1.065), (0.025, 0.20, 0.050), mat_idx=0, bevel=0.009)
    _add_box_bm(bm_cab, (-0.351, 0.0, 1.065), (0.005, 0.18, 0.040), mat_idx=4)

    cabin_obj = finish_mesh(
        "CabinInterior",
        bm_cab,
        [
            mats["Comet_Interior"],
            mats["Comet_Dashboard"],
            mats["Comet_InteriorAccent"],
            mats["Comet_Cluster"],
            mats["Comet_Chrome"],
        ],
        parent=chassis_parent,
        smooth_angle=52.0,
        collection=col,
    )

    # ---- 2. Two Sculpted Racing Bucket Seats (`Seats`) ----
    bm_seats = bmesh.new()
    _add_sculpted_seat(bm_seats, DRIVER_Y, mat_seat=0, mat_accent=1, mat_trim=2)
    _add_sculpted_seat(bm_seats, PASS_Y, mat_seat=0, mat_accent=1, mat_trim=2)
    seats_obj = finish_mesh(
        "Seats",
        bm_seats,
        [mats["Comet_Seat"], mats["Comet_InteriorAccent"], mats["Comet_ExteriorTrim"]],
        parent=chassis_parent,
        smooth_angle=62.0,
        collection=col,
    )

    # ---- 3. Separate Rotatable Flat-Bottom Sports Steering Wheel (`SteeringWheel`) ----
    bm_sw = bmesh.new()
    segs_u, segs_v = 28, 10
    R_wheel = 0.166
    r_grip = 0.0165
    ring_grid = []
    for i in range(segs_u):
        a = 2.0 * math.pi * i / segs_u
        ca, sa = math.cos(a), math.sin(a)
        y_base = R_wheel * ca
        z_base = max(-R_wheel * 0.86, R_wheel * sa)
        rad_dir = Vector((0.0, y_base, z_base)).normalized()
        loop = []
        for j in range(segs_v):
            b = 2.0 * math.pi * j / segs_v
            cb, sb = math.cos(b), math.sin(b)
            p = Vector((0.0, y_base, z_base)) + rad_dir * (cb * r_grip) + Vector((sb * r_grip, 0.0, 0.0))
            loop.append(bm_sw.verts.new(p))
        ring_grid.append(loop)
    for i in range(segs_u):
        la, lb = ring_grid[i], ring_grid[(i + 1) % segs_u]
        ang = 2.0 * math.pi * (i + 0.5) / segs_u
        is_top_stripe = abs(ang - math.pi * 0.5) < 0.17
        for j in range(segs_v):
            jn = (j + 1) % segs_v
            f = bm_sw.faces.new((la[j], lb[j], lb[jn], la[jn]))
            f.material_index = 1 if is_top_stripe else 0

    _add_cyl_bm(bm_sw, (-0.024, 0.0, 0.0), (0.028, 0.0, 0.0), 0.055, 0.048, segs=18, mat_idx=0)
    _add_cyl_bm(bm_sw, (0.026, 0.0, 0.0), (0.032, 0.0, 0.0), 0.020, 0.020, segs=14, mat_idx=1)
    _add_box_bm(bm_sw, (0.0, -0.104, -0.006), (0.016, 0.112, 0.028), mat_idx=2, bevel=0.004)
    _add_box_bm(bm_sw, (0.0, 0.104, -0.006), (0.016, 0.112, 0.028), mat_idx=2, bevel=0.004)
    _add_box_bm(bm_sw, (0.0, 0.0, -0.094), (0.016, 0.034, 0.102), mat_idx=2, bevel=0.004)

    sw_obj = finish_mesh(
        "SteeringWheel",
        bm_sw,
        [mats["Comet_Dashboard"], mats["Comet_InteriorAccent"], mats["Comet_Chrome"]],
        parent=chassis_parent,
        smooth_angle=45.0,
        collection=col,
    )
    sw_obj.location = STEERING_PIVOT
    sw_obj.rotation_euler = (0.0, STEERING_TILT, 0.0)

    return {"CabinInterior": cabin_obj, "Seats": seats_obj, "SteeringWheel": sw_obj}
