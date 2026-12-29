"""Author in-place clips in a common bind space. Axes are Y up and +Z forward."""

from math import cos, pi, sin, sqrt

import numpy as np
from scipy.interpolate import CubicHermiteSpline
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation as R
from scipy.spatial.transform import Slerp

side_name = [(1, "Left"), (-1, "Right")]
rig = {}


def joint(name, parent, x, y, z):
    rig[name] = (parent, np.array([x, y, z], float))


joint("Hips", None, 0, 0.998, 0)
joint("Spine02", "Hips", 0, 1.124, -0.006)
joint("Spine01", "Spine02", 0, 1.246, -0.011)
joint("Spine", "Spine01", 0, 1.369, -0.017)
joint("Pack", "Spine", 0, 1.362, -0.139)
joint("neck", "Spine", 0, 1.434, -0.019)
joint("Head", "neck", 0, 1.535, 0.004)
for sign, side in side_name:
    joint(side + "Shoulder", "Spine", sign * 0.041, 1.394, -0.018)
    joint(side + "Arm", side + "Shoulder", sign * 0.189, 1.395, -0.034)
    joint(side + "ForeArm", side + "Arm", sign * 0.31, 1.186, -0.018)
    joint(side + "Hand", side + "ForeArm", sign * 0.447, 1.004, 0.009)
    joint(side + "UpLeg", "Hips", sign * 0.092, 0.924, 0)
    joint(side + "Leg", side + "UpLeg", sign * 0.126, 0.535, 0.029)
    joint(side + "Foot", side + "Leg", sign * 0.148, 0.102, -0.031)
    joint(side + "ToeBase", side + "Foot", sign * 0.164, 0.041, 0.174)


def unit(v):
    return v / np.linalg.norm(v)


