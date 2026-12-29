"""Sewn features and hardware. Batch into a single extra skinned primitive."""

from math import cos, pi, sin

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree


def unit(v):
    return v / np.linalg.norm(v)


def details(model):
    positions, shading, colors, weights, indices = [], [], [], [], []
    pos, w = model.surface
    tree = cKDTree(pos)

    def add(p, n, color, bone):
        positions.append(p)
        shading.append(n)
        colors.append([(int(color[i : i + 2], 16) / 255) ** 2.2 for i in [0, 2, 4]])
        if bone:
            wt = np.zeros(len(model.bones))
            wt[model.bones.index(bone)] = 1
        else:
            d, i = tree.query(p, k=5)
            wt = np.average(w[i], weights=1 / (d + 0.002), axis=0)
        weights.append(wt)

    def strip(start, sides):
        for j in range(sides):
            a = start + j
            b = start + (j + 1) % sides
            indices.extend([[a, b, b + sides], [a, b + sides, a + sides]])

    def cord(path, radius, color, bone=None, rings=8, sides=7):
        line = CubicSpline(np.linspace(0, 1, len(path)), path)
        ref = np.array([0, 0, 1.0])
        for i, t in enumerate(np.linspace(0, 1, rings)):
            center = line(t)
            tangent = unit(line(t, 1))
            a = unit(np.cross(tangent, ref))
            ref = unit(np.cross(a, tangent))
            start = len(positions)
            for j in range(sides):
                theta = 2 * pi * j / sides
                n = cos(theta) * ref + sin(theta) * a
                add(center + n * radius, n, color, bone)
            if i:
                strip(start - sides, sides)

    # Rounded gussets with a flat centre panel and a bevel along all four edges.
    def panel(center, size, color, bone, axis=0):
        x, y, z = size
        for i, (depth, scale, tip) in enumerate(
            [(-1, 0.76, -1), (-0.65, 1, -0.16), (0.66, 1, 0.19), (0.99, 0.83, 1), (1, 0.02, 1)]
        ):
            start = len(positions)
            for j in range(12):
                a = (j + 0.5) * pi / 6
                dy, dz = sin(a), cos(a)
                y0, z0 = np.sign(dy) * abs(dy) ** 0.39, np.sign(dz) * abs(dz) ** 0.39
                v = [depth * x, scale * y0 * y, scale * z0 * z]
                k = 0.12 if abs(tip) == 1 else 1
                n = [tip, k * y0**5, k * z0**5]
                add(np.array(center) + np.roll(v, axis), unit(np.roll(n, axis)), color, bone)
            if i:
                strip(start - 12, 12)
                for tri in indices[-24:]:
                    tri.reverse()

    for sign, side in [(1, "Left"), (-1, "Right")]:
        cord(
            [
                (sign * 0.031, 1.439, 0.068),
                (sign * 0.034, 1.424, 0.094),
                (sign * 0.04, 1.325, 0.131),
                (sign * 0.053, 1.236 + 0.017 * sign, 0.151),
            ],
            0.0049,
            "f2c76d",
            rings=13,
        )
        cord(
            [(sign * 0.053, 1.24 + 0.017 * sign, 0.151), (sign * 0.055, 1.208 + 0.017 * sign, 0.155)],
            0.0062,
            "95733d",
            rings=3,
        )
        panel((sign * 0.032, 1.433, 0.085), (0.005, 0.009, 0.009), "87612d", "Spine", 2)
        for j in range(4):
            z = 0.083 + 0.012 * j
            y = 0.114 - 0.009 * j
            x = 0.155 + 0.0028 * j
            cord(
                [
                    (sign * (x - 0.036), y - 0.014, z - 0.004),
                    (sign * x, y, z),
                    (sign * (x + 0.036), y - 0.014, z + 0.004),
                ],
                0.0038,
                "c3c8cd",
                side + "Foot",
                6,
                6,
            )
        panel((sign * 0.174, 0.706, 0.006), (0.024, 0.088, 0.074), "242c3a", side + "UpLeg")
        panel((sign * 0.187, 0.761, 0.006), (0.017, 0.031, 0.079), "303847", side + "UpLeg")
        cord(
            [(sign * 0.204, 0.74, -0.061), (sign * 0.206, 0.739, 0.006), (sign * 0.204, 0.74, 0.073)],
            0.00165,
            "505566",
            side + "UpLeg",
            5,
        )
        for z in [-0.044, 0.052]:
            panel((sign * 0.205, 0.754, z), (0.002, 0.006, 0.006), "161c25", side + "UpLeg")
    # Front pouch zip, welt, runner, loop and leather tab.
    path = np.array(
        [
            [-0.148, 1.168, -0.247],
            [-0.12, 1.18, -0.291],
            [-0.078, 1.188, -0.31],
            [0, 1.19, -0.326],
            [0.078, 1.188, -0.31],
            [0.12, 1.18, -0.291],
            [0.148, 1.168, -0.247],
        ]
    )
    cord(path, 0.007, "10131a", "Pack", 29)
    cord(path + [0, 0.001, -0.005], 0.003, "65696e", "Pack", 29)
    panel((0.079, 1.185, -0.318), (0.007, 0.01, 0.008), "929698", "Pack", 2)
    cord(
        [(0.079, 1.182, -0.321), (0.077, 1.167, -0.326), (0.071, 1.153, -0.321)],
        0.004,
        "73757a",
        "Pack",
        5,
    )
    panel((0.069, 1.145, -0.32), (0.004, 0.018, 0.007), "75513a", "Pack", 2)
    panel((0, 1.339, -0.242), (0.007, 0.018, 0.028), "181e26", "Pack", 2)
    cord(
        [
            (-0.016, 1.333, -0.25),
            (-0.004, 1.346, -0.25),
            (0.003, 1.338, -0.25),
            (0.009, 1.342, -0.25),
            (0.017, 1.333, -0.25),
        ],
        0.0026,
        "d5aa64",
        "Pack",
        10,
    )
    model.primitive(
        np.array(positions),
        np.array(shading),
        np.zeros((len(positions), 2)),
        np.array(colors),
        np.array(weights),
        indices,
        model.material("Binding, stitching and hardware", 0.708, 0.067),
    )
