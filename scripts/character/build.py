"""Compile the two CC0 sources to one metre-scale, Y-up skinned binary glTF."""

import json
import struct
import sys
from io import BytesIO
from pathlib import Path

import bpy  # isort: skip  # Initialize Blender before importing its bmesh submodule.
import bmesh
import numpy as np
from motion import clips, rig, side_name
from PIL import Image
from scipy.spatial import cKDTree


class Source:
    def __init__(self, path):
        content = path.read_bytes()
        size = struct.unpack_from("<I", content, 12)[0]
        self.g = g = json.loads(content[20 : 20 + size])
        self.bin = content[28 + size :]
        skin = g["skins"][0]
        self.bones = [g["nodes"][n]["name"] for n in skin["joints"]]
        part = g["meshes"][0]["primitives"][0]
        self.indices = self.arr(part["indices"]).reshape((-1, 3))
        for key, index in part["attributes"].items():
            setattr(self, key, self.arr(index))
        self.xyz = self.POSITION.astype(float)
        self.bind = np.linalg.inv(
            self.arr(skin["inverseBindMatrices"]).reshape((-1, 4, 4)).transpose(0, 2, 1)
        )
        self.albedo = np.asarray(Image.open(BytesIO(self.texture(0))))

    def texture(self, i):
        return self.view(self.g["images"][self.g["textures"][i]["source"]]["bufferView"])

    def view(self, i):
        v = self.g["bufferViews"][i]
        j = v.get("byteOffset", 0)
        return self.bin[j : j + v["byteLength"]]

    def arr(self, i):
        a = self.g["accessors"][i]
        size = dict(VEC3=3, VEC2=2, VEC4=4, MAT4=16, SCALAR=1)[a["type"]]
        typ = {5123: "<u2", 5125: "<u4", 5126: "<f4", 5121: "<u1"}[a["componentType"]]
        stride = self.g["bufferViews"][a["bufferView"]].get("byteStride", size * np.dtype(typ).itemsize)
        return np.ndarray(
            (a["count"], size),
            typ,
            self.view(a["bufferView"]),
            a.get("byteOffset", 0),
            strides=(stride, np.dtype(typ).itemsize),
        )

    def sample(self, uv):
        u, v = ((uv % 1) * self.albedo.shape[1::-1]).astype(int).T
        return self.albedo[v, u, :3] / 255.0


