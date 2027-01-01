export const city = {
  roads: [-130, -78, -26, 26, 78, 130],
  blocks: [-104, -52, 0, 52, 104],
  coast: 150,
  ground: 0.15,
}
export const controls = {
  walk: 1.8,
  speed: 3.8,
  sprint: 6.8,
  acceleration: 15,
  braking: 20,
  jump: 5.8,
  gravity: 17.5,
  step: 1 / 60,
  boom: 3.73,
  fov: 56,
  target: 1.476,
  spawn: [0, 0.171, 6.9] as const,
  pitch: -0.105,
}
export const quality = {
  Low: { ratio: 0.78, shadow: 1024, range: 85, bloom: false },
  Medium: { ratio: 1, shadow: 2048, range: 125, bloom: true },
  High: { ratio: 1.5, shadow: 4096, range: 190, bloom: true },
}
export type Preset = keyof typeof quality
export interface Preferences {
  preset: Preset
  sensitivity: number
  sound: boolean
  musicVolume: number
  narratorVolume: number
  voiceVolume: number
  subtitles: boolean
  minimap: boolean
  reduceShake: boolean
  reduceFlash: boolean
}
export function preferences(): Preferences {
  const defaults: Preferences = {
    preset: 'High',
    sensitivity: 1,
    sound: true,
    musicVolume: 0.8,
    narratorVolume: 1,
    voiceVolume: 0.85,
    subtitles: true,
    minimap: true,
    reduceShake: false,
    reduceFlash: false,
  }
  try {
    const p = JSON.parse(localStorage.getItem('t60.settings') || 'null')
    if (
      p &&
      Object.hasOwn(quality, p.preset) &&
      p.sensitivity >= 0.2 &&
      p.sensitivity <= 2 &&
      typeof p.sound === 'boolean'
    )
      return {
        ...defaults,
        ...p,
        musicVolume: Number.isFinite(p.musicVolume)
          ? Math.max(0, Math.min(1, p.musicVolume))
          : defaults.musicVolume,
        narratorVolume: Number.isFinite(p.narratorVolume)
          ? Math.max(0, Math.min(1, p.narratorVolume))
          : defaults.narratorVolume,
        voiceVolume: Number.isFinite(p.voiceVolume)
          ? Math.min(1, Math.max(0, p.voiceVolume))
          : defaults.voiceVolume,
      }
  } catch {
    /* Storage may be disabled. */
  }
  return defaults
}
