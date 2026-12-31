import lines from './dialogue.json'

// Optional recollections never grant codes or act as mission keys.
const key = 't60.overheard.v1'
const known = new Set<string>()
try {
  const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
  if (Array.isArray(saved))
    for (const line of lines) if (line.hint && saved.includes(line.hint)) known.add(line.hint)
} catch {
  /* Session only */
}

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
