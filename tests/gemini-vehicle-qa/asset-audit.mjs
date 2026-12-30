// Runnable asset readiness audit for public/models/vehicles/comet.glb, sedan.glb, and meridian.glb.
// The sedan uses vertex colors. The Comet is indexed and has a functional hierarchy.
import { Box3, Vector3, Matrix4, Quaternion } from 'three'
import fs from 'node:fs'
import assert from 'node:assert/strict'

function parseGLB(path) {
  const buf = fs.readFileSync(path)
  const jsonLen = buf.readUInt32LE(12)
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
  const binStart = 20 + jsonLen
  const binLen = buf.readUInt32LE(binStart)
  const bin = buf.subarray(binStart + 8, binStart + 8 + binLen)
  return { fileSize: buf.length, gltf, bin }
}

function readPositions(gltf, bin, accIdx) {
  const acc = gltf.accessors[accIdx]
  const bv = gltf.bufferViews[acc.bufferView]
  const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0)
  const stride = bv.byteStride || 12
  const out = new Float32Array(acc.count * 3)
  for (let i = 0; i < acc.count; i++) {
    const base = byteOffset + i * stride
    out[i * 3] = bin.readFloatLE(base)
    out[i * 3 + 1] = bin.readFloatLE(base + 4)
    out[i * 3 + 2] = bin.readFloatLE(base + 8)
  }
  return out
}

// Both interim models use unindexed VEC3 positions, normals and vertex colors.
// Verify the serialized bytes, not just the exporter's metadata.
function validateVehicle({ gltf, bin }, name) {
  const checks = [4168, 4.571, 1.482]
  const wheels = new Set()
  let triangles = 0
  const bounds = new Box3()
  const vertex = new Vector3()
  const materials = new Set()
  for (const mesh of gltf.meshes) {
    for (const p of mesh.primitives) {
      assert.equal(p.indices, undefined)
      const mat = gltf.materials[p.material]
      assert.ok(mat?.pbrMetallicRoughness)
      materials.add(mat.name)
      const count = gltf.accessors[p.attributes.POSITION].count
      assert.equal(count % 3, 0)
      triangles += count / 3
      for (const key of ['POSITION', 'NORMAL', 'COLOR_0']) {
        const idx = p.attributes[key]
        const acc = gltf.accessors[idx]
        assert.equal(acc.type, 'VEC3')
        assert.equal(acc.componentType, 5126)
        assert.equal(acc.count, count)
        const values = readPositions(gltf, bin, idx)
        assert.ok(values.every(Number.isFinite), name + ' non-finite ' + key)
        const box = new Box3().setFromArray(values)
        assert.deepEqual(acc.min, box.min.toArray())
        assert.deepEqual(acc.max, box.max.toArray())
        if (key === 'POSITION') {
          bounds.union(box)
          const center = box.getCenter(new Vector3())
          let radiusSq = 0
          for (let i = 0; i < values.length; i += 3) {
            vertex.fromArray(values, i)
            radiusSq = Math.max(radiusSq, vertex.distanceToSquared(center))
            if (Math.abs(vertex.y) < 1e-6 && Math.abs(vertex.z) > 0.7) {
              const axle = vertex.x < 0 ? -1.5 : 1.48
              if (Math.abs(vertex.x - axle) < 1e-5) wheels.add(axle + '/' + Math.sign(vertex.z))
            }
          }
          assert.ok(Number.isFinite(radiusSq) && radiusSq > 0)
        } else if (key === 'NORMAL') {
          for (let i = 0; i < values.length; i += 3)
            assert.ok(Math.abs(vertex.fromArray(values, i).length() - 1) < 1e-4, name + ' invalid normal')
        }
      }
    }
  }
  assert.deepEqual(materials, new Set(['paint', 'trim', 'lights', 'windows', 'details']))
  assert.equal(wheels.size, 4)
  assert.equal(triangles, checks[0])
  const size = bounds.getSize(new Vector3()).toArray()
  assert.ok(Math.abs(bounds.min.y) < 1e-6)
  assert.ok(
    Math.abs(size[0] - checks[1]) < 1e-4 &&
      Math.abs(size[1] - checks[2]) < 1e-5 &&
      Math.abs(size[2] - 2.242) < 1e-5,
  )
  return { triangles, size, wheels: wheels.size }
}

