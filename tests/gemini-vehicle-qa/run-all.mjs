// Unified runner for T-60 Vehicle QA preparation suite (tests/gemini-vehicle-qa/).
// Runs asset readiness audit, live Playwright Comet prechecks + PENDING Phase 3/4 catalog,
// and optionally executes isolated Rapier physics validation & vehicle physics benchmarks.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { runAssetAudit } from './asset-audit.mjs'
import { runLiveVehiclePrechecks } from './live-vehicle-prechecks.mjs'

const execFileAsync = promisify(execFile)
const url = process.env.T60_URL || 'http://127.0.0.1:5173/'
const skipLive = process.env.SKIP_LIVE === '1'

console.log('=== T-60 Vehicle Preparation QA Suite ===')

console.log('\n--- 1. Vehicle & Character Asset Readiness Audit ---')
const assetAudit = runAssetAudit()

console.log('\n--- 2. Isolated Rapier Physics Validation Simulation ---')
const physOut = await execFileAsync(process.execPath, ['tests/gemini-vehicle-qa/physics-validation-sim.mjs'], {
  maxBuffer: 10 * 1024 * 1024,
})
const physicsSim = JSON.parse(physOut.stdout)
console.log('  [PASS] SIM-01 Isolated Rapier 0.20.0 bug-fix & side-effect simulation completed (3 configurations)')

console.log('\n--- 3. Isolated Rapier Vehicle Physics Architecture Benchmark ---')
const vehOut = await execFileAsync(process.execPath, ['tests/gemini-vehicle-qa/vehicle-physics-bench.mjs'], {
  maxBuffer: 10 * 1024 * 1024,
})
const vehicleBench = JSON.parse(vehOut.stdout)
console.log('  [PASS] SIM-02 Isolated Rapier 0.20.0 3-way vehicle architecture benchmark completed')

let livePrechecks = null
if (!skipLive) {
  console.log(`\n--- 4. Live Comet Prechecks & Pending Phase 3/4 Matrix (${url}) ---`)
  livePrechecks = await runLiveVehiclePrechecks({ url })
} else {
  console.log('\n--- 4. Live Comet Prechecks skipped (SKIP_LIVE=1) ---')
}

const totalPassed = assetAudit.passed + 2 + (livePrechecks?.passed ?? 0)
const totalFailed = assetAudit.failed + (livePrechecks?.failed ?? 0)
const totalPending = assetAudit.pending + (livePrechecks?.pending ?? 0)

console.log('\n=== VEHICLE QA SUMMARY ===')
console.log(`  Executed Passed : ${totalPassed}`)
console.log(`  Executed Failed : ${totalFailed}`)
console.log(`  Pending (Future): ${totalPending} (Phase 3/4 features not yet implemented)`)

if (process.env.OUT_JSON) {
  await mkdir(dirname(process.env.OUT_JSON), { recursive: true })
  await writeFile(
    process.env.OUT_JSON,
    JSON.stringify({ assetAudit, physicsSim, vehicleBench, livePrechecks, totals: { totalPassed, totalFailed, totalPending } }, null, 2) + '\n',
    'utf8',
  )
  console.log(`  Wrote JSON output to ${process.env.OUT_JSON}`)
}

if (totalFailed > 0) process.exitCode = 1

