import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole, type ConsoleState } from './console'
import { groupOf, linkChannels, syncLinks, unlinkChannels } from './chlink'
import { dbToStep, stepToDb } from './fader'
import { headAmpOf } from './headamp'

const c0 = createInitialConsole()
/** An edit followed by the link sync, like the store does. */
const edit = (c: ConsoleState, fn: (x: ConsoleState) => void) => {
  const next = produce(c, fn)
  return produce(next, (d) => syncLinks(c, next, d))
}

describe('channel link groups (RM p76-80)', () => {
  it('LINK forms group A; a new group starts with all but CH ON and MUTE (RM p77)', () => {
    const d = produce(c0, (x) => linkChannels(x, ['CH1', 'CH2']))
    const g = groupOf(d, 'CH2')!
    expect(g.letter).toBe('A')
    expect(g.members).toEqual(['CH1', 'CH2'])
    expect(g.params.FADER).toBe(true)
    expect(g.params['CH ON']).toBe(false)
    expect(g.params.MUTE).toBe(false)
  })

  it('a second group is B; a channel moved into another group leaves the old one', () => {
    let d = produce(c0, (x) => {
      linkChannels(x, ['CH1', 'CH2', 'CH3'])
      linkChannels(x, ['CH5', 'CH6'])
    })
    expect(groupOf(d, 'CH5')!.letter).toBe('B')
    d = produce(d, (x) => linkChannels(x, ['CH5', 'CH3']))
    expect(groupOf(d, 'CH3')!.letter).toBe('B')
    expect(groupOf(d, 'CH1')!.members).toEqual(['CH1', 'CH2'])
  })

  it('inputs and outputs cannot share a group (RM p76)', () => {
    const d = produce(c0, (x) => linkChannels(x, ['CH1', 'MIX1']))
    expect(groupOf(d, 'CH1')).toBeUndefined()
  })

  it('ST IN L and R join together', () => {
    const d = produce(c0, (x) => linkChannels(x, ['CH1', 'STIN1L']))
    expect(groupOf(d, 'CH1')!.members).toEqual(['CH1', 'STIN1L', 'STIN1R'])
  })

  it('UNLINK removes channels; a group of one channel disappears', () => {
    const d = produce(produce(c0, (x) => linkChannels(x, ['CH1', 'CH2'])), (x: ConsoleState) => unlinkChannels(x, ['CH2']))
    expect(d.links.input).toEqual([])
  })
})

describe('linked parameters follow', () => {
  const linked = produce(c0, (x) => linkChannels(x, ['CH1', 'CH2']))

  it('faders keep their level difference (RM p78 NOTE)', () => {
    const start = produce(linked, (x) => {
      x.channels.CH1.fader = dbToStep(0)
      x.channels.CH2.fader = dbToStep(-10)
    })
    const d = edit(start, (x) => void (x.channels.CH1.fader = dbToStep(-5)))
    expect(stepToDb(d.channels.CH2.fader)).toBeCloseTo(-15, 0)
  })

  it('any member leads: moving the second channel moves the first (RM p76)', () => {
    const d = edit(linked, (x) => void (x.channels.CH2.fader = dbToStep(-5)))
    expect(stepToDb(d.channels.CH1.fader)).toBeCloseTo(-5, 0)
    const e = edit(linked, (x) => void (x.channels.CH2.eq.bands[1].gain = 3))
    expect(e.channels.CH1.eq.bands[1].gain).toBe(3)
  })

  it('head amp gains move by the same dB', () => {
    const start = produce(linked, (x) => void (headAmpOf(x, 'CH2')!.gain = 10))
    const d = edit(start, (x) => void (headAmpOf(x, 'CH1')!.gain += 6))
    expect(headAmpOf(d, 'CH2')!.gain).toBe(16)
  })

  it('EQ, sends and TO STEREO are copied; CH ON is not linked by default', () => {
    const d = edit(linked, (x) => {
      x.channels.CH1.eq.bands[0].gain = 6
      x.channels.CH1.sends[3].level = 700
      x.channels.CH1.toStereo = false
      x.channels.CH1.on = false
    })
    expect(d.channels.CH2.eq.bands[0].gain).toBe(6)
    expect(d.channels.CH2.sends[3].level).toBe(700)
    expect(d.channels.CH2.toStereo).toBe(false)
    expect(d.channels.CH2.on).toBe(true)
  })

  it('only the buses chosen in SEND PARAMETER follow', () => {
    const start = produce(linked, (x) => void (x.links.input[0].sends[3] = false))
    const d = edit(start, (x) => {
      x.channels.CH1.sends[3].level = 700
      x.channels.CH1.sends[4].level = 600
    })
    expect(d.channels.CH2.sends[3].level).toBe(c0.channels.CH2.sends[3].level)
    expect(d.channels.CH2.sends[4].level).toBe(600)
  })

  it('a parameter switched off in LINK PARAMETER does not follow', () => {
    const start = produce(linked, (x) => void (x.links.input[0].params.FADER = false))
    const d = edit(start, (x) => void (x.channels.CH1.fader = dbToStep(-5)))
    expect(d.channels.CH2.fader).toBe(start.channels.CH2.fader)
  })

  it('unlinked channels are not touched', () => {
    const d = edit(linked, (x) => void (x.channels.CH1.fader = dbToStep(-5)))
    expect(d.channels.CH3.fader).toBe(c0.channels.CH3.fader)
  })
})
