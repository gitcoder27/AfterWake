import {instruments} from './instruments.js'
import {score} from './score.js'

const unit = x => Math.max(0, Math.min(1, Number(x) || 0))

export function createAudio() {
  const mix = {sound: true, music: 1, effects: 1, warnings: 1, quiet: false}
  let ctx, bank, song
  let active = false, paused = false, disposed = false, requested = false
  let wasWarning = false, lastWarning = -Infinity, lastTick = 0, ringOut = 0
  const heard = new Set()
  const visible = () => !globalThis.document?.hidden
  const enabled = () => !disposed && mix.sound && !paused && visible()
  const live = () => enabled() && active && ctx?.state === 'running'

  function hush() {
    bank?.silence()
    song?.reset()
    wasWarning = false
    lastWarning = -Infinity
    ringOut = 0
  }
  // Some browsers reject resume() until a fresh user gesture; never wait for
  // it in the game loop or try to replay sounds missed while it was blocked.
  function sync() {
    if (!ctx || disposed) return
    const running = enabled() && (active || ctx.currentTime < ringOut)
    if (requested === running) return
    requested = running
    if (!running) hush()
    const pending = running ? ctx.resume() : ctx.suspend()
    pending.catch(() => {})
  }
  function interrupted() {
    if (ctx.state !== 'running') hush()
  }
  async function unlock() {
    if (!mix.sound || disposed) return false
    try {
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext
      if (!Context) return false
      if (!ctx) {
        ctx = new Context({latencyHint: 'interactive'})
        bank = instruments(ctx)
        bank.mix(mix)
        song = score(bank)
        ctx.addEventListener('statechange', interrupted)
        globalThis.document?.addEventListener('visibilitychange', sync)
      }
      requested = true
      if (ctx.state !== 'running') await ctx.resume()
      return ctx.state === 'running' && !disposed
    } catch {
      if (!song) dispose()
      return false
    }
  }
  function configure(options) {
    if (disposed) return
    for (const key of ['music', 'effects', 'warnings']) {
      if (options[key] != null) mix[key] = unit(options[key])
    }
    if (options.quiet != null) mix.quiet = Boolean(options.quiet)
    if (options.sound != null) mix.sound = Boolean(options.sound)
    bank?.mix(mix)
    sync()
  }

  // Both a locked attack event and a nearby warning strip can arrive in the
  // same frame. Give that lane one call, not a stack of calls per attacker.
  function warn(now) {
    if (now - lastWarning < 1.26) return
    song.cue(now, {type: 'warning'})
    lastWarning = now
  }

  function update(state) {
    if (disposed) return
    paused = Boolean(state.paused)
    if (!paused) {
      const restart = state.active && (!active || state.tick < lastTick)
      if (restart) {
        heard.clear()
        hush()
      }
      if (active && !state.active) bank?.land()
      active = Boolean(state.active)
      lastTick = state.tick ?? 0
    }
    sync()
    if (!live()) return
    const now = ctx.currentTime
    bank.glide(state.draft ? {speed: 3, turn: 0} : state)
    if (mix.music) song.advance(now, state)
    const warning = Boolean(state.warning && !state.draft)
    if (warning && !wasWarning) warn(now)
    wasWarning = warning
  }
  function event(e) {
    if (disposed || e.predicted || e.confirmed === false) return
    if (e.id != null) {
      if (heard.has(e.id)) return
      heard.add(e.id)
      if (heard.size > 256) heard.delete(heard.values().next().value)
    }
    if (!live()) return
    if (e.type === 'warning') {
      if (e.local !== false) warn(ctx.currentTime)
      return
    }
    if (e.type === 'end') ringOut = ctx.currentTime + 1.48
    song.cue(ctx.currentTime, e)
  }
  function dispose() {
    if (disposed) return
    disposed = true
    globalThis.document?.removeEventListener('visibilitychange', sync)
    if (ctx) {
      ctx.removeEventListener('statechange', interrupted)
      hush()
      ctx.close().catch(() => {})
    }
    heard.clear()
  }
  return {unlock, configure, update, event, dispose}
}
