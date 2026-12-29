"""
Create all 10 required named interaction, seating, steering, exit, and camera
Empty anchors for T-60 Comet v2 using exact measured geometry coordinates.

Blender Z-up -> glTF/Three.js Y-up mapping:
  (x_bl, y_bl, z_bl) -> (x_three = x_bl, y_three = z_bl, z_three = -y_bl)
"""

import math
import bpy
from comet_interior import DRIVER_Y, PASS_Y, STEERING_PIVOT, STEERING_TILT


def _make_empty(name, location, parent, col, rot_euler=(0.0, 0.0, 0.0), size=0.16):
    emp = bpy.data.objects.new(name, None)
    emp.empty_display_type = "ARROWS"
    emp.empty_display_size = size
    emp.location = location
    emp.rotation_euler = rot_euler
    col.objects.link(emp)
    emp.parent = parent
    return emp


def build_anchors(comet_root, chassis_parent, door_l, col):
    """
    Create all 10 required named Empty anchors that survive glTF 2.0 export cleanly:
      - Anchor_SeatDriver       (seated character hip anchor on ChassisBody)
      - Anchor_SeatPassenger    (passenger hip anchor on ChassisBody)
      - Anchor_InteractDriver   (external driver-door interaction prompt & LOS target)
      - Anchor_HandleDriver     (parented to Door_L so it moves dynamically with the door!)
      - Anchor_EntryDriver      (character approach stand point outside driver door)
      - Anchor_ExitDriver       (primary driver-side exit stand point)
      - Anchor_ExitPassenger    (fallback passenger-side exit stand point)
      - Anchor_ExitRear         (fallback rear bumper exit stand point)
      - Anchor_Steering         (steering wheel center & tilt orientation)
      - Anchor_CameraTarget     (third-person driving chase camera look-at aim point)
    """
    anchors_group = _make_empty("Anchors", (0.0, 0.0, 0.0), comet_root, col, size=0.25)

    anchors = {}

    # Seat hip anchors on ChassisBody (so seated protagonist rides suspension pitch/roll!)
    # Facing -X in Blender (Wait: Meridian faces -Y in Blender -> rotate -90 deg around Z to face -X!)
    anchors["Anchor_SeatDriver"] = _make_empty(
        "Anchor_SeatDriver",
        (0.20, DRIVER_Y, 0.375),
        chassis_parent,
        col,
        rot_euler=(0.0, 0.0, -math.pi * 0.5),
    )
    anchors["Anchor_SeatPassenger"] = _make_empty(
        "Anchor_SeatPassenger",
        (0.20, PASS_Y, 0.375),
        chassis_parent,
        col,
        rot_euler=(0.0, 0.0, -math.pi * 0.5),
    )

    # Steering wheel anchor matching SteeringWheel pivot & 22-deg tilt
    anchors["Anchor_Steering"] = _make_empty(
        "Anchor_Steering",
        tuple(STEERING_PIVOT),
        chassis_parent,
        col,
        rot_euler=(0.0, STEERING_TILT, 0.0),
    )

    # Handle anchor parented DIRECTLY to Door_L so it rotates with Door_L when opening!
    # Door_L hinge is at (-0.84, -0.935, 0.50); exterior handle is at world (+0.44, -0.96, 0.675)
    hinge = door_l.location
    anchors["Anchor_HandleDriver"] = _make_empty(
        "Anchor_HandleDriver",
        (0.44 - hinge.x, -0.965 - hinge.y, 0.675 - hinge.z),
        door_l,
        col,
        size=0.12,
    )

    # External interaction target & approach / exit anchors under Anchors (CometRoot ground space)
    # Driver side is Blender -Y (Three.js +Z)
    anchors["Anchor_InteractDriver"] = _make_empty(
        "Anchor_InteractDriver",
        (0.05, -0.98, 0.78),
        anchors_group,
        col,
    )
    anchors["Anchor_EntryDriver"] = _make_empty(
        "Anchor_EntryDriver",
        (0.10, -1.50, 0.0),
        anchors_group,
        col,
        rot_euler=(0.0, 0.0, math.pi),  # Facing +Y_bl (-Z_three, into driver door)
    )
    anchors["Anchor_ExitDriver"] = _make_empty(
        "Anchor_ExitDriver",
        (0.10, -1.54, 0.0),
        anchors_group,
        col,
    )
    anchors["Anchor_ExitPassenger"] = _make_empty(
        "Anchor_ExitPassenger",
        (0.10, 1.54, 0.0),
        anchors_group,
        col,
    )
    anchors["Anchor_ExitRear"] = _make_empty(
        "Anchor_ExitRear",
        (3.05, 0.0, 0.0),
        anchors_group,
        col,
    )
    anchors["Anchor_CameraTarget"] = _make_empty(
        "Anchor_CameraTarget",
        (0.0, 0.0, 1.18),
        anchors_group,
        col,
    )

    return anchors

