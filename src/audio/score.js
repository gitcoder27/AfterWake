// Bellwater: D minor, open voicings. All phrases use the audio clock. The
// arguments after the instrument are Hz, peak gain, offset and duration (s).
const hz = midi => 440 * 2 ** ((midi - 69) / 12)
const chords = [
  [38, 57, 64, 69], [38, 53, 60, 65], [34, 53, 62, 69], [34, 57, 60, 64],
  [41, 57, 60, 67], [36, 55, 62, 64], [31, 53, 58, 62], [33, 55, 62, 64],
]
const step = .125 // 120 BPM, sixteenth notes

function beat(play, position, {pressure = 0, bossActive, draft}) {
  const bar = Math.floor(position / 16)
  const slot = position % 16
  const [root, lower, upper, top] = chords[bar % chords.length]
  const tide = Math.floor(bar / chords.length) % 4
  const bass = hz(bossActive ? (bar % 4 === 3 ? 33 : 38) : root)
  if (slot === 0) {
    play('bow', hz(lower) * .998, .035, 0, 2.8, {pan: -.44, attack: .54})
    play('sine', hz(upper) * 1.002, .039, .19, 2.5, {pan: .44, attack: .68})
  }
  if (draft) return
  // Low, round pulse against the dry rim. The upper notes are deliberately
  // sparse: most of the melody comes from the player's successful turns.
  if (slot === 0 || slot === (bar % 2 ? 10 : 7)) {
    play('bass', bass * (slot === 7 ? 1.5 : 1), .11, 0, .73, {attack: .013})
    play('sine', 113, .075, 0, .151, {to: 46})
  }
  if (slot === 4 || slot === 12) {
    play('water', 2250, .075, .008, .095, {to: 610, pan: .22})
    play('wood', 462, .032, .008, .067, {to: 382, pan: -.18})
  }
  // A 64-second phrase changes register and trades sides each pass. Leave
  // space for the warning woodblock and clock when either takes the lead.
  if (slot === 6 && (bar + tide) % 2 === 0 && !bossActive && pressure <= .8) {
    const call = [top, lower + 12, upper + 12, upper][tide]
    const side = tide % 2 ? -1 : 1
    play('glass', hz(call), .032, .012, .68, {pan: .36 * side})
    play('sine', hz(tide === 3 ? lower : upper), .02, tide === 1 ? .397 : .268, .8, {pan: -.45 * side})
  }
  if (slot === 14 && bar % 4 === 3) play('wood', hz(lower), .036, 0, .4, {pan: -.24})
  if (pressure > .23 && [2, 5, 9, 14].includes(slot)) {
    play('water', 4600, pressure * .08, 0, .081, {to: 2600, pan: slot % 2 ? -.38 : .38})
    if (pressure > .6 && slot % 2) play('bass', bass * 2, pressure * .061, 0, .19)
  }
  if (bossActive && slot % 8 === 0) {
    play('wood', 73.42, .077, 0, 1.18)
    play('glass', slot ? 411 : 440, .027, 0, .18, {pan: slot ? -.24 : .24})
  }
}

