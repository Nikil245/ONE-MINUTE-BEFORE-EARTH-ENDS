import { session } from './browser.mjs'
await session(async (page) => {
  console.log(
    await page.evaluate(async () => {
      const { audio, game, physics: p, control: c, render, effects } = review
      const v = audio.narration,
        l = game.clock
      function check(ok, label) {
        if (!ok) throw Error(label + ' ' + l.phase + ' ' + l.elapsed + ' ' + game.story.line?.key)
      }
      const line = (id) =>
        check(
          v.source &&
            !audio.voices.source &&
            game.story.line?.key === id &&
            !document.querySelector('#speech').hidden,
          id,
        )
      function use(x, z) {
        p.reset(p.feet.clone().set(x, 0.171, z))
        for (let i = 0; i < 8; i++) render(1 / 60)
        c.interactions.trigger()
        render(0.1)
      }
      render(0.1)
      use(2.67, 5.26)
      line('milo')
      const hint = document.querySelector('#hint')
      check(!hint.getClientRects().length, 'subtitle over control hint')
      audio.enable(false)
      effects.prefs.sound = false
      render(0.1)
      check(!v.source && !document.querySelector('#speech').hidden, 'muted caption')
      effects.prefs.subtitles = false
      render(0.08)
      check(document.querySelector('#speech').hidden, 'subtitles off')
      effects.prefs.subtitles = effects.prefs.sound = true
      audio.enable(true)
      render(0.07)
      line('milo')
      render(4)
      line('question')
      render(2)
      line('reply')
      render(13.8 - l.elapsed)
      line('sight')
      use(70.06, 35.6)
      line('sight')
      render(1.42)
      line('family')
      render(3)
      line('run')
      check(v.bank.duration > 60, 'decode')
      render(70.35 - l.elapsed)
      line('again')
      render(2)
      render(13.7)
      check(!game.story.line, 'repeated reaction')
      use(99, 73)
      line('badge')
      render(0.35)
      check(!document.querySelector('#flashback').hidden, 'flashback')
      game.story.once('lab')
      render(0.2)
      line('lab')
      l.identify()
      render(3.6)
      line('tape')
      render(4)
      line('tape2')
      render(6)
      check(!v.source, 'end silence')
      l.replay()
      render(0.1)
      l.discover()
      check(l.launch(), 'launch')
      render(0.2)
      line('last')
      render(9)
      l.replay(true)
      render(0.1)
      check(l.launch(), 'second launch')
      render(0.2)
      check(!game.story.line, 'repeated final line')
      return { memories: [...game.story.memories], duration: v.bank.duration }
    }),
  )
})