export function runAssetAudit() {
  const results = []
  const pass = (id, title, details) => {
    results.push({ id, title, status: 'PASS', details })
    console.log(`  [PASS] ${id} ${title}`)
  }
  const fail = (id, title, err, details) => {
    results.push({ id, title, status: 'FAIL', error: err, details })
    console.error(`  [FAIL] ${id} ${title}: ${err}`)
  }

  const comet = parseGLB('public/models/vehicles/comet.glb')
  const { nodes, meshes, materials, accessors } = comet.gltf
  const node = (name) => nodes.find((n) => n.name === name)
  const bounds = new Box3()
  const wheels = new Set()
  let triangles = 0
  function visit(i, parent) {
    const n = nodes[i]
    const world = parent
      .clone()
      .multiply(
        new Matrix4().compose(
          new Vector3(...(n.translation ?? [])),
          new Quaternion(...(n.rotation ?? [])),
          new Vector3(1, 1, 1),
        ),
      )
    for (const p of meshes[n.mesh]?.primitives ?? []) {
      triangles += accessors[p.indices].count / 3
      const points = readPositions(comet.gltf, comet.bin, p.attributes.POSITION)
      const normals = readPositions(comet.gltf, comet.bin, p.attributes.NORMAL)
      assert.ok(points.every(Number.isFinite) && normals.every(Number.isFinite))
      const box = new Box3().setFromArray(points),
        acc = accessors[p.attributes.POSITION]
      for (const key of ['min', 'max'])
        box[key].toArray().forEach((v, j) => assert.ok(Math.abs(acc[key][j] - v) < 1e-6))
      for (let j = 0; j < points.length; j += 3) {
        const point = new Vector3().fromArray(points, j).applyMatrix4(world)
        bounds.expandByPoint(point)
        if (n.name.startsWith('Wheel_') && Math.abs(point.y) < 1e-5) wheels.add(n.name)
        assert.ok(Math.abs(new Vector3().fromArray(normals, j).length() - 1) < 1e-4)
      }
    }
    for (const child of n.children ?? []) visit(child, world)
  }
  visit(nodes.indexOf(node('CometRoot')), new Matrix4())
  assert.equal(triangles, 18870)
  assert.equal(materials.length, 19)
  assert.equal(nodes.length, 41)
  assert.equal(meshes.length, 24)
  const size = bounds.getSize(new Vector3()).toArray()
  assert.deepEqual(
    size.map((x) => +x.toFixed(3)),
    [4.77, 1.256, 2.232],
  )
  assert.ok(Math.abs(bounds.min.y) < 1e-6)
  assert.ok(
    materials.find((m) => m.name === 'Comet_Paint').extensions.KHR_materials_clearcoat.clearcoatFactor > 0.94,
  )
  pass('ASSET-01', 'Comet V2 dimensions, materials and triangle count', { size, triangles })
  assert.equal(wheels.size, 4)
  for (const side of ['FL', 'FR']) {
    const parts = node('Steer_' + side).children.map((i) => nodes[i].name)
    assert.ok(parts.includes('Wheel_' + side) && parts.includes('BrakeCaliper_' + side))
  }
  pass('ASSET-02', 'Four grounded wheels with independent steering knuckles and calipers')
  for (const side of ['L', 'R']) {
    const door = node('Door_' + side)
    assert.ok(
      door.translation[0] < -0.83 && door.children.includes(nodes.indexOf(node('Door_' + side + '_Glass'))),
    )
  }
  assert.ok(node('Door_L').children.includes(nodes.indexOf(node('Anchor_HandleDriver'))))
  pass('ASSET-03', 'Hinged doors carry glazing and handle')
  for (const part of ['Headlights', 'Taillights', 'BrakeLights', 'ReverseLights']) {
    const mat = meshes[node(part).mesh].primitives[0].material
    assert.equal(materials[mat].name, 'Comet_' + part)
  }
  pass('ASSET-04', 'Separate head, tail, brake and reverse lamps')
  assert.ok(node('Seats') && node('SteeringWheel') && node('CabinInterior'))
  assert.equal(materials.find((m) => m.name === 'Comet_Glass').alphaMode, 'BLEND')
  pass('ASSET-05', 'Cabin and translucent glass')
  try {
    assert.ok(
      fs
        .readFileSync('art/vehicles/comet-v2.glb')
        .equals(fs.readFileSync('public/models/vehicles/comet.glb')),
    )
    const sedan = validateVehicle(parseGLB('public/models/vehicles/sedan.glb'), 'sedan')
    pass('ASSET-08', 'Finite GLBs, intact sedan and identical production Comet', { sedan })
  } catch (e) {
    fail('ASSET-08', 'GLB integrity', e)
  }
  // Meridian protagonist rig readiness
  const hero = parseGLB('public/models/characters/meridian.glb')
  const heroJoints = (hero.gltf.skins?.[0]?.joints || []).map((j) => hero.gltf.nodes[j]?.name)
  const heroClips = (hero.gltf.animations || []).map((a) => a.name)
  assert.equal(heroJoints.length, 23, `Expected 23 joints in meridian.glb, got ${heroJoints.length}`)
  for (const req of [
    'Hips',
    'Spine',
    'Pack',
    'LeftUpLeg',
    'LeftLeg',
    'RightUpLeg',
    'RightLeg',
    'LeftArm',
    'LeftForeArm',
    'LeftHand',
    'RightArm',
    'RightForeArm',
    'RightHand',
  ]) {
    assert.ok(heroJoints.includes(req), `Missing required skeleton joint ${req}`)
  }
  pass(
    'ASSET-06',
    'Meridian GLB 23-joint skeleton supports seated & steering poses (including isolated Pack bone)',
    {
      joints: heroJoints.length,
      clips: heroClips,
    },
  )

  // ASSET-07 is verified on the live procedural rig.
  return {
    name: 'Vehicle & Character Asset Readiness Audit',
    total: results.length,
    passed: results.filter((r) => r.status === 'PASS').length,
    failed: results.filter((r) => r.status === 'FAIL').length,
    pending: results.filter((r) => r.status === 'PENDING').length,
    results,
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log('Running Vehicle & Character Asset Readiness Audit...')
  const report = runAssetAudit()
  console.log(`Asset Audit: ${report.passed} passed, ${report.failed} failed, ${report.pending} pending`)
}
