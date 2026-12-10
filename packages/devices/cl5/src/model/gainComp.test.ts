// GAIN COMPENSATION (RM p31): with GC on, the level the I/O device sends to the network stays where
// it was when GC was turned on, whatever the analog gain does.
import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { headAmpOf } from './headamp'
import { compensatedGains, headAmpHpf, setGc } from './gainComp'

const start = produce(createInitialConsole(), applyLineCheck)

describe('GC and the head amp HPF (gainComp.ts)', () => {
  it('GC on keeps the gain of that moment for the port; off gives the analog gain back', () => {
    const g0 = headAmpOf(start, 'CH1')!.gain
    const on = produce(start, (c) => setGc(c, 'CH1', true))
    expect(on.channels.CH1.gc).toBe(true)
    const moved = produce(on, (c) => void (headAmpOf(c, 'CH1')!.gain = g0 + 20))
    expect(compensatedGains(moved, { 'Y1.1': g0 + 20, 'Y1.2': 5 })).toEqual({ 'Y1.1': g0, 'Y1.2': 5 })
    const off = produce(moved, (c) => setGc(c, 'CH1', false))
    expect(compensatedGains(off, { 'Y1.1': g0 + 20 })).toEqual({ 'Y1.1': g0 + 20 })
  })

  it('head amp HPF: the ports with HPF on, 80 Hz', () => {
    const c = produce(start, (x) => {
      headAmpOf(x, 'CH3')!.hpf = true
      x.omniHa[1].hpf = true
    })
    expect(headAmpHpf(c, [1])).toEqual({ 'Y1.3': 80, OMNI2: 80 })
  })
})