class Model:
    def __init__(self):
        self.data = bytearray()
        self.parts = []
        self.g = dict(
            asset={"version": "2.0", "generator": "T−60 / character workshop"},
            scenes=[{"nodes": [0, 1]}],
            scene=0,
            meshes=[dict(name="Meridian", primitives=self.parts)],
            skins=[],
            animations=[],
            images=[],
            textures=[],
            materials=[],
            bufferViews=[],
            accessors=[],
            nodes=[dict(name="Protagonist", mesh=0, skin=0)],
        )
        self.bones = list(rig)
        for name, (parent, pos) in rig.items():
            local = pos - rig[parent][1] if parent else pos
            node = dict(name=name, translation=local.tolist())
            children = [self.bones.index(k) + 1 for k, (p, _) in rig.items() if p == name]
            if children:
                node["children"] = children
            self.g["nodes"].append(node)
        inverse = np.repeat(np.eye(4)[None], len(rig), axis=0)
        inverse[:, 3, :3] = [-v[1] for v in rig.values()]
        self.g["skins"].append(
            dict(
                joints=list(range(1, len(rig) + 1)),
                skeleton=1,
                inverseBindMatrices=self.add(inverse.reshape(-1, 16)),
            )
        )

    def view(self, raw):
        self.data += bytes(-len(self.data) % 4)
        self.g["bufferViews"].append(dict(buffer=0, byteOffset=len(self.data), byteLength=len(raw)))
        self.data.extend(raw)
        return len(self.g["bufferViews"]) - 1

    def add(self, data, dtype="<f4", bounds=False):
        arr = np.asarray(data, dtype)
        if arr.ndim == 1:
            arr = arr[:, None]
        assert np.isfinite(arr).all()
        a = dict(
            bufferView=self.view(arr.tobytes()),
            count=len(arr),
            type={1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4", 16: "MAT4"}[arr.shape[1]],
            componentType={"<f4": 5126, "<u2": 5123, "u1": 5121}[dtype],
        )
        if bounds:
            a.update(min=arr.min(0).tolist(), max=arr.max(0).tolist())
        self.g["accessors"].append(a)
        return len(self.g["accessors"]) - 1

    def texture(self, source, i):
        tex = self.g["textures"]
        tex.append(dict(source=len(tex)))
        self.g["images"].append(dict(mimeType="image/jpeg", bufferView=self.view(source.texture(i))))
        return dict(index=len(tex) - 1)

    def material(self, name, rough=0.86, metal=0, normal=None, albedo=None):
        pbr = dict(roughnessFactor=rough, metallicFactor=metal)
        mat = dict(name=name, pbrMetallicRoughness=pbr, doubleSided=True)
        if normal:
            mat["normalTexture"] = normal
        if albedo:
            pbr["baseColorTexture"] = albedo
        self.g["materials"].append(mat)
        return len(self.g["materials"]) - 1

    def primitive(self, pos, norm, uv, color, weights, faces, mat):
        index, tri = np.unique(np.asarray(faces).ravel(), return_inverse=True)
        weights = weights[index]
        joints = np.argsort(-weights, axis=1)[:, :4]
        values = np.take_along_axis(weights, joints, 1)
        assert np.all(values.sum(1) > 0.001)
        values[values < 1e-7] = 0
        values /= values.sum(1, keepdims=True)
        joints[values == 0] = 0
        attrs = dict(
            POSITION=self.add(pos[index], bounds=True),
            NORMAL=self.add(norm[index]),

            COLOR_0=self.add(color[index]),
            JOINTS_0=self.add(joints, "u1"),
            WEIGHTS_0=self.add(values),
        )
        if "normalTexture" in self.g["materials"][mat]:
            attrs["TEXCOORD_0"] = self.add(uv[index])
            attrs["TANGENT"] = self.add(tangents(pos[index], norm[index], uv[index], tri.reshape(-1, 3)))
        assert len(index) < 65536
        indices = self.add(tri, "<u2")
        for accessor in attrs.values():
            self.g["bufferViews"][self.g["accessors"][accessor]["bufferView"]]["target"] = 34962
        self.g["bufferViews"][self.g["accessors"][indices]["bufferView"]]["target"] = 34963
        self.parts.append(dict(material=mat, attributes=attrs, indices=indices))
        print(self.g["materials"][mat]["name"], len(tri) // 3, "triangles")

    def animate(self, name, times, tracks):
        a = dict(name=name, samplers=[], channels=[])
        time = self.add(times, bounds=True)
        for (bone, path), values in tracks.items():
            a["channels"].append(
                dict(sampler=len(a["samplers"]), target=dict(node=1 + self.bones.index(bone), path=path))
            )
            a["samplers"].append(dict(input=time, output=self.add(values)))
        self.g["animations"].append(a)

    def save(self, path):
        self.data += bytes(-len(self.data) % 4)
        self.g["buffers"] = [{"byteLength": len(self.data)}]
        header = json.dumps(self.g, separators=(",", ":")).encode()
        header += b" " * (-len(header) % 4)
        path.write_bytes(
            struct.pack("<4sIIII", b"glTF", 2, len(header) + len(self.data) + 28, len(header), 0x4E4F534A)
            + header
            + struct.pack("<I4s", len(self.data), b"BIN\0")
            + self.data
        )


def simplify(s, mask, budget):
    """Weld UV splits before quadric collapse. Split the loops again for glTF."""
    mesh = bpy.data.meshes.new("source")
    f = s.indices[mask[s.indices].all(1)]
    mesh.from_pydata(s.xyz.tolist(), [], f.tolist())
    uv = mesh.uv_layers.new()
    uv.data.foreach_set("uv", np.ascontiguousarray(s.TEXCOORD_0[f.ravel()]).ravel())
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.000008)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("retopology", mesh)
    bpy.context.collection.objects.link(obj)
    d = obj.modifiers.new("Reduce", "DECIMATE")
    d.ratio = min(1, budget / len(mesh.polygons))
    d.use_collapse_triangulate = True
    result = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    coords = np.empty((len(result.vertices), 3), np.float32)
    coords_uv = np.empty((len(result.loops), 2), np.float32)
    idx = np.empty(len(result.loops), np.int32)
    result.vertices.foreach_get("co", coords.ravel())
    result.loops.foreach_get("vertex_index", idx)
    result.uv_layers[0].data.foreach_get("uv", coords_uv.ravel())
    _, keep, tri = np.unique(
        np.c_[idx, coords_uv.round(6)], return_index=True, return_inverse=True, axis=0
    )
    return coords[idx[keep]].astype(float), coords_uv[keep], tri.reshape(-1, 3)


def sat(x):
    return np.clip(x, 0, 1)


def smooth(x):
    x = sat(x)
    return x * x * (3 - 2 * x)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-10)


