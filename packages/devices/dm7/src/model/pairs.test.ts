import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createDm7State } from './state'
import { syncPairs } from './pairs'
import { mixGains } from './gains'

const paired = () => {
  const s = createDm7State()
  return syncPairs(s, produce(s, (d) => { d.setup.pair[0] = true }))
}

describe('DM7 STEREO PAIR', () => {
  it('switching a pair on copies MIX 1 to MIX 2', () => {
    const s = createDm7State()
    const a = produce(s, (d) => { d.mixes[0].fader = -7; d.channels[3].sends[0] = { level: -4, on: true, pre: true } })
    const b = syncPairs(a, produce(a, (d) => { d.setup.pair[0] = true }))
    expect(b.mixes[1].fader).toBe(-7)
    expect(b.channels[3].sends[1]).toEqual({ level: -4, on: true, pre: true })
  })

  it('an edit on either side moves the other; pan stays per bus', () => {
    const s = paired()
    const a = syncPairs(s, produce(s, (d) => { d.mixes[1].fader = -3; d.mixes[1].pan = 20 }))
    expect(a.mixes[0].fader).toBe(-3)
    expect(a.mixes[0].pan).toBe(s.mixes[0].pan)
    const b = syncPairs(a, produce(a, (d) => { d.channels[5].sends[1].level = -12 }))
    expect(b.channels[5].sends[0].level).toBe(-12)
    const c = syncPairs(b, produce(b, (d) => { d.channels[5].sends[0].on = false }))
    expect(c.channels[5].sends[1].on).toBe(false)
  })

  it('unpaired buses are left alone', () => {
    const s = createDm7State()
    const a = syncPairs(s, produce(s, (d) => { d.mixes[1].fader = -3 }))
    expect(a.mixes[0].fader).toBe(s.mixes[0].fader)
  })

  it('heard: a channel sends to a pair with its pan (centre −3 dB a side, hard left only MIX 1)', () => {
    const s = produce(paired(), (d) => {
      d.channels[0].fader = 0
      d.channels[0].sends[0] = { level: 0, on: true, pre: false }
      d.channels[0].sends[1] = { level: 0, on: true, pre: false }
    })
    const g = mixGains(s).strips[0].sends
    expect(g[0]).toBeCloseTo(Math.SQRT1_2, 6)
    expect(g[1]).toBeCloseTo(Math.SQRT1_2, 6)
    const left = mixGains(produce(s, (d) => { d.channels[0].pan = -63 })).strips[0].sends
    expect(left[0]).toBeCloseTo(1, 6)
    expect(left[1]).toBe(0)
    // unpaired, the same send is mono at unity
    const mono = mixGains(produce(s, (d) => { d.setup.pair[0] = false })).strips[0].sends
    expect(mono[0]).toBeCloseTo(1, 6)
  })

  it('heard: the pair goes to its own side of STEREO; the odd bus pan is the balance', () => {
    const s = produce(paired(), (d) => {
      for (const m of [d.mixes[0], d.mixes[1]]) { m.fader = 0; m.toStereo = true }
    })
    const g = mixGains(s).mixes
    expect([g[0].l, g[0].r, g[1].l, g[1].r]).toEqual([1, 0, 0, 1])
    const right = mixGains(produce(s, (d) => { d.mixes[0].pan = 63 })).mixes
    expect(right[0].l).toBeCloseTo(0, 6)
    expect(right[1].r).toBe(1)
    // the even bus's own fader no longer counts: the odd bus holds the pair
    const muted = mixGains(produce(s, (d) => { d.mixes[0].mute = true })).mixes
    expect(muted[1].r).toBe(0)
  })
})
