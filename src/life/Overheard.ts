import lines from './dialogue.json'

// Optional recollections never grant codes or act as mission keys.
let key = 't60.overheard.v1'
const known = new Set<string>()
export function loadNotes(story: boolean) {
  key = story ? 't60.story.overheard.v1' : 't60.overheard.v1'
  known.clear()
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (Array.isArray(saved))
      for (const line of lines) if (line.hint && saved.includes(line.hint)) known.add(line.hint)
  } catch {
    /* Session only */
  }
}
loadNotes(false)
export function remember(id: string) {
  if (known.has(id)) return
  known.add(id)
  try {
    localStorage.setItem(key, JSON.stringify([...known]))
  } catch {
    /* Session only */
  }
}
export function forget() {
  known.clear()
  try {
    localStorage.removeItem(key)
  } catch {
    /* Session only */
  }
}
export function notes() {
  return lines.filter((line) => line.hint && known.has(line.hint))
}