export function score(bank) {
  let position = 0, next = 0, catchIndex = 0
  function reset() {
    position = next = catchIndex = 0
  }
  function advance(now, state) {
    if (!next) next = now + .02
    // A late frame skips missed beats, never fires a backlog of notes.
    if (next < now - .06) {
      const missed = Math.ceil((now - next) / step)
      next += missed * step
      position += missed
    }
    while (next <= now + .115) {
      beat(bank.phrase('music', next), position++, state)
      next += step
    }
  }
  function cue(now, e) {
    const local = e.local !== false || ['end', 'boss', 'lastLight'].includes(e.type)
    const warning = ['hit', 'down', 'revive', 'warning', 'shield', 'rescue', 'lastLight'].includes(e.type)
    const priority = warning ? 5 : e.type === 'end' || e.type === 'boss' ? 4 : 2
    const play = bank.phrase(warning ? 'warnings' : 'effects', now,
      local ? priority : 0, local ? 1 : .33, local ? 0 : (e.playerId % 2 ? .44 : -.44))
    const glint = {priority: local ? 1 : 0}
    switch (e.type === 'hit' && e.blocked ? 'shield' : e.type) {
      case 'dash':
        play('water', 500, .39, 0, .31, {to: 4600, attack: .024})
        play('bass', 176, .16, 0, .19, {to: 58})
        play('sine', 356, .044, .024, .19, {to: 932})
        break
      case 'seal': {
        // Seam, glass, home chord, then the water closes over the city.
        play('water', 2880, .23, 0, .05, {to: 690})
        if (!e.count) {
          if (!e.boss) play('sine', 355, .065, .025, .23, {to: 212})
          break
        }
        const pitch = hz([74, 69, 72, 77, 74, 69, 65, 67][catchIndex++ % 8])
        play('bass', 148, .18, 0, .15, {to: 53})
        play('glass', pitch, .125, .066, .57)
        play('sine', 2.713 * pitch, .031, .069, .18, {...glint, pan: .19})
        if (!local) break
        play('sine', pitch * 1.501, .052, .19, .42, {...glint, pan: -.36})
        play('water', 1610, .122, .4, .25, {...glint, to: 410, attack: .039})
        if (e.chorus || e.count >= 3) {
          play('bow', 293.66, .097, .182, .8, {pan: .12, attack: .019})
          play('glass', 880, .052, .254, .62, {pan: -.43})
          play('sine', 1174.66, .043, .313, .58, {pan: .43})
        }
        if (e.stitch) {
          play('glass', 349.23, .075, .12, .82, {pan: -.58})
          play('glass', 523.25, .075, .15, .82, {pan: .58})
        }
        break
      }
      case 'anchor':
        play('glass', 349.23, .056, 0, .57, {pan: -.33})
        break
      case 'echo':
        if (e.count) play('glass', 880, .062, 0, .52, {pan: .23})
        break
      case 'hit':
      case 'down':
        play('water', 3090, .4, 0, .23, {to: 294})
        play('wood', 207, .197, 0, .29, {to: 62})
        play('bass', 116, .142, .12, .37, {to: 51})
        break
      case 'shield':
        play('glass', 760, .12, 0, .33, {to: 622})
        play('water', 1320, .2, 0, .25)
        break
      case 'warning':
        play('wood', 330, .093, 0, .16, {to: 311})
        play('wood', 415, .098, .15, .17, {to: 392})
        break
      case 'lastLight':
        play('bow', 220, .103, .25, .65, {attack: .039, pan: -.2})
        play('bow', 293.66, .119, .74, .7, {attack: .039, pan: .2})
        break
      case 'revive':
      case 'rescue':
      case 'upgrade':
        for (const [i, note] of [62, 69, 74].entries())
          play('glass', hz(note), .104, i * .093, .55, {pan: .25 * (i - 1)})
        break
      case 'boss': {
        // The approach is the clock winding up, not a successful strike.
        if (e.hit === false) {
          play('bass', 73.42, .124, 0, 1.23, {attack: .12})
          play('wood', 220, .082, 0, .18, {pan: -.25})
          play('wood', 293.66, .082, .5, .18, {pan: .25})
          break
        }
        // Each success lights a different note of the same three-note bell.
        const root = hz([50, 53, 57][(e.hits ?? 1) - 1] ?? 50)
        play('bow', root, .163, 0, 1.39)
        play('sine', root * 2, .106, 0, 1.16, {pan: -.19})
        play('sine', root * 4.838, .067, .012, .67, {pan: .19})
        play('glass', root * 8, .06, .033, .4)
        break
      }
      case 'end':
        for (const [i, note] of (e.won ? [50, 57, 64, 69, 74] : [57, 53, 50]).entries())
          play('bow', hz(note), .105, .095 * i, .94, {attack: .031, pan: (i - 1) * .13})
        break
    }
  }
  return {advance, cue, reset}
}
