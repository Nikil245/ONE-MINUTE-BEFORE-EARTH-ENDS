import type { Loop } from '../loop/Loop'
import { endings, type Ending } from '../loop/Endings'
import lines from '../story/lines.json'

const get = (id: string) => document.getElementById(id)!
const art = import.meta.glob('./prints/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<
  string,
  string
>
const core: Ending[] = ['humanity', 'bunker', 'scientist', 'break-loop']
const ids = Object.keys(endings) as Ending[]
function node(tag: string, text: string) {
  const element = document.createElement(tag)
  element.textContent = text
  return element
}

export function possibilities(game: Loop, modal: HTMLDialogElement) {
  const l = game.clock
  const list = get('choices')
  list.replaceChildren()
  const option = (name: string, detail: string, action?: () => void) => {
    const b = document.createElement('button')
    b.append(node('strong', name), node('span', detail))
    if (action)
      b.onclick = () => {
        action()
        modal.close()
      }
    else b.disabled = true
    list.append(b)
  }
  const id = l.clues.has('vale-id'),
    code = l.clues.has('7304')
  get('possibilities').hidden = l.final
  option(
    'Investigate the asteroid',
    l.authorized ? 'Launch at Coastal Defense' : 'Get tracking data at Meridian',
    () => {
      game.pin = undefined
    },
  )
  option('Find emergency shelter', code ? 'Follow the quay lights' : 'Read the downtown order', () =>
    code ? game.track('Northeast quay', 75.78, -141.42) : game.track('Evacuation order', 35.45, -85.11),
  )
  option(
    'Discover your identity',
    id ? 'Scan your badge at Meridian' : 'Inspect the lost property stand',
    () => (id ? game.track('Meridian gate', 107.89, -35.49) : game.track('Find the briefcase', 99, 71.5)),
  )
  option(
    'Talk to Milo',
    l.elapsed >= 30 && l.phase === 'playing' ? 'At the bench next loop' : 'Park bench · before the panic',
    () => game.track('Milo • East bench', 3.95, 6.18),
  )
  for (const mission of game.missions) option(mission.name, mission.detail(), mission.select)
  if (l.clues.has('chronos-shutdown'))
    option(
      'Cut the power',
      l.authorized ? 'Return to the central console' : 'Collect launch authorization first',
      () => {
        if (l.authorized) game.track('Meridian gate', 107.89, -35.49)
        else game.pin = undefined
      },
    )
  else option('Unknown possibility', 'Follow the trail of your identity')
  if (l.damaged)
    option('Stabilize the anchor', 'Charge the field, then inspect the fault', () =>
      game.track('Meridian • B1 left screen', 107.89, -35.49),
    )
  const memories = get('memories')
  memories.replaceChildren()
  for (const line of lines) {
    if (!game.story.memories.has(line.key)) continue
    const entry = document.createElement('p')
    entry.append(node('b', line.speaker === 'Vale' && !id ? 'You' : line.speaker), '   “' + line.text + '”')
    memories.append(entry)
  }
  get('recallLines').hidden = !memories.childElementCount
  const fraction = l.endings.size / ids.length
  get('overall').textContent = Math.round(100 * fraction) + '%'
  get('journal').style.setProperty('--arc', 360 * fraction + 'deg')
  get('percentFound').textContent =
    Math.round((core.filter((x) => l.endings.has(x)).length * 100) / core.length) + '%'
  const shelf = get('shelf'),
    more = get('alternatives')
  shelf.replaceChildren()
  more.replaceChildren()
  for (const [i, key] of [...core, ...ids.filter((x) => !core.includes(x))].entries()) {
    const known = l.endings.has(key)
    const row = document.createElement('article')
    row.append(node('b', String(i + 1).padStart(2, '0')))
    if (known) {
      const img = document.createElement('img')
      img.alt = ''
      const src = art['./prints/' + key + '.jpg']
      img.src = src
      const text = document.createElement('div')
      text.append(
        node('strong', endings[key].name),
        node(
          'span',
          endings[key].message ||
            'You launched the interceptor and saved the city. The clock still remembers.',
        ),
      )
      row.append(img, text)
      if (game.canWatch) {
        const watch = document.createElement('button')
        watch.className = 'screening'
        watch.textContent = 'Watch'
        watch.setAttribute('aria-label', 'Watch ' + endings[key].name)
        watch.onclick = () => {
          game.watch(key)
          modal.close()
        }
        row.append(watch)
      }
    } else {
      row.className = 'unknown'
      row.append(node('strong', 'Unknown ending'))
    }
    ;(core.includes(key) ? shelf : more).append(row)
  }
  get('moreTitle').hidden = !more.childElementCount
}
