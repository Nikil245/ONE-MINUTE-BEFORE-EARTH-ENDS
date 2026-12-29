"""
Parametric sculpted exterior bodywork, recessed wheel wells, opening door frames,
doors, glass, aero trim, exhausts, real COMET lettering badge, and flush conformal
addressable LED lights for T-60 Comet v2 (Blender Z-up, Forward = -X, Driver Left = -Y).
"""

import math
import bpy
import bmesh
from mathutils import Vector, Matrix

# Master vehicle envelope constants (metres, Blender Z-up)
FRONT_AXLE_X = -1.50
REAR_AXLE_X = 1.48
WHEEL_Z = 0.351
WHEEL_ARCH_R = 0.405  # 5.4 cm clearance around 0.351 m tire (clears ±30° steering!)
DOOR_X0 = -0.84       # Front door seam / hinge X
DOOR_X1 = 0.62        # Rear door seam X
DOOR_Z_SILL = 0.235   # Door bottom edge (above rocker skirt)


def clamp(v, lo, hi):
    return lo if v < lo else hi if v > hi else v


def smoothstep(e0, e1, x):
    t = clamp((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def catmull_rom_1d(pts, x):
    if x <= pts[0][0]:
        return pts[0][1]
    if x >= pts[-1][0]:
        return pts[-1][1]
    i = 0
    while i < len(pts) - 2 and x > pts[i + 1][0]:
        i += 1
    x0, y0 = pts[max(0, i - 1)]
    x1, y1 = pts[i]
    x2, y2 = pts[i + 1]
    x3, y3 = pts[min(len(pts) - 1, i + 2)]
    t = (x - x1) / (x2 - x1)
    m1 = 0.5 * ((y2 - y1) / max(1e-6, x2 - x1) + (y1 - y0) / max(1e-6, x1 - x0)) if i > 0 else (y2 - y1) / (x2 - x1)
    m2 = 0.5 * ((y3 - y2) / max(1e-6, x3 - x2) + (y2 - y1) / max(1e-6, x2 - x1)) if i < len(pts) - 2 else (y2 - y1) / (x2 - x1)
    dx = x2 - x1
    t2 = t * t
    t3 = t2 * t
    return (
        (2 * t3 - 3 * t2 + 1) * y1
        + (t3 - 2 * t2 + t) * dx * m1
        + (-2 * t3 + 3 * t2) * y2
        + (t3 - t2) * dx * m2
    )


# ---- Master Longitudinal Automotive Curves (X from -2.31 nose to +2.31 tail -> 4.66 m with bumper curve) ----

_W_MAX_PTS = [
    (-2.31, 0.58),
    (-2.22, 0.79),
    (-2.02, 0.955),
    (-1.74, 1.018),
    (-1.50, 1.028),  # Front wheel arch flare flush with 1.026 m tyre outer face!
    (-1.14, 0.996),
    (-0.80, 0.962),
    (-0.10, 0.952),  # Sleek pinched waist
    (0.56, 0.974),
    (0.96, 1.018),   # Muscular rear haunch flare
    (1.48, 1.036),   # Rear arch flare flush with 1.034 m rear tyre (~2.07 m max body)
    (1.90, 1.002),
    (2.16, 0.934),
    (2.31, 0.830),
]

_Z_BELT_PTS = [
    (-2.31, 0.445),
    (-2.18, 0.585),
    (-1.90, 0.700),
    (-1.50, 0.808),  # Muscular front fender arch crest (clears 0.756 arch + thickness!)
    (-1.06, 0.752),
    (-0.30, 0.740),
    (0.56, 0.790),
    (1.15, 0.878),
    (1.58, 0.896),
    (2.04, 0.868),
    (2.31, 0.832),
]

_Z_CENTER_DECK_PTS = [
    (-2.31, 0.440),
    (-2.12, 0.565),
    (-1.72, 0.675),
    (-1.16, 0.740),
    (0.95, 0.848),
    (1.65, 0.875),
    (2.16, 0.858),
    (2.31, 0.830),
]

_Z_BOT_PTS = [
    (-2.31, 0.192),
    (-2.02, 0.172),
    (-1.10, 0.168),
    (1.10, 0.168),
    (1.94, 0.184),
    (2.31, 0.228),
]

# Smooth continuous greenhouse roof arch (X from -1.16 windshield base to +1.72 rear deck blend)
_Z_ROOF_PTS = [
    (-1.16, 0.745),
    (-0.78, 0.975),
    (-0.36, 1.192),
    (0.06, 1.250),   # Exact 1.250 m roof height!
    (0.50, 1.238),
    (0.96, 1.118),
    (1.42, 0.958),
    (1.72, 0.874),
]

_W_ROOF_PTS = [
    (-1.16, 0.775),
    (-0.78, 0.695),
    (-0.36, 0.618),
    (0.06, 0.598),
    (0.50, 0.600),
    (0.96, 0.642),
    (1.42, 0.695),
    (1.72, 0.720),
]


def w_max(x):
    return catmull_rom_1d(_W_MAX_PTS, x)


def z_belt(x):
    return catmull_rom_1d(_Z_BELT_PTS, x)


def z_center_deck(x):
    return catmull_rom_1d(_Z_CENTER_DECK_PTS, x)


def z_bot(x):
    return catmull_rom_1d(_Z_BOT_PTS, x)


def z_roof(x):
    return catmull_rom_1d(_Z_ROOF_PTS, x)


def w_roof(x):
    return catmull_rom_1d(_W_ROOF_PTS, x)


def roof_rail_z(x):
    """Canonical outer edge Z of the continuous arched roof / A-pillar / C-pillar rail."""
    return z_roof(x) - 0.032


def hood_surface_z(x, y):
    """Exact height Z of sculpted front hood/fender surface at (x, y) for flush conformal headlights."""
    y_edge = max(0.25, abs(side_surface_y(x, z_belt(x), 1)) * 0.985)
    u = clamp(abs(y) / y_edge, 0.0, 1.0)
    zc = z_center_deck(x)
    zt = z_belt(x)
    fender_swell = u ** 2.15
    power_dome = 0.016 * math.exp(-((u / 0.34) ** 2)) * smoothstep(-2.20, -1.62, x)
    return zc + (zt - zc) * fender_swell + power_dome


def nose_prow_dx(y, t_h=0.5):
    """Smooth aerodynamic front nose X offset from -2.31 (flush across bumper & hood!)."""
    u = clamp(abs(y) / 0.83, 0.0, 1.0)
    return -0.042 * math.cos(u * math.pi * 0.5) * (0.42 + 0.58 * math.sin(t_h * math.pi * 0.85 + 0.15))


def nose_prow_x(y, t_h=0.5):
    return -2.31 + nose_prow_dx(y, t_h)


def tail_bulge_dx(y):
    u = clamp(abs(y) / 0.83, 0.0, 1.0)
    return 0.028 * math.cos(u * math.pi * 0.5)


def wheel_arch_bottom_z(x):
    zb = z_bot(x)
    for ax in (FRONT_AXLE_X, REAR_AXLE_X):
        dx = x - ax
        if abs(dx) < WHEEL_ARCH_R:
            arch_z = WHEEL_Z + math.sqrt(max(0.0, WHEEL_ARCH_R * WHEEL_ARCH_R - dx * dx))
            zb = max(zb, arch_z)
    return zb


def side_surface_y(x, z, side=-1):
    wm = w_max(x)
    zb = z_bot(x)
    zt = z_belt(x)
    t = clamp((z - zb) / max(0.08, zt - zb), 0.0, 1.0)

    if t < 0.55:
        u = t / 0.55
        profile = 0.895 + 0.105 * math.sin(u * math.pi * 0.5)
    else:
        u = (t - 0.55) / 0.45
        profile = 1.0 - 0.155 * (u ** 1.65)

    # Smooth character crease along lower door leading into sculpted rear intake pocket
    door_scoop = smoothstep(-0.72, 0.35, x) * (1.0 - smoothstep(0.65, 1.04, x))
    scoop_band = math.exp(-((t - 0.38) / 0.22) ** 2)
    profile -= 0.052 * door_scoop * scoop_band

    # Recessed side air intake pocket directly ahead of rear wheel arch (X in [0.64, 1.02])
    intake_x = smoothstep(0.62, 0.72, x) * (1.0 - smoothstep(0.94, 1.05, x))
    intake_z = smoothstep(0.16, 0.28, t) * (1.0 - smoothstep(0.70, 0.84, t))
    profile -= 0.095 * intake_x * intake_z

    return side * wm * profile


def apply_auto_smooth(obj, angle_deg=36.0):
    mesh = obj.data
    n_polys = len(mesh.polygons)
    if n_polys > 0:
        mesh.polygons.foreach_set("use_smooth", [True] * n_polys)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.edges.ensure_lookup_table()
    rad = math.radians(angle_deg)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            e.smooth = e.calc_face_angle(0.0) < rad
        else:
            e.smooth = False
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def finish_mesh(name, bm, mat, parent=None, smooth_angle=38.0, collection=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    if collection is not None:
        collection.objects.link(obj)
    else:
        bpy.context.scene.collection.objects.link(obj)
    if mat is not None:
        if isinstance(mat, (list, tuple)):
            for m in mat:
                obj.data.materials.append(m)
        else:
            obj.data.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    apply_auto_smooth(obj, smooth_angle)
    return obj


def _quad_strip(bm, ring_a, ring_b, mat_idx=0, flip=False):
    n = len(ring_a)
    for i in range(n - 1):
        verts = (ring_a[i], ring_a[i + 1], ring_b[i + 1], ring_b[i])
        if flip:
            verts = tuple(reversed(verts))
        try:
            f = bm.faces.new(verts)
            f.material_index = mat_idx
        except ValueError:
            pass


def _add_box_bm(bm, center, size, rot_euler=(0.0, 0.0, 0.0), mat_idx=0, bevel=0.0):
    mat = (
        Matrix.Translation(center)
        @ Matrix.Rotation(rot_euler[2], 4, "Z")
        @ Matrix.Rotation(rot_euler[1], 4, "Y")
        @ Matrix.Rotation(rot_euler[0], 4, "X")
    )
    scale_m = Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat @ scale_m)
    verts = ret["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    for f in faces:
        f.material_index = mat_idx
    if bevel > 0.0:
        edges = list({e for f in faces for e in f.edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    return verts


def _add_cyl_bm(bm, p0, p1, r0, r1=None, segs=12, mat_idx=0, cap_ends=True):
    if r1 is None:
        r1 = r0
    v0 = Vector(p0)
    v1 = Vector(p1)
    d = v1 - v0
    length = d.length
    if length < 1e-6:
        return []
    mid = (v0 + v1) * 0.5
    q = Vector((0.0, 0.0, 1.0)).rotation_difference(d.normalized())
    mat = Matrix.Translation(mid) @ q.to_matrix().to_4x4()
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segs,
        radius1=r0,
        radius2=r1,
        depth=length,
        matrix=mat,
    )
    verts = ret["verts"]
    for f in {f for v in verts for f in v.link_faces}:
        f.material_index = mat_idx
    return verts


def _add_conformal_hood_patch(bm, x_list, u_list, side, z_offset_fn, thickness=0.015, mat_idx=0):
    """Create a smooth solid conformal patch hugging the front fender/hood surface."""
    top_rows = []
    bot_rows = []
    for i, x in enumerate(x_list):
        y_edge = abs(side_surface_y(x, z_belt(x), 1)) * 0.985
        t_row = []
        b_row = []
        for j, u in enumerate(u_list):
            y = side * u * y_edge
            z = hood_surface_z(x, y) + z_offset_fn(i, j, len(x_list), len(u_list))
            t_row.append(bm.verts.new((x, y, z)))
            b_row.append(bm.verts.new((x, y, z - thickness)))
        top_rows.append(t_row)
        bot_rows.append(b_row)
    for k in range(len(top_rows) - 1):
        _quad_strip(bm, top_rows[k], top_rows[k + 1], mat_idx=mat_idx, flip=(side > 0))
    # Close perimeter edges cleanly
    _quad_strip(bm, top_rows[0], bot_rows[0], mat_idx=mat_idx, flip=(side < 0))
    _quad_strip(bm, top_rows[-1], bot_rows[-1], mat_idx=mat_idx, flip=(side > 0))
    _quad_strip(bm, [r[0] for r in top_rows], [r[0] for r in bot_rows], mat_idx=mat_idx, flip=(side > 0))
    _quad_strip(bm, [r[-1] for r in top_rows], [r[-1] for r in bot_rows], mat_idx=mat_idx, flip=(side < 0))


def _sample_x_stations():
    stations = [
        -2.31, -2.27, -2.21, -2.12, -2.02, -1.95,
        # Front wheel arch exact span [-1.905, -1.095]
        -1.905, -1.86, -1.78, -1.68, -1.56, -1.44, -1.32, -1.22, -1.14, -1.095,
        -0.96,
        DOOR_X0,
        -0.68, -0.45, -0.18, 0.10, 0.38,
        DOOR_X1,
        # Dense stations across recessed side air intake so zero body bleed-through!
        0.66, 0.72, 0.80, 0.88, 0.96, 1.02,
        # Rear wheel arch exact span [1.075, 1.885]
        1.075, 1.12, 1.20, 1.30, 1.42, 1.54, 1.66, 1.76, 1.84, 1.885,
        2.00, 2.13, 2.24, 2.31,
    ]
    return sorted(set(round(x, 4) for x in stations))


def build_body_paint(chassis_parent, mats, col):
    """
    Build the continuous sculpted red exterior body (`BodyPaint`) with:
    - Smooth arched roofline seamlessly integrated into A-pillars & flying C-pillar buttresses (ZERO horns!)
    - Arched wheel cutouts + rolled fender lips
    - Real recessed door openings + inner sills & door jambs
    - Conformal curved rear ducktail lip spoiler
    """
    bm = bmesh.new()
    xs = _sample_x_stations()

    def build_side_section(x_list, side, z_low_fn, z_high_fn, nz=7):
        rings = []
        for x in x_list:
            z0 = z_low_fn(x)
            z1 = max(z0 + 0.015, z_high_fn(x))
            ring = []
            for j in range(nz):
                f = j / (nz - 1)
                z = z0 + (z1 - z0) * f
                y = side_surface_y(x, z, side)
                if j == nz - 1:
                    y *= 0.985
                ring.append(bm.verts.new((x, y, z)))
            rings.append(ring)
        for k in range(len(rings) - 1):
            _quad_strip(bm, rings[k], rings[k + 1], mat_idx=0, flip=(side > 0))
        return rings

    x_front = [x for x in xs if x <= DOOR_X0 + 1e-4]
    x_door = [x for x in xs if DOOR_X0 - 1e-4 <= x <= DOOR_X1 + 1e-4]
    x_rear = [x for x in xs if x >= DOOR_X1 - 1e-4]

    front_rings_by_side = {}
    rear_rings_by_side = {}
    for side in (-1, 1):
        fr = build_side_section(x_front, side, wheel_arch_bottom_z, z_belt, nz=7)
        front_rings_by_side[side] = fr

        # Lower rocker sill directly below open door aperture + solid inner sill step
        sill_rings = build_side_section(x_door, side, z_bot, lambda _x: DOOR_Z_SILL, nz=3)
        sill_in_top = []
        sill_in_bot = []
        for x in x_door:
            y_out = side_surface_y(x, DOOR_Z_SILL, side)
            y_in = side * (abs(y_out) - 0.14)
            sill_in_top.append(bm.verts.new((x, y_in, DOOR_Z_SILL - 0.005)))
            sill_in_bot.append(bm.verts.new((x, y_in, 0.195)))
        _quad_strip(bm, [r[-1] for r in sill_rings], sill_in_top, mat_idx=0, flip=(side < 0))
        _quad_strip(bm, sill_in_top, sill_in_bot, mat_idx=0, flip=(side < 0))

        rr = build_side_section(x_rear, side, wheel_arch_bottom_z, z_belt, nz=7)
        rear_rings_by_side[side] = rr

        # Front & Rear vertical door jamb returns
        for edge_ring, is_front_jamb in ((fr[-1], True), (rr[0], False)):
            jamb_in = [bm.verts.new((v.co.x, side * max(0.70, abs(v.co.y) - 0.13), v.co.z)) for v in edge_ring]
            _quad_strip(bm, edge_ring, jamb_in, mat_idx=0, flip=(side < 0) if is_front_jamb else (side > 0))

        # Rolled wheel-arch fender lip returns
        for arch_rings, ax in ((fr, FRONT_AXLE_X), (rr, REAR_AXLE_X)):
            arch_out = [r[0] for r in arch_rings if abs(r[0].co.x - ax) <= WHEEL_ARCH_R + 0.03]
            if len(arch_out) >= 3:
                arch_in = [bm.verts.new((v.co.x, side * (abs(v.co.y) - 0.042), v.co.z)) for v in arch_out]
                _quad_strip(bm, arch_out, arch_in, mat_idx=0, flip=(side < 0))

    # 2. Sculpted Front Bonnet / Hood (seamlessly matching rounded front nose prow!)
    x_hood = sorted(set([x for x in x_front if x <= -1.16] + [-1.16]))
    ny_hood = 11
    hood_rows = []
    for x in x_hood:
        y_edge = abs(side_surface_y(x, z_belt(x), 1)) * 0.985
        prow_blend = 1.0 - smoothstep(-2.31, -2.12, x)
        row = []
        for j in range(ny_hood):
            u = -1.0 + 2.0 * j / (ny_hood - 1)
            y = u * y_edge
            x_cur = x + nose_prow_dx(y, 1.0) * prow_blend
            z = hood_surface_z(x, y)
            row.append(bm.verts.new((x_cur, y, z)))
        hood_rows.append(row)
    for k in range(len(hood_rows) - 1):
        _quad_strip(bm, hood_rows[k], hood_rows[k + 1], mat_idx=0, flip=True)

    # 3. Sculpted Rear Engine Deck & Conformal Ducktail Lip (seamlessly matching rounded tail!)
    x_rdeck = [x for x in x_rear if x >= 1.07]
    rdeck_rows = []
    for x in x_rdeck:
        y_edge = abs(side_surface_y(x, z_belt(x), 1)) * 0.985
        zt_edge = z_belt(x)
        zc = z_center_deck(x)
        duck = smoothstep(2.04, 2.31, x)
        tail_blend = smoothstep(2.08, 2.31, x)
        row = []
        for j in range(ny_hood):
            u = -1.0 + 2.0 * j / (ny_hood - 1)
            y = u * y_edge
            au = abs(u)
            buttress = 0.048 * smoothstep(1.85, 1.08, x) * math.exp(-((au - 0.72) / 0.18) ** 2)
            # Taper ducktail lift to EXACT 0 at |u|=1 so trailing deck stitches watertight into rear fenders!
            tail_lip = 0.044 * duck * max(0.0, 1.0 - au * au)
            x_cur = x + tail_bulge_dx(y) * tail_blend
            z = zc + (zt_edge - zc) * (au ** 2.3) + buttress + tail_lip
            row.append(bm.verts.new((x_cur, y, z)))
        rdeck_rows.append(row)
    for k in range(len(rdeck_rows) - 1):
        _quad_strip(bm, rdeck_rows[k], rdeck_rows[k + 1], mat_idx=0, flip=True)

    # 4. Rounded Front Nose Prow Cap (exact match to hood_rows[0] at top, ZERO gaps!)
    front_l = front_rings_by_side[-1][0]
    front_r = front_rings_by_side[1][0]
    nose_rows = []
    for j in range(len(front_l)):
        vl = front_l[j].co
        vr = front_r[j].co
        t_h = j / (len(front_l) - 1)
        row = []
        for m in range(ny_hood):
            u = -1.0 + 2.0 * m / (ny_hood - 1)
            y = u * abs(vr.y)
            prow_x = -2.31 + nose_prow_dx(y, t_h)
            z = hood_surface_z(-2.31, y) if j == len(front_l) - 1 else (vl.z + 0.008 * (1.0 - u * u) * (1.0 - 0.5 * t_h))
            row.append(bm.verts.new((prow_x, y, z)))
        nose_rows.append(row)
    for j in range(len(nose_rows) - 1):
        _quad_strip(bm, nose_rows[j], nose_rows[j + 1], mat_idx=0, flip=False)

    # 5. Rounded Rear Tail Bumper Surround (exact match to rdeck_rows[-1] at top, ZERO slit!)
    rear_l = rear_rings_by_side[-1][-1]
    rear_r = rear_rings_by_side[1][-1]
    tail_rows = []
    for j in range(len(rear_l)):
        vl = rear_l[j].co
        vr = rear_r[j].co
        row = []
        for m in range(ny_hood):
            u = -1.0 + 2.0 * m / (ny_hood - 1)
            y = u * abs(vr.y)
            bulge = tail_bulge_dx(y)
            if j == len(rear_l) - 1:
                # Exact match to trailing edge of rear deck ducktail!
                row.append(rdeck_rows[-1][m])
            else:
                row.append(bm.verts.new((vl.x + bulge, y, vl.z)))
        tail_rows.append(row)
    for j in range(len(tail_rows) - 1):
        _quad_strip(bm, tail_rows[j], tail_rows[j + 1], mat_idx=0, flip=True)

    # 6. UNIFIED Continuous High-Resolution Arched Roof + A-Pillar + Flying C-Pillar Rails
    x_roof = [-0.36, -0.24, -0.12, 0.00, 0.12, 0.24, 0.36, 0.46, 0.56]
    roof_rows = []
    for x in x_roof:
        wr = w_roof(x)
        zr = z_roof(x)
        row = []
        for j in range(9):
            u = -1.0 + 2.0 * j / 8.0
            y = u * wr
            z = zr - 0.032 * (u * u) + 0.006 * math.exp(-((abs(u) - 0.45) / 0.22) ** 2)
            row.append(bm.verts.new((x, y, z)))
        roof_rows.append(row)
    for k in range(len(roof_rows) - 1):
        _quad_strip(bm, roof_rows[k], roof_rows[k + 1], mat_idx=0, flip=True)

    # High-res continuous swept side-arch rail per side (silky curve from interior & exterior!)
    rail_xs = [
        -1.16, -1.02, -0.88, -0.74, -0.60, -0.48, -0.36, -0.24, -0.12,
        0.00, 0.12, 0.24, 0.36, 0.46, 0.56, 0.72, 0.90, 1.08, 1.26, 1.46, 1.64,
    ]
    for side in (-1, 1):
        rail_rings = []
        for x in rail_xs:
            # Exact outer top edge sits flush on roof_rail_z(x) and w_roof(x)!
            wy_out = w_roof(x)
            # C-pillar buttress flares gently outward as it meets the muscular rear haunch (x > 0.56)
            buttress_flare = 0.095 * smoothstep(0.56, 1.60, x)
            y_out = side * (wy_out + buttress_flare)
            z_top = roof_rail_z(x)
            # Cross-section width (inward) & depth (downward) taper cleanly into seamless A/Roof/C arch
            w_in = 0.052 + 0.042 * smoothstep(0.56, 1.35, x)
            h_dn = 0.042 + 0.038 * smoothstep(0.56, 1.30, x) * (1.0 - 0.45 * smoothstep(1.30, 1.64, x))
            # Outer-top, inner-top, inner-bot, outer-bot
            p_ot = (x, y_out, z_top)
            p_it = (x, y_out - side * w_in, z_top + 0.004)
            p_ib = (x, y_out - side * (w_in + 0.01), z_top - h_dn)
            p_ob = (x, y_out + side * 0.006, z_top - h_dn * 0.85)
            rail_rings.append([bm.verts.new(p) for p in (p_ot, p_it, p_ib, p_ob)])

        for k in range(len(rail_rings) - 1):
            ra, rb = rail_rings[k], rail_rings[k + 1]
            for j in range(4):
                jn = (j + 1) % 4
                quad = (ra[j], ra[jn], rb[jn], rb[j])
                if side > 0:
                    quad = tuple(reversed(quad))
                try:
                    bm.faces.new(quad)
                except ValueError:
                    pass
        # Cap start & end cleanly inside cowl and rear deck
        try:
            bm.faces.new(tuple(rail_rings[0]) if side > 0 else tuple(reversed(rail_rings[0])))
            bm.faces.new(tuple(reversed(rail_rings[-1])) if side > 0 else tuple(rail_rings[-1]))
        except ValueError:
            pass

        # Smooth shoulder bridge joining rear fender beltline up to C-pillar buttress
        bridge_x = [0.62, 0.78, 0.96, 1.14, 1.32, 1.50, 1.64]
        r_out = []
        r_in = []
        for x in bridge_x:
            yo = side_surface_y(x, z_belt(x), side) * 0.985
            zo = z_belt(x)
            buttress_flare = 0.095 * smoothstep(0.56, 1.60, x)
            yi = side * (w_roof(x) + buttress_flare)
            zi = min(roof_rail_z(x) - 0.032, zo + 0.035)
            r_out.append(bm.verts.new((x, yo, zo)))
            r_in.append(bm.verts.new((x, yi, zi)))
        _quad_strip(bm, r_out, r_in, mat_idx=0, flip=(side < 0))

    return finish_mesh("BodyPaint", bm, mats["Comet_Paint"], parent=chassis_parent, smooth_angle=36.0, collection=col)


def _add_comet_badge_letters(bm, x_face, z_center, mat_idx=2):
    """Build crisp miniature geometric 3D lettering spelling C O M E T on the rear fascia."""
    # Y spans roughly [-0.21, +0.21] (note looking from +X toward -X: left is -Y, right is +Y!)
    h = 0.036
    t = 0.0075
    d = 0.010

    def seg(y0, z0, y1, z1):
        yc = 0.5 * (y0 + y1)
        zc = 0.5 * (z0 + z1)
        dy = y1 - y0
        dz = z1 - z0
        ln = math.hypot(dy, dz)
        ang = math.atan2(dz, dy)
        _add_box_bm(bm, (x_face, yc, z_center + zc), (d, ln + t * 0.4, t), (ang, 0.0, 0.0), mat_idx=mat_idx)

    # C (centered y=-0.18)
    yc = -0.18
    seg(yc - 0.018, h * 0.5, yc + 0.018, h * 0.5)
    seg(yc - 0.018, -h * 0.5, yc + 0.018, -h * 0.5)
    seg(yc - 0.018, -h * 0.5, yc - 0.018, h * 0.5)

    # O (centered y=-0.09)
    yc = -0.09
    seg(yc - 0.018, h * 0.5, yc + 0.018, h * 0.5)
    seg(yc - 0.018, -h * 0.5, yc + 0.018, -h * 0.5)
    seg(yc - 0.018, -h * 0.5, yc - 0.018, h * 0.5)
    seg(yc + 0.018, -h * 0.5, yc + 0.018, h * 0.5)

    # M (centered y=0.0)
    yc = 0.0
    seg(yc - 0.022, -h * 0.5, yc - 0.022, h * 0.5)
    seg(yc + 0.022, -h * 0.5, yc + 0.022, h * 0.5)
    seg(yc - 0.022, h * 0.5, yc, -h * 0.1)
    seg(yc + 0.022, h * 0.5, yc, -h * 0.1)

    # E (centered y=+0.09)
    yc = 0.09
    seg(yc - 0.018, -h * 0.5, yc - 0.018, h * 0.5)
    seg(yc - 0.018, h * 0.5, yc + 0.018, h * 0.5)
    seg(yc - 0.018, 0.0, yc + 0.014, 0.0)
    seg(yc - 0.018, -h * 0.5, yc + 0.018, -h * 0.5)

    # T (centered y=+0.18)
    yc = 0.18
    seg(yc - 0.020, h * 0.5, yc + 0.020, h * 0.5)
    seg(yc, -h * 0.5, yc, h * 0.5)


def build_exterior_trim_and_grille(chassis_parent, mats, col):
    """
    Build all exterior aero trim, strictly clamped dark wheel wells, curved conformal front
    grille & aero splitter, flush recessed headlight housings, conformal side intakes,
    rear fascia, beveled diffuser, quad chrome exhausts, fuel cap, and 3D COMET badge.
    """
    # Slots: 0=Comet_ExteriorTrim, 1=Comet_Grille, 2=Comet_Chrome
    bm = bmesh.new()

    # 1. Fully Sealed Recessed Dark Wheel-Well Tubs (strictly INSIDE outer fender curve, ZERO light leak!)
    for ax in (FRONT_AXLE_X, REAR_AXLE_X):
        for side in (-1, 1):
            segs = 22
            outer_r = WHEEL_ARCH_R - 0.002
            y_in = side * (w_max(ax) * 0.52)
            ring_out = []
            ring_in = []
            for i in range(segs + 1):
                ang = -0.32 + (math.pi + 0.64) * i / segs
                x = ax - math.cos(ang) * outer_r
                z_raw = max(0.172, WHEEL_Z + math.sin(ang) * outer_r)
                z_cap_out = z_belt(x) - 0.032
                z_cap_in = (hood_surface_z(x, y_in) if x < 0 else z_center_deck(x)) - 0.038
                zo = min(z_raw, z_cap_out)
                # Stay strictly 1.8 cm INSIDE outer curved fender surface at every (x, z) -> ZERO outer poke-through!
                y_out = side * (abs(side_surface_y(x, zo, side)) - 0.018)
                ring_out.append(bm.verts.new((x, y_out, zo)))
                ring_in.append(bm.verts.new((x, y_in, min(z_raw, z_cap_in))))
            _quad_strip(bm, ring_out, ring_in, mat_idx=0, flip=(side > 0))
            center_v = bm.verts.new((ax, y_in, WHEEL_Z + 0.02))
            for i in range(segs):
                tri = (ring_in[i], ring_in[i + 1], center_v)
                if side < 0:
                    tri = tuple(reversed(tri))
                try:
                    f = bm.faces.new(tri)
                    f.material_index = 0
                except ValueError:
                    pass
            # Solid dark splash-shield baffle boxes tucked cleanly INSIDE lower fender skirt!
            for end_x in (ax - WHEEL_ARCH_R - 0.02, ax + WHEEL_ARCH_R + 0.02):
                ym = side * (w_max(ax) * 0.67)
                _add_box_bm(bm, (end_x, ym, 0.34), (0.04, 0.29, 0.33), mat_idx=0)

    # 2. Underbody Floor Pan (full dark sealed belly from front splitter to rear diffuser)
    _add_box_bm(bm, (0.0, 0.0, 0.172), (4.42, 1.56, 0.028), mat_idx=0)

    # 3. Sleek Curved Front Aero Splitter (extends a refined 2.2 cm below rounded chin!)
    sp_ys = [-0.74, -0.56, -0.34, 0.0, 0.34, 0.56, 0.74]
    sp_front_t, sp_front_b, sp_back_t, sp_back_b = [], [], [], []
    for y in sp_ys:
        xf = nose_prow_x(y, 0.0) - 0.022
        xb = xf + 0.24
        sp_front_t.append(bm.verts.new((xf, y, 0.184)))
        sp_front_b.append(bm.verts.new((xf, y, 0.162)))
        sp_back_t.append(bm.verts.new((xb, y, 0.184)))
        sp_back_b.append(bm.verts.new((xb, y, 0.162)))
    _quad_strip(bm, sp_front_t, sp_back_t, mat_idx=0, flip=True)
    _quad_strip(bm, sp_front_b, sp_back_b, mat_idx=0, flip=False)
    _quad_strip(bm, sp_front_t, sp_front_b, mat_idx=0, flip=False)
    for idx in (0, -1):
        try:
            bm.faces.new((sp_front_t[idx], sp_back_t[idx], sp_back_b[idx], sp_front_b[idx]))
        except ValueError:
            pass

    # 4. Flush Conformal Lower Front Grille (4 vertical rows matching convex nose curvature -> ZERO red bleed!)
    gr_ys = [-0.70, -0.52, -0.34, -0.17, 0.0, 0.17, 0.34, 0.52, 0.70]
    gr_rows = []
    for f_row in (0.0, 0.33, 0.66, 1.0):
        row = []
        for y in gr_ys:
            z_hi = 0.352 - 0.028 * (abs(y) / 0.70) ** 2
            z = 0.196 + (z_hi - 0.196) * f_row
            t_z = clamp((z - 0.192) / 0.253, 0.0, 1.0)
            row.append(bm.verts.new((nose_prow_x(y, t_z) - 0.008, y, z)))
        gr_rows.append(row)
    for k in range(len(gr_rows) - 1):
        _quad_strip(bm, gr_rows[k], gr_rows[k + 1], mat_idx=1, flip=False)
    # Two subtle flush horizontal intake bars tucked cleanly along nose contour
    for z_slat in (0.246, 0.298):
        t_s = clamp((z_slat - 0.192) / 0.253, 0.0, 1.0)
        for i in range(len(gr_ys) - 1):
            ya, yb = gr_ys[i], gr_ys[i + 1]
            _add_cyl_bm(bm, (nose_prow_x(ya, t_s) - 0.011, ya, z_slat), (nose_prow_x(yb, t_s) - 0.011, yb, z_slat), 0.0065, 0.0065, segs=6, mat_idx=0)
    for y_div in (-0.42, 0.42):
        _add_cyl_bm(
            bm,
            (nose_prow_x(y_div, 0.04) - 0.010, y_div, 0.198),
            (nose_prow_x(y_div, 0.58) - 0.010, y_div, 0.340),
            0.011,
            0.011,
            segs=6,
            mat_idx=0,
        )

    # 5. Sleek Swept-Back Almond Headlight Housings (flush conformal dark lamp pockets!)
    for side in (-1, 1):
        hl_xs = [-2.22, -2.14, -2.02, -1.88]
        # Narrow sharply toward front tip & rear tail for aggressive almond sports-car eye!
        hl_u_spans = [
            (0.67, 0.72, 0.77),
            (0.66, 0.76, 0.86),
            (0.71, 0.80, 0.89),
            (0.80, 0.85, 0.89),
        ]
        top_rows, bot_rows = [], []
        for x, us in zip(hl_xs, hl_u_spans):
            y_edge = abs(side_surface_y(x, z_belt(x), 1)) * 0.985
            tr, br = [], []
            for j, u in enumerate(us):
                y = side * u * y_edge
                z = hood_surface_z(x, y) + (0.007 if j == 1 else 0.003)
                tr.append(bm.verts.new((x, y, z)))
                br.append(bm.verts.new((x, y, z - 0.018)))
            top_rows.append(tr)
            bot_rows.append(br)
        for k in range(len(top_rows) - 1):
            _quad_strip(bm, top_rows[k], top_rows[k + 1], mat_idx=1, flip=(side > 0))
        _quad_strip(bm, top_rows[0], bot_rows[0], mat_idx=0, flip=(side < 0))
        _quad_strip(bm, top_rows[-1], bot_rows[-1], mat_idx=0, flip=(side > 0))
        _quad_strip(bm, [r[0] for r in top_rows], [r[0] for r in bot_rows], mat_idx=0, flip=(side > 0))
        _quad_strip(bm, [r[-1] for r in top_rows], [r[-1] for r in bot_rows], mat_idx=0, flip=(side < 0))

    # 6. Lower Side Rocker Skirts (sleek tapered carbon sill extensions)
    for side in (-1, 1):
        _add_box_bm(bm, (-0.04, side * 0.930, 0.174), (2.10, 0.095, 0.042), mat_idx=0, bevel=0.008)
        _add_box_bm(bm, (0.94, side * 0.968, 0.205), (0.14, 0.032, 0.072), (0.0, 0.0, side * 0.14), mat_idx=0, bevel=0.005)

    # 7. Crisp Recessed Side Air Intakes (clean black scoop well inside dense sculpted body channel!)
    for side in (-1, 1):
        in_xs = [0.71, 0.78, 0.86, 0.94]
        in_zs = [0.33, 0.44, 0.56, 0.67]
        in_rows = []
        for x in in_xs:
            row = []
            for z in in_zs:
                # 14 mm cleanly outside recessed channel floor -> ZERO Z-fighting or red poke-through!
                y = side_surface_y(x, z, side) + side * 0.014
                row.append(bm.verts.new((x, y, z)))
            in_rows.append(row)
        for k in range(len(in_rows) - 1):
            _quad_strip(bm, in_rows[k], in_rows[k + 1], mat_idx=1, flip=(side > 0))
        # Crisp perimeter frame + two horizontal aero vanes inside the scoop
        for z_str in (0.44, 0.56):
            p0 = (0.71, side_surface_y(0.71, z_str, side) + side * 0.022, z_str)
            p1 = (0.95, side_surface_y(0.95, z_str, side) + side * 0.022, z_str)
            _add_cyl_bm(bm, p0, p1, 0.009, 0.009, segs=6, mat_idx=0)
        # Sleek leading vertical splitter blade on front edge of intake
        _add_cyl_bm(
            bm,
            (0.71, side_surface_y(0.71, 0.34, side) + side * 0.024, 0.34),
            (0.71, side_surface_y(0.71, 0.66, side) + side * 0.024, 0.66),
            0.010,
            0.010,
            segs=6,
            mat_idx=0,
        )

    # 8. Rear Engine Deck Heat-Extraction Louvers (dark flush mid-engine vents)
    for i in range(5):
        lx = 1.32 + i * 0.115
        _add_box_bm(bm, (lx, 0.0, z_center_deck(lx) + 0.005), (0.048, 0.78 - i * 0.03, 0.014), (0.0, -0.14, 0.0), mat_idx=1)

    # 9. Rear Fascia Dark Grille Panel (flush across rounded tail between paired circular taillights)
    _add_box_bm(bm, (2.332, 0.0, 0.665), (0.042, 1.48, 0.195), mat_idx=1, bevel=0.010)

    # 10. Sculpted Beveled Rear Diffuser + 6 Aero Fins + Quad Chrome Exhaust Tips
    _add_box_bm(bm, (2.300, 0.0, 0.272), (0.125, 1.44, 0.180), mat_idx=0, bevel=0.022)
    for fy in (-0.38, -0.23, -0.08, 0.08, 0.23, 0.38):
        _add_box_bm(bm, (2.345, fy, 0.252), (0.095, 0.020, 0.150), (0.0, 0.14, 0.0), mat_idx=0, bevel=0.003)
    for side in (-1, 1):
        for dy in (0.51, 0.635):
            ey = side * dy
            _add_cyl_bm(bm, (2.28, ey, 0.282), (2.378, ey, 0.282), 0.048, 0.048, segs=18, mat_idx=2, cap_ends=False)
            _add_cyl_bm(bm, (2.28, ey, 0.282), (2.370, ey, 0.282), 0.038, 0.038, segs=14, mat_idx=1, cap_ends=True)

    # 11. Rear License Plate Recess
    _add_box_bm(bm, (2.348, 0.0, 0.448), (0.018, 0.43, 0.112), mat_idx=0)
    _add_box_bm(bm, (2.358, 0.0, 0.448), (0.006, 0.40, 0.092), mat_idx=2)

    # 12. Fuel Cap Detail (flush circular bezel on right rear shoulder)
    _add_cyl_bm(bm, (1.18, 0.890, 0.848), (1.18, 0.930, 0.864), 0.062, 0.062, segs=18, mat_idx=0)
    _add_cyl_bm(bm, (1.18, 0.898, 0.851), (1.18, 0.935, 0.866), 0.052, 0.052, segs=18, mat_idx=2)

    # 13. Real 3D Chrome "C O M E T" Rear Identification Badge + Subtle Nose Crest
    _add_comet_badge_letters(bm, 2.357, 0.675, mat_idx=2)
    _add_box_bm(bm, (-2.23, 0.0, hood_surface_z(-2.23, 0.0) + 0.006), (0.055, 0.036, 0.010), (0.0, 0.34, 0.785), mat_idx=2)

    return finish_mesh(
        "BodyTrim",
        bm,
        [mats["Comet_ExteriorTrim"], mats["Comet_Grille"], mats["Comet_Chrome"]],
        parent=chassis_parent,
        smooth_angle=35.0,
        collection=col,
    )


def build_static_glass(chassis_parent, mats, col):
    """Build smooth curved front windshield, fastback rear glass, and rear quarter windows (`GlassStatic`)."""
    bm = bmesh.new()

    # 1. Curved Front Windshield (meeting unified roof_rail_z seamlessly!)
    ws_ts = [0.0, 0.25, 0.5, 0.75, 1.0]
    ws_rows = []
    for t in ws_ts:
        x = -1.15 + 0.80 * t
        wr = w_roof(x) - 0.012
        zr = z_roof(x) - 0.004
        row = []
        for j in range(9):
            u = -1.0 + 2.0 * j / 8.0
            y = u * wr
            x_curve = x - 0.040 * (1.0 - u * u) * math.sin(t * math.pi * 0.8 + 0.1)
            z_curve = zr - 0.032 * (u * u)
            row.append(bm.verts.new((x_curve, y, z_curve)))
        ws_rows.append(row)
    for k in range(len(ws_rows) - 1):
        _quad_strip(bm, ws_rows[k], ws_rows[k + 1], mat_idx=0, flip=True)

    # 2. Curved Fastback Rear Glass
    rg_ts = [0.0, 0.33, 0.66, 1.0]
    rg_rows = []
    for t in rg_ts:
        x = 0.55 + 0.96 * t
        wr = w_roof(x) * 0.92
        zr = z_roof(x) - 0.010
        row = []
        for j in range(7):
            u = -1.0 + 2.0 * j / 6.0
            y = u * wr
            z = zr - 0.026 * (u * u)
            row.append(bm.verts.new((x, y, z)))
        rg_rows.append(row)
    for k in range(len(rg_rows) - 1):
        _quad_strip(bm, rg_rows[k], rg_rows[k + 1], mat_idx=0, flip=True)

    # 3. Rear Quarter Side Windows (flush inside C-pillar sail)
    for side in (-1, 1):
        q_xs = [0.62, 0.80, 1.00, 1.20]
        top_v = []
        bot_v = []
        for x in q_xs:
            buttress_flare = 0.095 * smoothstep(0.56, 1.60, x)
            yt = side * (w_roof(x) + buttress_flare * 0.7)
            zt = roof_rail_z(x) - 0.025
            yb = side * (abs(side_surface_y(x, z_belt(x), side)) * 0.88)
            zb = z_belt(x) - 0.012
            top_v.append(bm.verts.new((x, yt, max(zb + 0.03, zt))))
            bot_v.append(bm.verts.new((x, yb, zb)))
        _quad_strip(bm, bot_v, top_v, mat_idx=0, flip=(side > 0))

    return finish_mesh("GlassStatic", bm, mats["Comet_Glass"], parent=chassis_parent, smooth_angle=50.0, collection=col)


def build_lights(chassis_parent, mats, col):
    """
    Build flush conformal individually addressable LED light objects:
    - Headlights (twin sculpted projector LED lenses nested flush inside fender housings)
    - DaytimeRunningLights (sleek conformal LED L-blade strips hugging front fenders)
    - Taillights (paired signature circular red LED rings)
    - BrakeLights (inner circular red LED cores + high-mount 3rd brake bar)
    - ReverseLights (crisp white horizontal inner strips)
    """
    created = {}

    # 1. Headlights (sleek twin circular LED projector optics flush inside almond housings!)
    bm_hl = bmesh.new()
    for side in (-1, 1):
        for lx, lu, rad in ((-2.13, 0.76, 0.034), (-2.00, 0.81, 0.031)):
            y_edge = abs(side_surface_y(lx, z_belt(lx), 1)) * 0.985
            ly = side * lu * y_edge
            lz = hood_surface_z(lx, ly) + 0.007
            # Aim projector cylinders smoothly forward-upward matching fender contour!
            _add_cyl_bm(bm_hl, (lx + 0.018, ly, lz - 0.010), (lx - 0.018, ly, lz + 0.005), rad, rad * 0.85, segs=16, mat_idx=0)
    created["Headlights"] = finish_mesh("Headlights", bm_hl, mats["Comet_Headlights"], parent=chassis_parent, smooth_angle=50.0, collection=col)

    # 2. DaytimeRunningLights (clean continuous sculpted LED boomerang strip along outer-lower brow!)
    bm_drl = bmesh.new()
    for side in (-1, 1):
        pts_drl = []
        for x, u in ((-2.20, 0.70), (-2.12, 0.81), (-2.01, 0.86), (-1.90, 0.875)):
            y = side * u * abs(side_surface_y(x, z_belt(x), 1)) * 0.985
            z = hood_surface_z(x, y) + 0.011
            pts_drl.append((x, y, z))
        for k in range(len(pts_drl) - 1):
            _add_cyl_bm(bm_drl, pts_drl[k], pts_drl[k + 1], 0.0085, 0.0075, segs=10, mat_idx=0)
    created["DaytimeRunningLights"] = finish_mesh("DaytimeRunningLights", bm_drl, mats["Comet_DRL"], parent=chassis_parent, smooth_angle=50.0, collection=col)

    # 3. Taillights (paired signature circular red LED rings)
    bm_tl = bmesh.new()
    for side in (-1, 1):
        cy = side * 0.635
        cz = 0.668
        segs_u, segs_v = 28, 10
        R_maj, r_min = 0.098, 0.020
        ring_grid = []
        for i in range(segs_u):
            a = 2.0 * math.pi * i / segs_u
            ca, sa = math.cos(a), math.sin(a)
            loop = []
            for j in range(segs_v):
                b = 2.0 * math.pi * j / segs_v
                cb, sb = math.cos(b), math.sin(b)
                loop.append(bm_tl.verts.new((2.352 + sb * r_min, cy + ca * (R_maj + cb * r_min), cz + sa * (R_maj + cb * r_min))))
            ring_grid.append(loop)
        for i in range(segs_u):
            la, lb = ring_grid[i], ring_grid[(i + 1) % segs_u]
            for j in range(segs_v):
                jn = (j + 1) % segs_v
                bm_tl.faces.new((la[j], lb[j], lb[jn], la[jn]))
    created["Taillights"] = finish_mesh("Taillights", bm_tl, mats["Comet_Taillights"], parent=chassis_parent, smooth_angle=60.0, collection=col)

    # 4. BrakeLights (inner circular LED brake cores + high-mount 3rd brake bar under rear roof edge)
    bm_bl = bmesh.new()
    for side in (-1, 1):
        _add_cyl_bm(bm_bl, (2.332, side * 0.635, 0.668), (2.362, side * 0.635, 0.668), 0.064, 0.058, segs=22, mat_idx=0)
    _add_box_bm(bm_bl, (0.56, 0.0, 1.218), (0.036, 0.34, 0.018), mat_idx=0, bevel=0.004)
    created["BrakeLights"] = finish_mesh("BrakeLights", bm_bl, mats["Comet_BrakeLights"], parent=chassis_parent, collection=col)

    # 5. ReverseLights (crisp white horizontal inner strips)
    bm_rl = bmesh.new()
    for side in (-1, 1):
        _add_box_bm(bm_rl, (2.356, side * 0.435, 0.630), (0.020, 0.135, 0.028), mat_idx=0, bevel=0.005)
    created["ReverseLights"] = finish_mesh("ReverseLights", bm_rl, mats["Comet_ReverseLights"], parent=chassis_parent, collection=col)

    return created


def build_doors(chassis_parent, mats, col):
    """Build separate hinged driver (`Door_L`) and passenger (`Door_R`) door assemblies."""
    doors = {}
    for name, side in (("Door_L", -1), ("Door_R", 1)):
        hinge_world = Vector((DOOR_X0, side * 0.935, 0.50))
        door_empty = bpy.data.objects.new(name, None)
        door_empty.empty_display_type = "ARROWS"
        door_empty.empty_display_size = 0.25
        door_empty.location = hinge_world
        col.objects.link(door_empty)
        door_empty.parent = chassis_parent

        def loc(x, y, z):
            return (x - hinge_world.x, y - hinge_world.y, z - hinge_world.z)

        # ---- 1. Exterior Door Panel + Aerodynamic Mirror Pod (`Comet_Paint`) ----
        bm_paint = bmesh.new()
        d_xs = [DOOR_X0 + 0.005, -0.70, -0.50, -0.25, 0.02, 0.30, 0.50, DOOR_X1 - 0.005]
        nz = 7
        outer_rings, inner_rings = [], []
        for x in d_xs:
            z0 = DOOR_Z_SILL + 0.005
            z1 = z_belt(x)
            o_ring, i_ring = [], []
            for j in range(nz):
                f = j / (nz - 1)
                z = z0 + (z1 - z0) * f
                y_out = side_surface_y(x, z, side)
                if x < DOOR_X0 + 0.02:
                    y_out -= side * 0.012
                y_in = side * (abs(y_out) - 0.078)
                o_ring.append(bm_paint.verts.new(loc(x, y_out, z)))
                i_ring.append(bm_paint.verts.new(loc(x, y_in, z)))
            outer_rings.append(o_ring)
            inner_rings.append(i_ring)

        for k in range(len(outer_rings) - 1):
            _quad_strip(bm_paint, outer_rings[k], outer_rings[k + 1], mat_idx=0, flip=(side > 0))
        _quad_strip(bm_paint, [r[-1] for r in outer_rings], [r[-1] for r in inner_rings], mat_idx=0, flip=(side < 0))
        _quad_strip(bm_paint, [r[0] for r in outer_rings], [r[0] for r in inner_rings], mat_idx=0, flip=(side > 0))
        _quad_strip(bm_paint, outer_rings[0], inner_rings[0], mat_idx=0, flip=(side > 0))
        _quad_strip(bm_paint, outer_rings[-1], inner_rings[-1], mat_idx=0, flip=(side < 0))

        # Sculpted aerodynamic wing mirror pod mounted cleanly on door corner
        m_pos = loc(-0.56, side * 1.035, 0.855)
        m_mat = Matrix.Translation(m_pos) @ Matrix.Rotation(side * 0.16, 4, "Z") @ Matrix.Diagonal((0.118, 0.082, 0.052, 1.0))
        bmesh.ops.create_icosphere(bm_paint, subdivisions=2, radius=1.0, matrix=m_mat)

        finish_mesh(f"{name}_Paint", bm_paint, mats["Comet_Paint"], parent=door_empty, smooth_angle=36.0, collection=col)

        # ---- 2. Door Trim, Interior Door Card, Armrest, Handle & Mirror Stalk ----
        # Streamlined to 3 slots: 0=Comet_Interior, 1=Comet_ExteriorTrim, 2=Comet_Chrome
        bm_trim = bmesh.new()
        card_rings = []
        for x in d_xs:
            z0 = DOOR_Z_SILL + 0.022
            z1 = z_belt(x) - 0.014
            ring = []
            for j in range(4):
                f = j / 3.0
                z = z0 + (z1 - z0) * f
                y_card = side * (abs(side_surface_y(x, z, side)) - 0.082)
                ring.append(bm_trim.verts.new(loc(x, y_card, z)))
            card_rings.append(ring)
        for k in range(len(card_rings) - 1):
            _quad_strip(bm_trim, card_rings[k], card_rings[k + 1], mat_idx=0, flip=(side < 0))

        arm_y = side * (abs(side_surface_y(-0.10, 0.52, side)) - 0.112)
        _add_box_bm(bm_trim, loc(-0.08, arm_y, 0.52), (0.86, 0.080, 0.052), mat_idx=0, bevel=0.016)
        _add_box_bm(bm_trim, loc(-0.42, arm_y - side * 0.02, 0.61), (0.085, 0.020, 0.022), mat_idx=2, bevel=0.004)

        # Mirror stalk firmly bridging door shoulder to mirror pod
        stalk_base = loc(-0.62, side * (abs(side_surface_y(-0.62, 0.725, side)) - 0.012), 0.728)
        stalk_tip = loc(-0.56, side * 1.005, 0.842)
        _add_cyl_bm(bm_trim, stalk_base, stalk_tip, 0.022, 0.016, segs=10, mat_idx=1)
        _add_box_bm(bm_trim, loc(-0.50, side * 1.035, 0.855), (0.018, 0.132, 0.080), (0.0, 0.0, side * 0.16), mat_idx=1, bevel=0.005)

        # Exterior flush chrome door handle + recessed dark pocket
        hx, hz = 0.44, 0.678
        hy = side_surface_y(hx, hz, side)
        _add_box_bm(bm_trim, loc(hx, hy - side * 0.006, hz), (0.165, 0.022, 0.040), mat_idx=1, bevel=0.006)
        _add_box_bm(bm_trim, loc(hx, hy + side * 0.015, hz), (0.148, 0.018, 0.024), mat_idx=2, bevel=0.006)

        # Beltline weatherstrip seal + thin rear vertical window seal
        for k in range(len(d_xs) - 1):
            xa, xb = d_xs[k], d_xs[k + 1]
            pa = loc(xa, side_surface_y(xa, z_belt(xa), side) * 0.96, z_belt(xa) + 0.004)
            pb = loc(xb, side_surface_y(xb, z_belt(xb), side) * 0.96, z_belt(xb) + 0.004)
            _add_cyl_bm(bm_trim, pa, pb, 0.011, 0.011, segs=6, mat_idx=1)

        finish_mesh(
            f"{name}_Trim",
            bm_trim,
            [mats["Comet_Interior"], mats["Comet_ExteriorTrim"], mats["Comet_Chrome"]],
            parent=door_empty,
            smooth_angle=38.0,
            collection=col,
        )

        # ---- 3. Frameless Curved Door Side Window Glass (meets unified roof_rail_z seamlessly!) ----
        bm_glass = bmesh.new()
        g_xs = [-0.82, -0.60, -0.36, -0.06, 0.24, 0.48, 0.60]
        g_rings = []
        for x in g_xs:
            zb = z_belt(x) - 0.012
            zt = roof_rail_z(x) - 0.022
            yb = side_surface_y(x, z_belt(x), side) * 0.94
            yt = side * (w_roof(x) - 0.005)
            ring = []
            for j in range(4):
                f = j / 3.0
                z = zb + (zt - zb) * f
                y = yb + (yt - yb) * f + side * 0.020 * math.sin(f * math.pi)
                ring.append(bm_glass.verts.new(loc(x, y, z)))
            g_rings.append(ring)
        for k in range(len(g_rings) - 1):
            _quad_strip(bm_glass, g_rings[k], g_rings[k + 1], mat_idx=0, flip=(side > 0))

        finish_mesh(f"{name}_Glass", bm_glass, mats["Comet_Glass"], parent=door_empty, smooth_angle=50.0, collection=col)
        doors[name] = door_empty

    return doors
