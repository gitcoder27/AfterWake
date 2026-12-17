// The instruments share one 2-second noise sample. No fetch, worklet, or gameplay RNG.
function makeNoise(ctx) {
  const noise = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  let seed = 8273
  for (let i = 0; i < data.length; ++i) {
    seed = Math.imul(1664525, seed) + 1013904223 | 0
    data[i] = seed / 2147483648
  }
  return noise
}

function makeWaves(ctx) {
  const wave = (...partials) => ctx.createPeriodicWave(
    new Float32Array(partials.length + 1), Float32Array.from([0, ...partials])
  )
  return {
    bass: wave(1, .36, .18, .04, .06),
    bow: wave(1, .15, .04, .02, .065),
    glass: wave(1, .09, .15, 0, .09, 0, .025),
    wood: wave(1, .53, .31, .21, .08, .08, .04),
  }
}

function oscillator(ctx, waves, wave) {
  const node = ctx.createOscillator()
  if (waves[wave]) node.setPeriodicWave(waves[wave])
  else node.type = wave
  return node
}

// One envelope, pan, filter and current source per slot. Web Audio sources are
// single-use, so replace just the source. Future notes occupy a slot too.
function pool(ctx, limit, waves, noise) {
  const voices = []
  function allocate(priority, now) {
    const free = voices.find(v => v.until <= now)
    if (free) return free
    if (voices.length < limit) {
      const gain = ctx.createGain()
      const out = ctx.createStereoPanner ? ctx.createStereoPanner() : gain
      if (out !== gain) gain.connect(out)
      const voice = {gain, out}
      voices.push(voice)
      return voice
    }
    // Sacrifice a remote sparkle before a local attack. Keep equal-priority
    // attacks intact, even during a simultaneous four-rider closure.
    const first = voices.reduce((a, b) =>
      b.priority < a.priority || (b.priority === a.priority && b.until < a.until) ? b : a
    )
    return first.priority < priority ? first : null
  }

  function release(voice) {
    if (!voice.source) return
    voice.source.stop()
    voice.source.disconnect()
    voice.source = null
    voice.until = 0
  }

  function play(bus, priority, at, wave, hz, level, length, {pan, attack = .004, to}) {
    const now = ctx.currentTime
    const v = allocate(priority, now)
    if (!v) return
    release(v)
    if (v.bus !== bus) {
      if (v.bus) v.out.disconnect()
      v.out.connect(bus)
      v.bus = bus
    }
    if (v.out.pan) v.out.pan.value = Math.max(-1, Math.min(1, pan))
    let frequency
    if (wave === 'water') {
      v.source = ctx.createBufferSource()
      v.source.buffer = noise
      if (!v.filter) {
        v.filter = ctx.createBiquadFilter()
        v.filter.type = 'bandpass'
        v.filter.Q.value = .85
        v.filter.connect(v.gain)
      }
      frequency = v.filter.frequency
      v.source.connect(v.filter)
    } else {
      v.source = oscillator(ctx, waves, wave)
      frequency = v.source.frequency
      v.source.connect(v.gain)
    }
    const t = Math.max(now, at)
    v.until = t + length
    v.priority = priority
    frequency.cancelScheduledValues(now)
    frequency.setValueAtTime(hz, t)
    if (to) frequency.exponentialRampToValueAtTime(to, t + length * .76)
    const env = v.gain.gain
    env.cancelScheduledValues(now)
    env.setValueAtTime(0, now)
    env.setValueAtTime(0, t)
    env.linearRampToValueAtTime(level, t + attack)
    env.exponentialRampToValueAtTime(level * .035, t + length * .91)
    env.linearRampToValueAtTime(0, v.until)
    if (wave === 'water') v.source.start(t, (t * .71) % .95)
    else v.source.start(t)
    v.source.stop(v.until)
  }
  function stop(bus) {
    for (const v of voices) if (!bus || v.bus === bus) release(v)
  }
  return {play, stop}
}

