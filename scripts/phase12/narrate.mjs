import { KokoroTTS } from '../../.phase12/node_modules/kokoro-js/dist/kokoro.js'
const tts = await KokoroTTS.from_pretrained(process.cwd() + '/models', { dtype: 'q8', device: 'cpu' })
for (const [i, text] of [
  'What if you had only sixty seconds left?',
  'And what if those sixty seconds never ended?',
  'Seven chapters.',
  'Seven destinies.',
  'One minute to change everything.',
].entries()) {
  const a = await tts.generate(text, { voice: 'am_onyx', speed: [0.86, 0.83, 0.82, 0.82, 0.78][i] })
  await a.save('vo' + i + '.wav')
  console.log(i, a.audio.length / 24000)
}