def smooth(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


def rot(pitch=0, yaw=0, roll=0):
    return R.from_euler("YXZ", [yaw, pitch, roll])


def P(name):
    return rig[name][1]


def offset(name):
    return P(name) - P(rig[name][0])


def aim(d):
    down = unit(d)
    side = unit(np.cross([0, 0, 1], down))
    return R.from_matrix(np.column_stack([side, -down, np.cross(down, side)]))


def from_to(a, b):
    a, b = unit(a), unit(b)
    return R.from_quat(np.r_[np.cross(a, b), 1.0 + a @ b])


class Pose:
    def __init__(self):
        self.p = {}
        self.q = {}
        self.local = {}

    def set(self, bone, world, p=None):
        parent = rig[bone][0]
        self.q[bone] = world
        self.p[bone] = self.p[parent] + self.q[parent].apply(offset(bone)) if parent else p
        self.local[bone] = self.q[parent].inv() * world if parent else world

    def leg(self, sign, side, goal, pitch, toe, yaw):
        thigh, shin, foot = side + "UpLeg", side + "Leg", side + "Foot"
        hip = self.p["Hips"] + self.q["Hips"].apply(offset(thigh))
        d = goal - hip
        axis = unit(d)
        a, b = np.linalg.norm(offset(shin)), np.linalg.norm(offset(foot))
        dist = min(np.linalg.norm(d), a + b - 0.0002)
        along = (dist * dist + a * a - b * b) / (2 * dist)
        pole = np.array([0.13 * sign, 0, 1])
        knee = (
            hip + along * axis + unit(pole - axis * (pole @ axis)) * sqrt(max(0, a * a - along * along))
        )
        self.set(thigh, aim(knee - hip) * aim(offset(shin)).inv())
        self.set(shin, aim(goal - knee) * aim(offset(foot)).inv())
        self.set(foot, rot(pitch, yaw))
        self.set(side + "ToeBase", rot(pitch - toe, yaw))


def upper_swing(source, action):
    """Retarget the source shoulder/elbow paths without importing root drift or scales."""
    clip = next(a for a in source.g["animations"] if a["name"] == action)
    tracks = {}
    for c in clip["channels"]:
        if c["target"]["path"] != "rotation":
            continue
        i = c["target"]["node"]
        s = clip["samplers"][c["sampler"]]
        t = source.arr(s["input"]).ravel()
        tracks[i] = Slerp(t / t[-1], R.from_quat(source.arr(s["output"])))

    def sample(sign, u):
        # Both arms are sampled from the same side half a stride apart to remove asymmetry.
        phase = (u + 0.196) % 1
        m = R.identity()
        for i in (23, 22, 21, 20, 11, 10):
            m = m * tracks[i](phase)
        arm = m.apply([0, 1, 0])
        forearm = (m * tracks[9](phase)).apply([0, 1, 0])
        return arm * np.array([sign, 1, 1]), forearm * np.array([sign, 1, 1])

    return sample


# One stride comprises two steps. The stance portion translates at minus game speed.
gaits = {
    "WALK": (0.89, 1.8, 0.555, 0.349, 0.275),
    "RUN": (0.675, 3.8, 0.312, 0.265, 0.18),
    "SPRINT": (0.548, 6.8, 0.239, 0.24, 0.115),
}


def footpath(kind, u):
    period, speed, stance, lead, heel = gaits[kind]
    length = period * speed
    push = {"WALK": 0.86, "RUN": 1.025, "SPRINT": 1.149}[kind]
    pivot = 0.204

    def lift(p):
        # Roll over the heel, then over the ball of the foot.
        r = pivot if p >= 0 else -0.079
        return np.array([0.102 * cos(p) + r * sin(p), r * (1 - cos(p)) + 0.102 * sin(p)])

    if u < stance:
        t = u / stance
        p = push * smooth((t - 0.655) / 0.345) - heel * (1 - smooth(t / 0.267))
        dy, dz = lift(p)
        return dy, lead - u * length + dz, p, max(0, p) * 0.77
    y0, z0 = lift(push)
    y1, z1 = lift(-heel)
    start = [y0, lead - stance * length + z0, push]
    end = [y1, lead + z1, -heel]
    if kind == "WALK":
        keys = [start, [0.267, -0.382, 1.033], [0.195, -0.058, 0.508], [0.158, 0.261, -0.149], end]
    elif kind == "RUN":
        keys = [start, [0.512, -0.529, 1.35], [0.493, -0.17, 1.1], [0.281, 0.247, 0.184], end]
    else:
        keys = [start, [0.571, -0.59, 1.517], [0.576, -0.146, 1.296], [0.342, 0.293, 0.269], end]
    t = (u - stance) / (1 - stance)
    knots = [0, 0.23, 0.46, 0.743, 1]
    slopes = np.gradient(keys, knots, axis=0)
    slopes[0] = [0.66, -length * (1 - stance) * 0.61, 0.58]
    slopes[-1] = [-0.19, -length * (1 - stance), -0.15]
    y, z, p = CubicHermiteSpline(knots, keys, slopes)(t)
    return y, z, p, push * 0.77 * (1 - smooth(t / 0.157))


def frame(kind, t, swings):
    gait = kind in gaits
    run = kind == "RUN"
    walk = kind == "WALK"
    jump = kind == "JUMP_START"
    flying = kind == "AIRBORNE"
    land = kind == "LAND"
    turn = 1 if kind == "TURN_LEFT" else -1 if kind == "TURN_RIGHT" else 0
    lookup = kind == "LOOK_UP"
    a = 2 * pi * t
    weight = sin(a)
    breath = sin(2 * a + 0.72)
    compress = sin(t * pi) ** 1.6 if jump else sin(pi * t**0.63) ** 2 if land else 0
    reach = smooth((t - 0.51) / 0.49) if jump else 1 if flying else 0
    pose = Pose()
    h = 0.987 + 0.0026 * breath - 0.104 * compress
    sway = 0.012 * weight
    twist = 0.021 * weight
    bank = 0.012 * weight
    lean = 0.025 + 0.007 * breath + 0.211 * compress
    chest = -0.012 * weight
    if gait:
        # Hips are lowest during load acceptance and rise into the flight phase.
        double = cos(2 * a - (0.83 if walk else 1.49))
        h = 0.952 - 0.028 * double if walk else 0.938 - 0.053 * double if run else 0.93 - 0.066 * double
        sway = (0.032 if walk else 0.015) * sin(a + 0.107)
        twist = -(0.134 if walk else 0.173 if run else 0.205) * cos(a - 0.07)
        bank = 0.049 * sin(a + 0.19)
        lean = (0.061 if walk else 0.213 if run else 0.341) + 0.019 * double
        chest = -twist * (1.09 if walk else 1.423)
    if turn:
        bank = 0.048 * turn * sin(pi * t)
        twist = 0.161 * turn * sin(a)
        chest = 0.29 * turn * sin(pi * t)
        h -= 0.04 * sin(pi * t)
    if flying:
        h -= 0.046 * sin(pi * t)
        lean += 0.122 * sin(pi * t)
        chest = -0.164 * sin(pi * t)
    if lookup:
        lean -= 0.175
    root = np.array([sway, h, -0.01 - 0.064 * compress])
    hip_rotation = rot(lean * 0.39, twist, bank)
    goals = {}
    for sign, side in side_name:
        u = (t + (0 if sign == 1 else 0.5)) % 1.0
        y, z, p, toe = 0.102, -0.027 + sign * 0.018, 0, 0
        width = 0.126
        if gait:
            y, z, p, toe = footpath(kind, u)
            width = 0.085 if walk else 0.071
        if turn:
            step = sin(pi * u * 2) ** 2 if u < 0.5 else 0
            y += 0.095 * step
            z += sign * turn * 0.088 * sin(a)
        if flying:
            k = sin(pi * t)
            y += k * (0.166 if sign == 1 else 0.229)
            z += k * (0.191 if sign == 1 else -0.344)
            p += k * (0.29 if sign == 1 else 1.02)
        elif jump:
            y += 0.036 * reach
            p += 0.184 * reach
        goal = np.array([sign * width, y, z])
        goals[side] = (goal, p, toe, sign * (0.024 if not gait else -0.058))
        if gait:
            v = hip_rotation.apply(offset(side + "UpLeg"))
            diff = goal - root - v
            span = np.linalg.norm(offset(side + "Leg")) + np.linalg.norm(offset(side + "Foot")) - 0.001
            if u < gaits[kind][2] + 0.06 or u > 0.89:
                root[1] = min(root[1], y - v[1] + sqrt(max(0.15, span**2 - diff[0] ** 2 - diff[2] ** 2)))
    pose.set("Hips", hip_rotation, root)
    for sign, side in side_name:
        pose.leg(sign, side, *goals[side])
    for amount, bone in zip([0.31, 0.65, 1], ["Spine02", "Spine01", "Spine"]):
        pose.set(
            bone,
            rot(
                lean * (0.39 + 0.61 * amount),
                twist + (chest - twist) * amount,
                bank * (1 - 1.51 * amount),
            ),
        )
    pose.set("Pack", pose.q["Spine"])
    glance = 0.129 * sin(a) * (0.5 + 0.5 * sin(a * 2)) if not gait else chest * 0.185
    look = -0.717 if lookup else 0.03 + 0.023 * sin(a + 0.7) + lean * 0.15
    pose.set("neck", rot(0.49 * lean + 0.51 * look, 0.58 * glance + 0.42 * chest, -bank * 0.25))
    pose.set("Head", rot(look, glance + 0.21 * turn * sin(pi * t), -0.19 * bank))
    for sign, side in side_name:
        u = (t + (0 if sign == 1 else 0.5)) % 1.0
        c = cos(2 * pi * u)
        shoulder = pose.q["Spine"] * rot(0, 0.011 * sign, sign * (-0.053 + 0.017 * breath))
        pose.set(side + "Shoulder", shoulder)
        swing = 0.061 + 0.036 * weight * sign
        bend = 0.216
        spread = 0.277 + 0.025 * sign * weight
        if gait:
            swing = 0.452 * c + 0.074 if walk else (0.849 if run else 1.027) * c + 0.273
            bend = 0.228 - 0.122 * c if walk else 1.173 - 0.295 * c if run else 1.389 - 0.299 * c
            spread = 0.184 + 0.065 * (1 - c)
        if jump or land or flying:
            k = sin(pi * t) if flying else compress
            swing += 0.73 * compress - 0.22 * reach + sign * 0.584 * k
            spread += 0.476 * k
            bend += 0.362 * k
        if turn:
            swing += 0.268 * sign * turn * sin(pi * t)
        upper = rot(swing, 0, sign * spread).apply([0, -1, 0])
        lower = rot(
            swing - bend, sign * (-0.242 if gait else 0.035), sign * (0.015 if gait else -0.005)
        ).apply([0, -1, 0])
        if gait:
            a0, a1 = swings["walk" if walk else "run"](sign, u)
            upper = unit(0.71 * upper + 0.29 * a0)
            lower = unit(0.755 * lower + 0.245 * a1)
        arm = from_to(offset(side + "ForeArm"), upper)
        elbow = from_to(arm.apply(offset(side + "Hand")), lower) * arm
        pose.set(side + "Arm", arm)
        pose.set(side + "ForeArm", elbow)
        pose.set(side + "Hand", elbow * rot(-0.048, sign * 0.068, -sign * 0.111))
    return pose


def clips(model, source):
    swings = {name: upper_swing(source, name) for name in ("walk", "run")}
    durations = dict(
        IDLE=5.4,
        WALK=0.89,
        RUN=0.675,
        SPRINT=0.548,
        JUMP_START=0.147,
        AIRBORNE=0.637,
        LAND=0.269,
        TURN_LEFT=0.34,
        TURN_RIGHT=0.34,
        LOOK_UP=4.4,
    )
    for kind, duration in durations.items():
        count = 48 if kind in gaits else 66 if duration > 2 else 26
        poses = [frame(kind, j / count, swings) for j in range(count + 1)]
        times = np.linspace(0, duration, count + 1)
        points = [p.p["Hips"] for p in poses]
        tracks = {("Hips", "translation"): np.array(points)}
        for bone in rig:
            if bone == "Pack":
                continue
            q = np.array([p.local[bone].as_quat() for p in poses])
            for j in range(count):
                if q[j] @ q[j + 1] < 0:
                    q[j + 1] *= -1
            if kind in gaits:
                smoothed = gaussian_filter1d(q[:-1], 0.71, axis=0, mode="wrap")
                q = R.from_quat(np.vstack([smoothed, smoothed[0]])).as_quat()
            tracks[(bone, "rotation")] = q
        model.animate(kind, times, tracks)