// Two uncorrelated spray bands and a gently beating pair of glass harmonics.
// Control changes are smoothed by Web Audio, not retriggered on render frames.
function foil(ctx, waves, noise, out) {
  const sources = []
  function layer(wave, pan, offset) {
    const gain = ctx.createGain()
    gain.gain.value = 0
    const side = ctx.createStereoPanner ? ctx.createStereoPanner() : null
    if (side) {
      side.pan.value = pan
      gain.connect(side)
      side.connect(out)
    } else gain.connect(out)
    let node, pitch
    if (wave === 'water') {
      node = ctx.createBufferSource()
      node.buffer = noise
      node.loop = true
      node.playbackRate.value = 1 + offset * .19
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = .69
      node.connect(filter)
      filter.connect(gain)
      pitch = filter.frequency
      node.start(0, offset)
    } else {
      node = oscillator(ctx, waves, wave)
      node.connect(gain)
      pitch = node.frequency
      node.start()
    }
    sources.push(node)
    return (t, hz, amplitude) => {
      pitch.setTargetAtTime(hz, t, .065)
      gain.gain.setTargetAtTime(amplitude, t, wave === 'water' ? .055 : .14)
    }
  }
  const left = layer('water', -.48, 0)
  const right = layer('water', .48, .53)
  const core = layer('bow', -.17)
  const halo = layer('sine', .23)
  let last = -1
  function update({speed = 12, turn = 0, dashing}) {
    const t = ctx.currentTime
    if (t - last < 1 / 30) return
    last = t
    const rush = dashing ? 1 : Math.max(0, Math.min(1, speed / 22))
    const lean = Math.min(1, Math.abs(turn))
    const spray = (.046 + lean * .04 + rush * .078) * rush
    const sweep = 350 + 1130 * rush ** 2 + lean * 295
    left(t, sweep * (.85 + .08 * Math.sin(2.8 * t)), spray * (1 + turn * .36))
    right(t, sweep * (1.23 + .1 * Math.sin(3.2 * t)), spray * (1 - turn * .36))
    const bow = lean * rush * (.021 + .004 * Math.sin(3.61 * t))
    const pitch = 292.8 + 1.4 * lean + .43 * Math.sin(4.2 * t)
    core(t, pitch, bow)
    halo(t, pitch * 2.003 + .6, bow * .45)
  }
  function stop() {
    for (const source of sources) {
      source.stop()
      source.disconnect()
    }
  }
  return {update, stop}
}

export function instruments(ctx) {
  const waves = makeWaves(ctx)
  const noise = makeNoise(ctx)
  const master = ctx.createGain()
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -11
  limiter.knee.value = 8
  limiter.ratio.value = 5
  limiter.attack.value = .003
  limiter.release.value = .14
  master.connect(limiter)
  limiter.connect(ctx.destination)
  const buses = {effects: ctx.createGain(), music: ctx.createGain(), warnings: ctx.createGain()}
  for (const bus of Object.values(buses)) bus.connect(master)
  const effects = pool(ctx, 20, waves, noise)
  const music = pool(ctx, 10, waves, noise)
  let bed
  let levels
  function mix(next) {
    levels = next
    master.gain.setTargetAtTime(next.quiet ? .45 : .84, ctx.currentTime, .024)
    for (const [channel, bus] of Object.entries(buses)) {
      const level = next[channel] * (next.quiet && channel === 'music' ? .5 : 1)
      bus.gain.setTargetAtTime(level, ctx.currentTime, .02)
      if (!level) silence(channel)
    }
  }
  function silence(channel) {
    const bus = buses[channel]
    effects.stop(bus)
    music.stop(bus)
    if (!channel || channel === 'effects') {
      bed?.stop()
      bed = null
    }
  }
  function land() {
    silence('music')
    bed?.stop()
    bed = null
  }
  function glide(state) {
    if (levels.effects > 0) {
      bed ??= foil(ctx, waves, noise, buses.effects)
      bed.update(state)
    }
  }
  // A phrase shares an exact origin, even when JS is busy drawing the sea.
  function phrase(channel, at, priority = 1, volume = 1, pan = 0) {
    const group = channel === 'music' ? music : effects
    return (wave, hz, level, delay, length, options = {}) => {
      if (!levels[channel]) return
      group.play(buses[channel], options.priority ?? priority, at + delay, wave, hz,
        volume * level, length, {...options, pan: pan + (options.pan || 0)})
    }
  }
  return {mix, silence, land, glide, phrase}
}
