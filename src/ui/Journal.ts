import { forget, notes } from '../life/Overheard'
import { Vector3 } from 'three'
import { clues, endings, type Clue, type Ending } from '../loop/Endings'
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
  const sheet = get('journal')
  const leads = get('leads')
  const entries = get('entries')
  const shelf = get('shelf')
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
      clock.total +
      (clock.total === 1 ? ' LOOP    /    ' : ' TOTAL LOOPS    /    ') +
      clock.endings.size +
      ' OF ' +
      count +
      ' ENDINGS'
    get('percentFound').textContent = Math.round((100 * clock.endings.size) / count) + '%'
    sheet.style.setProperty('--arc', (360 * clock.endings.size) / count + 'deg')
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
    shelf.replaceChildren()
    for (const [i, id] of (['humanity', 'bunker', 'scientist', 'break-loop'] as Ending[]).entries()) {
      const found = clock.endings.has(id)
      const row = document.createElement('article')
      row.append(tag('b', '0' + (i + 1)), tag('strong', found ? endings[id].name : 'Unknown ending'))
      if (!found) row.className = 'unknown'
      shelf.append(row)
    }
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
    get('tracks').hidden = clock.final
    get('erase').hidden = true
    get('fresh').hidden = false
    open()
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
    clock.fresh()
    game.pin = undefined
    modal.close()
  }
  get('back').onclick = () => modal.close()
  get('openJournal').onclick = get('endJournal').onclick = show
  return show
}
