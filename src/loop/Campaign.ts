import type { Ending } from './Endings'

// The index is the number of completed chapters, including first impact.
export const chapters: readonly { title: string; mission: string; ending?: Ending; actions: string[] }[] = [
  {
    title: 'The First Impact',
    mission: 'Look up with L. Stay in the city through impact and the first reversal.',
    actions: [],
  },
  {
    title: 'Beneath the City',
    mission:
      'Read the downtown evacuation order. Use the code at the quay, then enter the vault and recover the schematic.',
    ending: 'bunker',
    actions: ['order', 'panel', 'vault'],
  },
  {
    title: 'The Last Family',
    mission:
      'Find Nora, Sam and Ellie by Residential. Lead them north along the avenue and seal the vault together.',
    ending: 'family',
    actions: ['family', 'panel', 'vault'],
  },
  {
    title: 'The Scientist',
    mission:
      'Find your ID at lost property. Scan it at Meridian, open the shutter and take the lift to the central log.',
    ending: 'scientist',
    actions: ['milo', 'badge', 'console'],
  },
  {
    title: 'Humanity Saved',
    mission: 'Read the outdoor tracking terminal at Meridian. Use its launch code at Coastal Defense.',
    ending: 'humanity',
    actions: ['meridian', 'defense'],
  },
  {
    title: 'Second Chance',
    mission:
      'Record a trajectory on the left B1 screen. Return in another loop, align the field and confirm deflection.',
    ending: 'second',
    actions: ['tidal'],
  },
  {
    title: 'The Sacrifice',
    mission:
      'Charge the B1 field again. Choose manual stabilization with X and hold the anchor at the central console.',
    ending: 'sacrifice',
    actions: ['tidal', 'console'],
  },
  {
    title: 'Break the Loop',
    mission:
      'Use the shutdown protocol at the B1 console. Reach Coastal Defense with your launch code before impact. No rewind after shutdown.',
    ending: 'break-loop',
    actions: ['console', 'defense'],
  },
]
export const campaignKey = 't60.campaign.v1'
export function permits(chapter: number, action: string) {
  if (chapter < 0) return true
  if ([3, 5, 6, 7].includes(chapter) && ['reader', 'shutter', 'lift', 'return'].includes(action)) return true
  return chapters[chapter]?.actions.includes(action) ?? false
}
