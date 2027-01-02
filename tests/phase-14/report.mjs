// Flatten the independently captured baseline and candidate without averaging percentiles.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const runs = ['before', process.argv[2] || 'after']
const names = [
  'n',
  'fps',
  'p95',
  'max',
  'slow',
  'calls',
  'tri',
  'cpu',
  'rapier',
  'player',
  'vehicle',
  'life',
  'street',
  'crowd',
  'traffic',
  'draw',
  'geometries',
  'textures',
  'programs',
]
const lines = [
  [
    'version',
    'browser',
    'preset',
    'window',
    ...names,
    'ready_ms',
    'gpu_percent',
    'peak_vram_MiB',
    'rss_MiB',
  ].join(','),
]
for (const engine of ['chromium', 'firefox'])
  for (const preset of ['High', 'Medium', 'Low']) {
    const id = engine + '-' + preset
    const pair = runs.map((run) => {
      const result = JSON.parse(readFileSync('.phase14/' + run + '/' + id + '.json', 'utf8'))
      const { ready, gpu, vram, rss, rows } = result
      for (const [name, row] of Object.entries(rows)) {
        lines.push(
          [run, engine, preset, name, ...names.map((k) => row[k]), ready, gpu, vram, rss].join(','),
        )
      }
      const values = Object.values(rows)
      const total = (fn) => values.reduce((a, v) => a + fn(v), 0)
      const frames = total((v) => v.n)
      const avg = (key) => total((v) => v.n * (v[key] ?? 0)) / frames
      return {
        rows,
        ready,
        gpu,
        vram,
        rss,
        frames,
        fps: frames / total((v) => v.n / v.fps),
        slow: total((v) => v.slow),
        calls: avg('calls'),
        tri: avg('tri'),
        cpu: avg('cpu'),
        life: avg('life'),
        draw: avg('draw'),
      }
    })
    const format = (a, b, keys) =>
      keys.map((k) => [a[k], b[k]].map((x) => x?.toFixed(x >= 100 ? 0 : 2) ?? '-').join(' → ')).join(' | ')
    console.log(
      '| ' +
        id +
        ' | ' +
        format(...pair, [
          'fps',
          'slow',
          'calls',
          'tri',
          'cpu',
          'life',
          'draw',
          'ready',
          'gpu',
          'vram',
          'rss',
        ]) +
        ' |',
    )
    if (preset === 'High')
      for (const name in pair[0].rows)
        console.log(
          name,
          format(...pair.map((x) => x.rows[name]), [
            'fps',
            'p95',
            'max',
            'calls',
            'cpu',
            'life',
            'draw',
            'programs',
          ]),
        )
  }
mkdirSync('docs/performance', { recursive: true })
writeFileSync('docs/performance/phase-14.csv', lines.join('\n') + '\n')