def linear(rgb):
    c = sat(rgb)
    return np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def tangents(pos, normal, uv, faces):
    """Orthonormal tangent basis on the final UV-split vertices, including mirrored islands."""
    a, b, c = faces.T
    e1, e2 = pos[b] - pos[a], pos[c] - pos[a]
    u1, v1 = (uv[b] - uv[a]).T
    u2, v2 = (uv[c] - uv[a]).T
    orientation = np.sign(u1 * v2 - u2 * v1)[:, None]
    along_u = unit(e1 * v2[:, None] - e2 * v1[:, None]) * orientation
    along_v = unit(e2 * u1[:, None] - e1 * u2[:, None]) * orientation
    tangent, bitangent = np.zeros_like(pos), np.zeros_like(pos)
    for idx in (a, b, c):
        np.add.at(tangent, idx, along_u)
        np.add.at(bitangent, idx, along_v)
    tangent -= normal * np.sum(normal * tangent, axis=1)[:, None]
    flat = np.linalg.norm(tangent, axis=1) < 1e-7
    axis = np.eye(3)[np.argmin(abs(normal[flat]), axis=1)]
    tangent[flat] = np.cross(normal[flat], axis)
    tangent = unit(tangent)
    sign = np.where(np.sum(np.cross(normal, tangent) * bitangent, axis=1) < 0, -1, 1)
    return np.c_[tangent, sign]


def normals(pos, faces):
    coords, ind = np.unique(pos.round(6), axis=0, return_inverse=True)
    a, b, c = pos[faces.T]
    n = unit(np.cross(b - a, c - a))
    out = np.zeros_like(coords)
    for idx in faces.T:
        np.add.at(out, ind[idx], n)
    out = unit(out[ind])
    out[np.linalg.norm(out, axis=1) < 0.5] = [0, 1, 0]
    return out


def garment(p):
    x, y, z = p.T
    upper = smooth((y - 0.81) / 0.4)
    # Increase shoulder breadth and leg length. Taper the ankles around each shin.
    w = 1.06 + 0.078 * upper
    taper = 1 - 0.205 * smooth((0.48 - y) / 0.25) * smooth((y - 0.1) / 0.09)
    px = (x * taper + np.sign(x) * (0.14 - 0.06 * y) * (1 - taper)) * w
    py = np.interp(y, [0, 0.13, 0.505, 0.85, 1.32, 1.47], [0, 0.132, 0.536, 0.921, 1.393, 1.543])
    pz = (z - 0.065) * (1 + 0.06 * upper) * taper
    load = smooth((-z - 0.05) / 0.083) * smooth((1.435 - y) / 0.076)
    px *= 1 - 0.18 * load
    pz += load * 0.036
    py += load * (1.285 - y) * 0.171
    return np.column_stack((px, py, pz))


