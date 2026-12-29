// Unified entry point for independent T-60 Phase 2.5 QA regression suite (Groups A-E + Time-Loop probe).
import { DEFAULT_URL, DEFAULT_PREVIEW_URL, writeJsonReport } from './harness.mjs'
import { runGroupA } from './group-a-app.mjs'
import { runGroupB } from './group-b-character.mjs'
import { runGroupC } from './group-c-camera.mjs'
import { runGroupD } from './group-d-collisions.mjs'
import { runGroupE } from './group-e-performance.mjs'
import { runTimeLoopMeasurements } from './time-loop-measure.mjs'

const url = process.env.T60_URL || DEFAULT_URL
const previewUrl = process.env.T60_PREVIEW_URL || (process.env.WITH_PREVIEW ? DEFAULT_PREVIEW_URL : null)
const skipUncapped = process.env.SKIP_UNCAPPED === '1'
const includeTimeLoop = process.env.WITH_TIMELOOP === '1'

const startedAt = new Date().toISOString()
console.log(`=== T-60 Independent QA Regression Suite ===`)
console.log(`Target URL: ${url}`)
if (previewUrl) console.log(`Preview URL: ${previewUrl}`)

console.log('\n--- Group A: Application ---')
const groupA = await runGroupA({ url, previewUrl })

console.log('\n--- Group B: Character ---')
const groupB = await runGroupB({ url })

console.log('\n--- Group C: Camera ---')
const groupC = await runGroupC({ url })

console.log('\n--- Group D: Collisions & Boundaries ---')
const groupD = await runGroupD({ url })

console.log('\n--- Group E: Performance & Resource Stability ---')
const groupE = await runGroupE({ url, runUncapped: !skipUncapped })

let timeLoop = null
if (includeTimeLoop) {
  console.log('\n--- Time-Loop Route Measurements ---')
  timeLoop = await runTimeLoopMeasurements({ url })
}

const groups = [groupA, groupB, groupC, groupD, groupE]
const totals = {
  total: groups.reduce((s, g) => s + g.total, 0),
  passed: groups.reduce((s, g) => s + g.passed, 0),
  failed: groups.reduce((s, g) => s + g.failed, 0),
  skipped: groups.reduce((s, g) => s + g.skipped, 0),
}

const fullReport = {
  startedAt,
  finishedAt: new Date().toISOString(),
  targetUrl: url,
  previewUrl,
  environment: groupA.env || groupB.env,
  totals,
  groups: { groupA, groupB, groupC, groupD, groupE },
  timeLoop,
}

if (process.env.OUT_JSON) {
  await writeJsonReport(process.env.OUT_JSON, fullReport)
  console.log(`\nWrote JSON results to ${process.env.OUT_JSON}`)
}

console.log('\n=== SUMMARY ===')
for (const g of groups) {
  console.log(`  ${g.name}: ${g.passed}/${g.total} passed, ${g.failed} failed, ${g.skipped} skipped`)
}
console.log(`  TOTAL: ${totals.passed}/${totals.total} passed, ${totals.failed} failed, ${totals.skipped} skipped`)

if (totals.failed > 0) process.exitCode = 1

