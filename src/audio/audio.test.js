import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createAudio} from './index.js'
import {score} from './score.js'

test('blocked audio never interrupts the game', async () => {
  const audio = createAudio()
  audio.configure({sound: false})
  assert.equal(await audio.unlock(), false)
  audio.configure({sound: true})
  assert.equal(await audio.unlock(), false) // No AudioContext in Node.
  audio.update({active: true})
  audio.event({type: 'dash'})
  audio.dispose()
})

test('one grouped shatter, immediate actions, no missed beat backlog', () => {
  const notes = []
  const song = score({phrase: (bus, now) =>
    (wave, hz, gain, offset, duration) => notes.push({bus, at: now + offset, duration})})
  function cue(event) {
    notes.length = 0
    song.cue(.033, event)
    return notes.length
  }
  const empty = cue({type: 'seal', count: 0})
  const three = cue({type: 'seal', count: 3})
  assert(three > empty)
  assert.equal(cue({type: 'seal', count: 90}), three)
  for (const type of ['dash', 'warning', 'hit', 'revive']) {
    cue({type})
    assert.equal(notes[0].at, .033)
  }
  song.advance(0, {})
  notes.length = 0
  song.advance(120, {pressure: 1, bossActive: true})
  assert(notes.length <= 6)
  assert(notes.every(n => n.at >= 120))
})

// Optional real browser check: CHROMIUM_PATH=/path/to/chromium node --test src/audio/*.test.js
test('Web Audio: gesture, bounded voices, dedup, suspend, resume and mute', {
  skip: !process.env.CHROMIUM_PATH, timeout: 20000
}, async t => {
  const {chromium} = await import('playwright-core')
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH})
  t.after(() => browser.close())
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('http://afterwake.test/**', async route => {
    const name = new URL(route.request().url()).pathname.slice(1)
    if (!['index.js','instruments.js','score.js'].includes(name))
      return route.fulfill({contentType: 'text/html', body: '<button>Start</button>'})
    return route.fulfill({contentType: 'text/javascript', body: await readFile(new URL(name, import.meta.url))})
  })
  await page.goto('http://afterwake.test/')
  const locked = await page.evaluate(async () => {
    const Context = window.AudioContext
    window.AudioContext = class extends Context {
      constructor(opts) { super(opts); window.audioCtx = this }
      creates = 0
      gains = 0
      createGain() { this.gains++; return super.createGain() }
      createOscillator() { this.creates++; return super.createOscillator() }
      createBufferSource() { this.creates++; return super.createBufferSource() }
    }
    window.gameSound = (await import('/index.js')).createAudio()
    window.frame = {active: true, speed: 12, turn: -1, pressure: .74}
    gameSound.update(frame)
    document.querySelector('button').onclick = async () => {
      await gameSound.unlock()
      gameSound.update(frame)
    }
    return !window.audioCtx
  })
  assert(locked)
  await page.click('button')
  await page.waitForFunction(() => audioCtx?.state === 'running' && audioCtx.creates > 0)
  const result = await page.evaluate(() => {
    const seal = {type:'seal', count:7, chorus:true, stitch:true}
    gameSound.event({...seal, id:0})
    const first = audioCtx.creates
    gameSound.event({...seal, id:0})
    gameSound.event({...seal, id:1, predicted:true})
    const dedup = audioCtx.creates === first
    for (let i = 1; i <= 100; ++i) gameSound.event({...seal, id:i})
    const before = audioCtx.creates
    gameSound.event({type:'hit'})
    gameSound.update({...frame, paused:true})
    return {dedup, audibleHit:audioCtx.creates > before, gains:audioCtx.gains}
  })
  assert(result.dedup && result.audibleHit)
  assert(result.gains <= 38) // 4 mix, 4 foil, 20 FX, 10 music
  await page.waitForFunction(() => audioCtx.state === 'suspended')
  await page.evaluate(() => {
    gameSound.event({id:101, type:'dash'})
    gameSound.configure({music:false})
    gameSound.update(frame)
  })
  await page.waitForFunction(() => audioCtx.state === 'running')
  assert(await page.evaluate(() => {
    gameSound.update(frame)
    const n = audioCtx.creates
    gameSound.event({id:101, type:'dash'})
    gameSound.configure({sound:false})
    return n === audioCtx.creates
  }))
  await page.waitForFunction(() => audioCtx.state === 'suspended')
  await page.evaluate(() => gameSound.dispose())
  await page.waitForFunction(() => audioCtx.state === 'closed')
  // Verify actual signal, not only that nodes were allocated.
  const levels = await page.evaluate(async () => {
    const {instruments} = await import('/instruments.js')
    const {score} = await import('/score.js')
    const ctx = new OfflineAudioContext(2, 24000, 24000)
    const bank = instruments(ctx)
    bank.mix({effects:1, music:1, warnings:1})
    const song = score(bank)
    song.cue(0, {type:'seal', count:5, chorus:true, stitch:true})
    const rendered = await ctx.startRendering()
    return [0,1].map(i => rendered.getChannelData(i).reduce((p, x) => Math.max(p, Math.abs(x)), 0))
  })
  assert(levels.every(peak => peak > .05 && peak < 1))
  assert.deepEqual(errors, [])
})
