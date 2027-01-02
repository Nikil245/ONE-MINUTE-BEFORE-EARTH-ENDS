import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const file = 'public/models/vehicles/sedan.glb'
async function decode(bytes) {
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const result = {}
  scene.traverse((o) => {
    if (!o.isMesh) return
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    result[o.name] = Object.fromEntries(
      Object.entries(g.attributes).map(([key, a]) => [
        key,
        Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength),
      ]),
    )
  })
  return result
}
const original = execFileSync('git', ['show', '3b8c631:' + file])
const current = readFileSync(file)
assert.deepEqual(await decode(original), await decode(current))
console.log('Identical expanded vertex attributes', original.length, current.length)