def seam(p, uv, faces, height):
    """Insert an edge loop so the fabric colour break follows a clean hem."""
    y = p[faces, 1]
    cross = (y.min(1) < height) & (y.max(1) > height) & (abs(p[faces, 0]).max(1) < 0.27)
    verts = list(p)
    uvs = list(uv)
    out = list(faces[~cross])
    for face in faces[cross]:
        low = p[face, 1] < height
        a, b, c = np.roll(face, -np.flatnonzero(low == (low.sum() == 1))[0])
        for end in (b, c):
            t = (height - p[a, 1]) / (p[end, 1] - p[a, 1])
            verts.append(p[a] + t * (p[end] - p[a]))
            uvs.append(uv[a] + t * (uv[end] - uv[a]))
        n = len(verts) - 2
        out.extend([[a, n, n + 1], [n, b, c], [n, c, n + 1]])
    return np.array(verts), np.array(uvs), np.array(out)


def clothing(model, s):
    x, y, z = s.xyz.T
    keep = (
        (y < 1.46)
        & ~((y > 1.384) & (abs(x) < 0.075) & (z > 0.005) & (z < 0.102))
        & ~((y > 1.426) & (z > 0.101) & (abs(x) < 0.098))
    )
    p, uv, f = simplify(s, keep, 32900)
    p, uv, f = seam(p, uv, f, 0.846)
    p, uv, f = seam(p, uv, f, 0.106)
    pos = garment(p)
    x, y, z = p.T
    rgb = s.sample(uv)
    r, g, b = rgb.T
    # Transfer the original weights using four nearby samples on the garment.
    dist, ids = cKDTree(s.xyz).query(p, k=4)
    falloff = 1 / (dist + 0.0005) ** 2
    falloff /= falloff.sum(1)[:, None]
    w = np.zeros((len(p), len(rig)))
    for i, bone in enumerate(s.bones):
        if bone in rig:
            a = np.sum(s.WEIGHTS_0 * (s.JOINTS_0 == i), axis=1)
            w[:, model.bones.index(bone)] = np.sum(a[ids] * falloff, axis=1)

    def bind(bone, amount):
        w[:] *= 1 - amount[:, None]
        w[:, model.bones.index(bone)] += amount

    # Keep the hood on the chest and the loaded compartment on a spring joint.
    bind("Spine", smooth((y - 1.295) / 0.067) * smooth((0.182 - abs(x)) / 0.046))
    bind("Pack", smooth((-z - 0.054) / 0.066) * smooth((1.411 - y) / 0.067) * smooth((y - 0.88) / 0.057))
    bind("Hips", smooth((0.985 - y) / 0.087) * smooth((0.27 - abs(x)) / 0.048))
    for sign, side in side_name:
        leg = (x * sign > 0) & (abs(x) < 0.27)
        bind(side + "UpLeg", leg * smooth((0.86 - y) / 0.157) * smooth(abs(x) / 0.08))
        bind(side + "Leg", leg * smooth((0.583 - y) / 0.151))
        bind(side + "Foot", leg * smooth((0.205 - y) / 0.096))
        bind(side + "ToeBase", leg * smooth((z - 0.178) / 0.061) * smooth((0.115 - y) / 0.047))
        hand = abs(x) > 0.37
        bind(side + "Hand", hand * (x * sign > 0) * smooth((0.96 - y) / 0.065))
    w /= np.maximum(0.001, w.sum(1))[:, None]
    assert np.min(w.sum(1)) > 0.98
    # Sample source dyes at the vertices, rebalance shadows for a new colourway.
    # Preserve the original tangent-space normal detail, including seams and folds.
    pants = (y < 0.84601) & (abs(x) < 0.25)
    shoes = y < 0.105999
    hand = (abs(x) > 0.36) & (y < 0.965) & ((r > g + 0.07) | (y < 0.883))
    bag = ((g - r < 0.041) & (g < 0.475) & (abs(x) < 0.207) & (y > 0.903) & (y < 1.405)) | (
        (z < -0.105) & (y < 1.349) & (y > 0.913)
    )
    color = np.repeat([[0.871, 0.63, 0.129]], len(y), axis=0)
    value = np.where(g > r + 0.037, g / 0.659, 1.0)
    color *= np.clip(value, 0.64, 1.1)[:, None]
    color[pants] = np.outer(np.clip((g[pants] - 0.76) * 1.99 + 1, 0.56, 1.24), [0.126, 0.151, 0.198])
    detail = shoes | hand | bag
    color[shoes] = rgb[shoes] * 0.95
    color[hand] = rgb[hand] * [0.863, 0.838, 0.83]
    color[bag] = rgb[bag] * [0.46, 0.5, 0.562]
    n = normals(pos, f)
    model.surface = pos, w
    norm = dict(**model.texture(s, 1), scale=0.78)
    cloth = model.material("Saffron fleece and ink twill", 0.94, normal=norm)
    hardware = model.material("Canvas, leather and skin", 0.704, normal=norm, albedo=model.texture(s, 0))
    textured = (detail[f].sum(1) >= 2) | (y[f].max(1) < 0.106001)
    # Split the hem vertices for a crisp fabric boundary without an extra material.
    hem = np.flatnonzero(pants & (y > 0.84599))
    upper = (y[f].max(1) > 0.84601) & ~textured
    panel = f[~textured].copy()
    remap = np.arange(len(p))
    remap[hem] = np.arange(len(hem)) + len(p)
    panel[upper[~textured]] = remap[f[upper]]
    ids = np.r_[np.arange(len(p)), hem]
    dyes = color[ids]
    dyes[len(p) :] = [0.727, 0.497, 0.107]
    model.primitive(pos[ids], n[ids], uv[ids], linear(dyes), w[ids], panel, cloth)
    tint = np.ones_like(color)
    tint[bag] = [0.257, 0.296, 0.346]
    # Midsole, rubber tread and contrasting heel support.
    tint[y < 0.10601] = [0.87, 0.89, 0.92]
    tint[shoes & (z < -0.073) & (y > 0.068)] = [0.48, 0.523, 0.57]
    tint[shoes & (np.abs(z - 0.405 * (y - 0.046)) < 0.019)] = [0.53, 0.59, 0.63]
    tint[shoes & (y < 0.036)] = [0.62, 0.675, 0.727]
    tint[shoes & (y < 0.014)] = [0.28, 0.309, 0.354]
    tint[hand] = [0.591, 0.53, 0.533]
    model.primitive(pos, n, uv, tint, w, f[textured], hardware)


