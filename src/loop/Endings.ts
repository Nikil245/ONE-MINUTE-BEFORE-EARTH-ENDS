export const endings = {
  humanity: { name: 'Humanity saved', duration: 8, message: '' },
  'break-loop': {
    name: 'Break the Loop',
    duration: 15,
    message: 'The clock passes zero. For the first time, you have tomorrow.',
  },
  scientist: {
    name: 'The Scientist',
    duration: 12,
    message: 'You built the Chrono-Anchor. Only you can switch it off.',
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
