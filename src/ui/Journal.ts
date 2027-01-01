import { chapters } from '../loop/Campaign'
import { possibilities } from './Possibilities'
import { forget, notes } from '../life/Overheard'
import { Vector3 } from 'three'
import { clues, endings, type Clue } from '../loop/Endings'
import type { Loop } from '../loop/Loop'

const get = (id: string) => document.getElementById(id)!
function tag(name: string, value: string) {
  const node = document.createElement(name)
  node.textContent = value
  return node
}

export function journal(game: Loop, modal: HTMLDialogElement, open: () => void) {
  const clock = game.clock
  const count = Object.keys(endings).length
  const leads = get('leads')
  const entries = get('entries')
  function track(label: string, x?: number, z?: number) {
    const button = tag('button', label)
    button.onclick = () => {
      game.pin = x === undefined ? undefined : { name: label, position: new Vector3(x, 1.4, z) }
      modal.close()
    }
    leads.append(button)
  }
  function show() {
    if (modal.open) return
    get('summary').textContent =
      (clock.storyMode ? 'STORY   /   ' : 'CLASSIC   /   ') +
      clock.total +
      (clock.total === 1 ? ' LOOP    /    ' : ' TOTAL LOOPS    /    ') +
      clock.endings.size +
      ' OF ' +
      count +
      ' ENDINGS'
    possibilities(game, modal)
    const toggle = get('switchBook')
    toggle.hidden = get('title').hidden
    toggle.textContent = clock.storyMode ? 'View Classic journal' : 'View Story journal'
    const timeline = get('timeline')
    timeline.hidden = !clock.storyMode
    if (clock.storyMode) {
      get('possibilities').hidden = true
      const fraction = clock.chapter / chapters.length
      get('overall').textContent = Math.round(100 * fraction) + '%'
      get('journal').style.setProperty('--arc', 360 * fraction + 'deg')
      timeline.replaceChildren(
        tag(
          'h3',
          fraction === 1
            ? 'Story complete • Free Exploration unlocked'
            : 'Story progress • Complete each chapter to unlock the next',
        ),
      )
      chapters.forEach((ch, i) => {
        const row = tag('div', '')
        const current = i === clock.chapter
        row.className = current ? 'current' : i < clock.chapter ? 'complete' : 'locked'
        row.append(
          tag('b', i === 0 ? 'PROLOGUE' : '0' + i),
          tag('strong', i > clock.chapter ? 'Locked' : ch.title),
          tag('span', current ? 'Current' : i < clock.chapter ? '✓' : '—'),
        )
        if (current) {
          row.append(tag('p', ch.mission))
          if (clock.phase === 'playing') {
            const destination = clock.final
              ? 'Coastal Defense'
              : (game.pin?.name ??
                (clock.chapter === 4 ? (clock.authorized ? 'Coastal Defense' : 'Meridian Research') : ''))
            if (destination) row.append(tag('small', destination))
          }
        }
        if (i === 0 && clock.chapter > 0 && game.canWatch) {
          const watch = tag('button', 'Watch impact')
          watch.className = 'screening'
          watch.onclick = () => {
            game.watch('impact')
            modal.close()
          }
          row.append(watch)
        }
        timeline.append(row)
      })
    }
    entries.replaceChildren()
    for (const id of Object.keys(clues) as Clue[]) {
      const found = clock.clues.has(id) || (id === '4917' && clock.endings.has('humanity'))
      const row = document.createElement('article')
      const [title, body] = clues[id]
      row.append(
        tag('strong', found ? title : 'Unidentified signal'),
        tag('span', found ? body : '···   /   ···   /   ···'),
      )
      if (!found) row.className = 'unknown'
      entries.append(row)
    }
    const heard = get('heard')
    heard.replaceChildren()
    for (const line of notes()) {
      const row = tag(
        'p',
        '00:' + String(Math.ceil(60 - line.time)).padStart(2, '0') + '   “' + line.text + '”',
      )
      heard.append(row)
    }
    get('conversations').hidden = !heard.childElementCount
    leads.replaceChildren()
    if (!clock.final) {
      track('Main objective')
      if (clock.endings.has('humanity') && !clock.authorized) {
        const recall = tag('button', 'Recall 4917')
        recall.onclick = () => {
          clock.recall()
          game.pin = undefined
          modal.close()
        }
        leads.append(recall)
      }
      if (clock.clues.has('7304')) track('Northeast quay', 75.78, -141.42)
      else track('Downtown notice', 35.45, -85.11)
      if (clock.clues.has('vale-id')) track('Meridian gate', 107.89, -35.49)
      else track('Lost property', 99, 71.5)
    }
    get('tracks').hidden = clock.final || clock.storyMode
    get('erase').hidden = true
    get('fresh').hidden = clock.storyMode
    open()
    modal.scrollTop = 0
  }
  get('fresh').onclick = () => {
    get('fresh').hidden = true
    get('erase').hidden = false
  }
  get('cancelErase').onclick = () => {
    get('fresh').hidden = false
    get('erase').hidden = true
  }
  get('confirmErase').onclick = () => {
    forget()
    game.story.clear()
    clock.fresh()
    game.pin = undefined
    modal.close()
  }
  get('back').onclick = () => modal.close()
  get('openJournal').onclick = get('endJournal').onclick = show
  return show
}