def face(model, s):
    x, y, z = s.xyz.T
    p, uv, f = simplify(s, (y > 1.491) & (np.abs(x) < 0.096), 11900)
    x, y, z = p.T
    neck = smooth((1.54 - y) / 0.046)
    pos = np.c_[
        x * 0.983 * (1 - 0.379 * neck),
        1.79 + (y - 1.8) * 0.97 - neck * 0.079,
        (z + 0.016) * 0.947 * (1 - 0.22 * neck) + 0.013,
    ]
    color = s.sample(uv)
    dark = smooth((0.52 - color[:, 0]) / 0.25) * smooth((y - 1.594) / 0.071)
    tint = np.array([0.746, 0.723, 0.708])[None] - dark[:, None] * [0.46, 0.38, 0.28]
    w = np.zeros((len(y), len(rig)))
    follow = smooth((pos[:, 1] - 1.466) / 0.109)
    w[:, model.bones.index("Head")] = follow
    w[:, model.bones.index("neck")] = 1 - follow
    mat = model.material(
        "Chestnut and skin",
        0.79,
        normal=dict(**model.texture(s, 1), scale=0.52),
        albedo=model.texture(s, 0),
    )
    model.primitive(pos, normals(pos, f), uv, tint, w, f, mat)


if __name__ == "__main__":
    from tailoring import details

    source = Path(sys.argv[1])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    model = Model()
    garment_source = Source(source / "outfit.glb")
    clothing(model, garment_source)
    face(model, Source(source / "man.glb"))
    details(model)
    clips(model, garment_source)
    model.save(Path("public/models/characters/meridian.glb"))
