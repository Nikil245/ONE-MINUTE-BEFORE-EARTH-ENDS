#!/usr/bin/env node
/**
 * Independent binary GLB + Three.js GLTFLoader candidate validator for T-60 Comet v2.
 * Validates `art/vehicles/comet-v2.glb` without modifying any production runtime files.
 *
 * Usage:
 *   node tests/comet-v2/validate-comet-v2.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const GLB_PATH = path.join(REPO_ROOT, 'art/vehicles/comet-v2.glb');

const REQUIRED_MATERIALS = [
  'Comet_Paint',
  'Comet_Rubber',
  'Comet_Alloy',
  'Comet_BrakeDisc',
  'Comet_BrakeCaliper',
  'Comet_ExteriorTrim',
  'Comet_Grille',
  'Comet_Glass',
  'Comet_Interior',
  'Comet_Dashboard',
  'Comet_Seat',
  'Comet_Headlights',
  'Comet_Taillights',
  'Comet_BrakeLights',
  'Comet_ReverseLights',
];

const REQUIRED_ANCHORS = [
  'Anchor_SeatDriver',
  'Anchor_SeatPassenger',
  'Anchor_InteractDriver',
  'Anchor_HandleDriver',
  'Anchor_EntryDriver',
  'Anchor_ExitDriver',
  'Anchor_ExitPassenger',
  'Anchor_ExitRear',
  'Anchor_Steering',
  'Anchor_CameraTarget',
];

const REQUIRED_FUNCTIONAL_NODES = [
  'CometRoot',
  'ChassisBody',
  'Steer_FL',
  'Steer_FR',
  'Wheel_FL',
  'Wheel_FR',
  'Wheel_RL',
  'Wheel_RR',
  'BrakeCaliper_FL',
  'BrakeCaliper_FR',
  'RearBrakeCalipers',
  'Door_L',
  'Door_R',
  'SteeringWheel',
  'Headlights',
  'DaytimeRunningLights',
  'Taillights',
  'BrakeLights',
  'ReverseLights',
];

const results = [];
let failed = 0;

function check(name, condition, detail = '') {
  const pass = Boolean(condition);
  results.push({ name, pass, detail });
  if (!pass) failed += 1;
  const tag = pass ? 'PASS' : 'FAIL';
  console.log(`[${tag}] ${name}${detail ? ` — ${detail}` : ''}`);
}

function parseGlbBinary(buf) {
  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  const totalLength = buf.readUInt32LE(8);
  check('GLB header magic & version 2', magic === 0x46546c67 && version === 2 && totalLength === buf.length,
    `magic=0x${magic.toString(16)}, version=${version}, bytes=${buf.length}`);

  let offset = 12;
  let gltf = null;
  let bin = null;
  while (offset < buf.length) {
    const chunkLen = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    const chunkData = buf.subarray(offset + 8, offset + 8 + chunkLen);
    if (chunkType === 0x4e4f534a) {
      gltf = JSON.parse(chunkData.toString('utf8'));
    } else if (chunkType === 0x004e4942) {
      bin = chunkData;
    }
    offset += 8 + chunkLen;
  }
  check('GLB JSON & BIN chunks present', Boolean(gltf && bin),
    `meshes=${gltf?.meshes?.length ?? 0}, nodes=${gltf?.nodes?.length ?? 0}, binBytes=${bin?.length ?? 0}`);
  return { gltf, bin };
}

function validateBinaryAccessors(gltf, bin) {
  const extensionsUsed = gltf.extensionsUsed || [];
  const extensionsRequired = gltf.extensionsRequired || [];
  check('No Draco compression extension', !extensionsUsed.includes('KHR_draco_mesh_compression') && !extensionsRequired.includes('KHR_draco_mesh_compression'),
    `extensionsUsed=[${extensionsUsed.join(', ')}]`);
  check('KHR_materials_clearcoat present on Comet_Paint',
    extensionsUsed.includes('KHR_materials_clearcoat') &&
    Boolean((gltf.materials || []).find((m) => m.name === 'Comet_Paint')?.extensions?.KHR_materials_clearcoat),
    'clearcoat active for Three.js MeshPhysicalMaterial');
  check('No exported cameras or lights in GLB',
    (!gltf.cameras || gltf.cameras.length === 0) &&
    !(gltf.extensions?.KHR_lights_punctual?.lights?.length),
    `cameras=${gltf.cameras?.length ?? 0}`);

  let nanPos = 0;
  let infPos = 0;
  let nanNorm = 0;
  let infNorm = 0;
  let badBounds = 0;
  let totalPosVerts = 0;
  let totalTriangles = 0;
  let totalPrimitives = 0;

  const accessors = gltf.accessors || [];
  const bufferViews = gltf.bufferViews || [];

  const readFloat3 = (accIdx) => {
    const acc = accessors[accIdx];
    const bv = bufferViews[acc.bufferView];
    const base = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const stride = bv.byteStride || 12;
    const out = new Float32Array(acc.count * 3);
    for (let i = 0; i < acc.count; i++) {
      const off = base + i * stride;
      out[i * 3 + 0] = bin.readFloatLE(off + 0);
      out[i * 3 + 1] = bin.readFloatLE(off + 4);
      out[i * 3 + 2] = bin.readFloatLE(off + 8);
    }
    return { acc, data: out };
  };

  for (const mesh of gltf.meshes || []) {
    for (const prim of mesh.primitives || []) {
      totalPrimitives += 1;
      if (prim.indices !== undefined) {
        const idxAcc = accessors[prim.indices];
        totalTriangles += Math.floor(idxAcc.count / 3);
      }
      if (prim.attributes?.POSITION !== undefined) {
        const { acc, data } = readFloat3(prim.attributes.POSITION);
        totalPosVerts += acc.count;
        const amin = [Infinity, Infinity, Infinity];
        const amax = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < data.length; i++) {
          const v = data[i];
          if (Number.isNaN(v)) nanPos += 1;
          else if (!Number.isFinite(v)) infPos += 1;
          else {
            const a = i % 3;
            if (v < amin[a]) amin[a] = v;
            if (v > amax[a]) amax[a] = v;
          }
        }
        if (!Array.isArray(acc.min) || !Array.isArray(acc.max)) {
          badBounds += 1;
        } else {
          for (let a = 0; a < 3; a++) {
            if (
              !Number.isFinite(acc.min[a]) ||
              !Number.isFinite(acc.max[a]) ||
              Math.abs(acc.min[a] - amin[a]) > 1e-3 ||
              Math.abs(acc.max[a] - amax[a]) > 1e-3
            ) {
              badBounds += 1;
            }
          }
        }
      }
      if (prim.attributes?.NORMAL !== undefined) {
        const { data } = readFloat3(prim.attributes.NORMAL);
        for (let i = 0; i < data.length; i++) {
          const v = data[i];
          if (Number.isNaN(v)) nanNorm += 1;
          else if (!Number.isFinite(v)) infNorm += 1;
        }
      }
    }
  }

  check('Binary POSITION floats: zero NaN & zero Inf', nanPos === 0 && infPos === 0,
    `verts=${totalPosVerts}, nan=${nanPos}, inf=${infPos}`);
  check('Binary NORMAL floats: zero NaN & zero Inf', nanNorm === 0 && infNorm === 0,
    `nan=${nanNorm}, inf=${infNorm}`);
  check('Binary accessor min/max bounds exact', badBounds === 0, `mismatches=${badBounds}`);

  return { totalPosVerts, totalTriangles, totalPrimitives };
}

function loadThreeGltf(buf) {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    loader.parse(ab, '', resolve, reject);
  });
}

function getWorldPos(obj) {
  const v = new THREE.Vector3();
  obj.getWorldPosition(v);
  return v;
}

function getBox(obj) {
  obj.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(obj);
}

async function main() {
  check('Candidate GLB file exists', fs.existsSync(GLB_PATH), GLB_PATH);
  if (!fs.existsSync(GLB_PATH)) process.exit(1);

  const buf = fs.readFileSync(GLB_PATH);
  const { gltf, bin } = parseGlbBinary(buf);
  const binStats = validateBinaryAccessors(gltf, bin);

  const parsed = await loadThreeGltf(buf);
  const root = parsed.scene;
  root.updateMatrixWorld(true);

  const nodeMap = new Map();
  const matMap = new Map();
  const forbiddenNames = [];
  let negativeScales = 0;

  root.traverse((obj) => {
    if (obj.name) nodeMap.set(obj.name, obj);
    const low = (obj.name || '').toLowerCase();
    if (obj.isCamera || obj.isLight) {
      forbiddenNames.push(`${obj.type}:${obj.name}`);
    } else if (!obj.name.startsWith('Anchor_')) {
      if (low.includes('studio') || low.includes('floor') || low.includes('meridian')) {
        forbiddenNames.push(obj.name);
      }
    }
    if (obj.scale.x <= 0 || obj.scale.y <= 0 || obj.scale.z <= 0) {
      negativeScales += 1;
    }
    if (obj.isMesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && m.name) matMap.set(m.name, m);
      }
    }
  });

  check('Three.js GLTFLoader parse succeeded cleanly', Boolean(root && root.children.length > 0),
    `topLevelChildren=${root.children.length}`);
  check('No studio floor, cameras, lights, or protagonist in GLB', forbiddenNames.length === 0,
    forbiddenNames.length ? `found=[${forbiddenNames.join(', ')}]` : 'clean vehicle-only scene');
  check('No negative or zero node scales', negativeScales === 0, `violations=${negativeScales}`);

  // Overall bounds & bounding sphere
  const overallBox = getBox(root);
  const overallSize = new THREE.Vector3();
  overallBox.getSize(overallSize);
  const overallSphere = new THREE.Sphere();
  overallBox.getBoundingSphere(overallSphere);

  check('Valid finite Three.js bounding box & sphere',
    Number.isFinite(overallSphere.radius) && overallSphere.radius > 2.0 && overallSphere.radius < 3.5,
    `size=(${overallSize.x.toFixed(3)}, ${overallSize.y.toFixed(3)}, ${overallSize.z.toFixed(3)}) m, sphereR=${overallSphere.radius.toFixed(3)} m`);

  check('Ground alignment minY == 0.000 (±2 mm)', Math.abs(overallBox.min.y) < 0.002,
    `minY=${overallBox.min.y.toFixed(4)} m`);

  check('Roof height ~1.25 m (1.22–1.29 m)', overallSize.y >= 1.22 && overallSize.y <= 1.29,
    `height=${overallSize.y.toFixed(4)} m`);

  const bodyPaint = nodeMap.get('BodyPaint');
  const bodyBox = bodyPaint ? getBox(bodyPaint) : overallBox;
  const bodySize = new THREE.Vector3();
  bodyBox.getSize(bodySize);
  check('BodyPaint dimensions match Comet spec (L ~4.66 m, W ~2.02–2.08 m)',
    bodySize.x >= 4.55 && bodySize.x <= 4.78 && bodySize.z >= 1.98 && bodySize.z <= 2.10,
    `body=(L=${bodySize.x.toFixed(3)}, H=${bodySize.y.toFixed(3)}, W=${bodySize.z.toFixed(3)}) m; overallWithMirrors W=${overallSize.z.toFixed(3)} m`);

  // Required nodes & anchors
  const missingFunc = REQUIRED_FUNCTIONAL_NODES.filter((n) => !nodeMap.has(n));
  check('All 19 required functional nodes present', missingFunc.length === 0,
    missingFunc.length ? `missing=[${missingFunc.join(', ')}]` : 'all present');

  const missingAnchors = REQUIRED_ANCHORS.filter((n) => !nodeMap.has(n));
  check('All 10 required Anchor_* Empty nodes present', missingAnchors.length === 0,
    missingAnchors.length ? `missing=[${missingAnchors.join(', ')}]` : 'all 10 present');

  // Required materials + glass transparency
  const missingMats = REQUIRED_MATERIALS.filter((m) => !matMap.has(m));
  check('All 15 required PBR material names present', missingMats.length === 0,
    missingMats.length ? `missing=[${missingMats.join(', ')}]` : `totalMaterials=${matMap.size}`);

  const glassMat = matMap.get('Comet_Glass');
  check('Comet_Glass is smoked translucent (transparent, opacity 0.45–0.60)',
    Boolean(glassMat && glassMat.transparent && glassMat.opacity >= 0.45 && glassMat.opacity <= 0.60),
    `transparent=${glassMat?.transparent}, opacity=${glassMat?.opacity}`);

  // Coordinate system, wheelbase, track width, tyre radius & parenting
  const steerFL = nodeMap.get('Steer_FL');
  const steerFR = nodeMap.get('Steer_FR');
  const wheelFL = nodeMap.get('Wheel_FL');
  const wheelFR = nodeMap.get('Wheel_FR');
  const wheelRL = nodeMap.get('Wheel_RL');
  const wheelRR = nodeMap.get('Wheel_RR');
  const calFL = nodeMap.get('BrakeCaliper_FL');
  const calFR = nodeMap.get('BrakeCaliper_FR');
  const doorL = nodeMap.get('Door_L');
  const doorR = nodeMap.get('Door_R');
  const handleDriver = nodeMap.get('Anchor_HandleDriver');
  const seatDriver = nodeMap.get('Anchor_SeatDriver');

  check('Front wheels & calipers parented correctly to Steer_FL / Steer_FR',
    wheelFL?.parent === steerFL && calFL?.parent === steerFL && wheelFR?.parent === steerFR && calFR?.parent === steerFR,
    `Wheel_FL.parent=${wheelFL?.parent?.name}, BrakeCaliper_FL.parent=${calFL?.parent?.name}`);

  check('Anchor_HandleDriver parented directly to Door_L',
    handleDriver?.parent === doorL,
    `parent=${handleDriver?.parent?.name}`);

  const pFL = getWorldPos(wheelFL);
  const pFR = getWorldPos(wheelFR);
  const pRL = getWorldPos(wheelRL);
  const pRR = getWorldPos(wheelRR);
  const wheelbase = pRL.x - pFL.x;
  const trackF = pFL.z - pFR.z;
  const trackR = pRL.z - pRR.z;

  check('Forward axis = -X & Driver side = +Z (wheelbase ~2.98 m, track ~1.836 m)',
    pFL.x < -1.4 && pRL.x > 1.4 && pFL.z > 0.85 && pFR.z < -0.85 &&
    Math.abs(wheelbase - 2.98) < 0.03 && Math.abs(trackF - 1.836) < 0.03 && Math.abs(trackR - 1.836) < 0.03,
    `wheelbase=${wheelbase.toFixed(3)} m, trackF=${trackF.toFixed(3)} m, trackR=${trackR.toFixed(3)} m`);

  let wheelBoundsOk = true;
  const wheelDetails = [];
  for (const w of [wheelFL, wheelFR, wheelRL, wheelRR]) {
    const wb = getBox(w);
    const sz = new THREE.Vector3();
    wb.getSize(sz);
    const r = sz.y * 0.5;
    if (Math.abs(r - 0.351) > 0.004 || Math.abs(wb.min.y) > 0.002) wheelBoundsOk = false;
    wheelDetails.push(`${w.name}:R=${r.toFixed(3)},minY=${wb.min.y.toFixed(4)}`);
  }
  check('All 4 wheels exact radius 0.351 m & flush on ground Y=0', wheelBoundsOk, wheelDetails.join('; '));

  // Kinematic test 1: 360-degree wheel revolution preserves center & ground contact
  wheelFL.rotation.z = Math.PI * 0.5;
  root.updateMatrixWorld(true);
  const wbRot = getBox(wheelFL);
  check('Wheel_FL 90° spin around Z stays centered & flush at Y=0',
    Math.abs(wbRot.min.y) < 0.003 && Math.abs((wbRot.min.y + wbRot.max.y) * 0.5 - 0.351) < 0.003,
    `rotated minY=${wbRot.min.y.toFixed(4)}, centerY=${((wbRot.min.y + wbRot.max.y) * 0.5).toFixed(4)}`);
  wheelFL.rotation.z = 0;

  // Kinematic test 2: Front steering ±30° moves Wheel_FL and BrakeCaliper_FL geometry together
  const calPos0 = getBox(calFL).getCenter(new THREE.Vector3());
  steerFL.rotation.y = THREE.MathUtils.degToRad(30);
  root.updateMatrixWorld(true);
  const calPos30 = getBox(calFL).getCenter(new THREE.Vector3());
  check('Steer_FL +30° around Y pivots Wheel_FL & BrakeCaliper_FL together',
    calPos30.distanceTo(calPos0) > 0.04,
    `caliper mesh center arc displacement=${calPos30.distanceTo(calPos0).toFixed(4)} m`);
  steerFL.rotation.y = 0;

  // Kinematic test 3: Doors default closed (0 rad) and Door_L -60° around Y swings outward (+Z) with handle & glass
  const doorClosedOk =
    Math.abs(doorL.rotation.x) < 1e-4 && Math.abs(doorL.rotation.y) < 1e-4 && Math.abs(doorL.rotation.z) < 1e-4 &&
    Math.abs(doorR.rotation.x) < 1e-4 && Math.abs(doorR.rotation.y) < 1e-4 && Math.abs(doorR.rotation.z) < 1e-4;
  check('Door_L and Door_R saved in closed default pose (0°)', doorClosedOk);

  const handleClosed = getWorldPos(handleDriver);
  const doorLGlass = nodeMap.get('Door_L_Glass');
  const glassClosed = getBox(doorLGlass).getCenter(new THREE.Vector3());
  doorL.rotation.y = THREE.MathUtils.degToRad(-60);
  root.updateMatrixWorld(true);
  const handleOpen = getWorldPos(handleDriver);
  const glassOpen = getBox(doorLGlass).getCenter(new THREE.Vector3());
  check('Door_L -60° around Y swings outward (+Z) carrying Door_L_Glass & Anchor_HandleDriver',
    handleOpen.z > handleClosed.z + 0.80 && glassOpen.z > glassClosed.z + 0.30,
    `handleZ: ${handleClosed.z.toFixed(3)} -> ${handleOpen.z.toFixed(3)}, glassZ: ${glassClosed.z.toFixed(3)} -> ${glassOpen.z.toFixed(3)}`);
  doorL.rotation.y = 0;
  root.updateMatrixWorld(true);

  const seatDriverPos = getWorldPos(seatDriver);
  check('Anchor_SeatDriver positioned on driver (+Z) side inside cabin',
    seatDriverPos.z > 0.25 && seatDriverPos.z < 0.55 && seatDriverPos.y > 0.30 && seatDriverPos.y < 0.50,
    `Three.js pos=(${seatDriverPos.x.toFixed(3)}, ${seatDriverPos.y.toFixed(3)}, ${seatDriverPos.z.toFixed(3)})`);

  // Print complete Three.js anchor coordinates table for reference
  const anchorSummary = {};
  for (const name of REQUIRED_ANCHORS) {
    const p = getWorldPos(nodeMap.get(name));
    anchorSummary[name] = [Number(p.x.toFixed(4)), Number(p.y.toFixed(4)), Number(p.z.toFixed(4))];
  }

  console.log('\nTHREEJS_VALIDATION_SUMMARY:', JSON.stringify({
    glbBytes: buf.length,
    totalPosVerts: binStats.totalPosVerts,
    totalTriangles: binStats.totalTriangles,
    totalPrimitivesDrawCalls: binStats.totalPrimitives,
    totalMaterials: matMap.size,
    overallThreeSize: [Number(overallSize.x.toFixed(4)), Number(overallSize.y.toFixed(4)), Number(overallSize.z.toFixed(4))],
    bodyOnlyThreeSize: [Number(bodySize.x.toFixed(4)), Number(bodySize.y.toFixed(4)), Number(bodySize.z.toFixed(4))],
    anchorsThree: anchorSummary,
    passed: results.filter((r) => r.pass).length,
    total: results.length,
    failed,
  }, null, 2));

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
