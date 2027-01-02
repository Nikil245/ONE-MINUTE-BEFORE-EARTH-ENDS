import { epilogueDelay, rescueDuration } from './Interception'
export const endings = {
  humanity: { name: 'Humanity saved', duration: rescueDuration, message: '' },
  'break-loop': {
    name: 'Break the Loop',
    duration: 15 + epilogueDelay,
    message: 'The clock passes zero. For the first time, you have tomorrow.',
  },
  scientist: {
    name: 'The Scientist',
    duration: 12,
    message: 'You built the Chrono-Anchor. Only you can switch it off.',
  },
  family: {
    name: 'The Last Family',
    duration: 9,
    message: 'The doors held. Ellie made you promise to teach her the names of the stars.',
  },
  second: {
    name: 'Second Chance',
    duration: 11.6,
    message: 'The tide turns the asteroid. Your old bus pulls up on time. For once, you take it home.',
  },
  sacrifice: {
    name: 'The Sacrifice',
    duration: 16.8,
    message: 'Your hand held the anchor until the sky was clear. Ellie still looks for your star.',
  },
  bunker: {
    name: 'Beneath the City',
    duration: 10,
    message: 'You survived the impact. Earth did not. No one answers the radio.',
  },
} as const
export type Ending = keyof typeof endings
export const clues = {
  '4917': [
    'Code 4917',
    'Meridian confirmed the trajectory. Launch from Coastal Defense on the west side of Park North.',
  ],
  '7304': [
    'Vault 7304',
    'A civil defense order points to the northeast quay. Follow the eastern avenue north to the red beacon.',
  ],
  'vale-id': [
    'Meridian ID',
    'Dr. Adrian Vale • Lead Temporal Physicist. My face on a badge. Use the right-hand reader at Meridian’s gate.',
  ],
  'chronos-shutdown': [
    'Shutdown protocol',
    'With code 4917, cut power at the B1 console. The lift returns to the courtyard. Launch in the same minute.',
  ],
  blueprint: [
    'A torn schematic',
    'The vault’s backup power lines lead to a chamber below Meridian Research. The drawing is signed A. Vale.',
  ],
}
export type Clue = keyof typeof clues
