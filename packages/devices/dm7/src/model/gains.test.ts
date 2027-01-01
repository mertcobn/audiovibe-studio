import { describe, expect, it } from 'vitest'
import { createDm7State, OFF_DB } from './state'
import { dbToGain, mixGains, panGains } from './gains'

const open = () => {
  const s = createDm7State()
  s.channels[0].fader = 0
  return s
}

describe('DM7 gains', () => {
  it('dB to linear, −∞ is silence', () => {
    expect(dbToGain(0)).toBe(1)
    expect(dbToGain(-6)).toBeCloseTo(0.501, 3)
    expect(dbToGain(OFF_DB)).toBe(0)
  })

  it('pan −63…+63 is equal power, centre −3 dB a side', () => {
    expect(panGains(0)[0]).toBeCloseTo(Math.SQRT1_2, 6)
    expect(panGains(-63)).toEqual([1, 0])
    expect(panGains(63)[0]).toBe(0)
  })

  it('a channel at 0 dB goes to STEREO, centred', () => {
    const g = mixGains(open()).strips[0]
    expect(g.l).toBeCloseTo(Math.SQRT1_2, 6)
    expect(g.r).toBeCloseTo(Math.SQRT1_2, 6)
    expect(mixGains(createDm7State()).strips[0].l).toBe(0)
  })

  it('mute, a muted DCA, an active mute group or no STEREO assign silences it', () => {
    const cases = [
      (s: ReturnType<typeof open>) => (s.channels[0].mute = true),
      (s: ReturnType<typeof open>) => {
        s.channels[0].dca[3] = true
        s.dcas[3].mute = true
      },
      (s: ReturnType<typeof open>) => {
        s.channels[0].muteGroups[1] = true
        s.muteGroups[1] = true
      },
      (s: ReturnType<typeof open>) => (s.channels[0].toStereo = false),
    ]
    for (const f of cases) {
      const s = open()
      f(s)
      expect(mixGains(s).strips[0].l).toBe(0)
    }
  })

  it('a DCA adds its fader to the channel fader', () => {
    const s = open()
    s.channels[0].dca[0] = true
    s.dcas[0].fader = -6
    expect(mixGains(s).strips[0].l).toBeCloseTo(Math.SQRT1_2 * dbToGain(-6), 6)
  })

  it('MIX sends: post-fader follow the fader, pre-fader do not', () => {
    const s = createDm7State()
    s.channels[0].fader = -10
    s.channels[0].sends[0] = { level: 0, on: true, pre: false }
    s.channels[0].sends[1] = { level: 0, on: true, pre: true }
    s.channels[0].sends[2] = { level: 0, on: false, pre: true }
    const g = mixGains(s).strips[0].sends
    expect(g[0]).toBeCloseTo(dbToGain(-10), 6)
    expect(g[1]).toBe(1)
    expect(g[2]).toBe(0)
  })

  it('MIX out, its matrix sends and STEREO to the matrices', () => {
    const s = createDm7State()
    s.mixes[0].fader = -6
    s.mixes[0].matrix[2] = { level: 0, on: true, pre: false }
    s.stereo.matrix[0] = { level: -6, on: true, pre: false }
    const g = mixGains(s)
    expect(g.mixes[0].out).toBeCloseTo(dbToGain(-6), 6)
    expect(g.mixes[0].matrix[2]).toBeCloseTo(dbToGain(-6), 6)
    expect(g.mixes[0].l).toBe(0)
    expect(g.stereo.matrix[0]).toBeCloseTo(dbToGain(-6), 6)
    expect(g.stereo.l).toBe(1)
    s.stereo.mute = true
    expect(mixGains(s).stereo.l).toBe(0)
  })

  it('factory output patch (training video #4): OMNI OUT 1-14 = MIX 1-14, 15/16 = STEREO A L/R, AES off; phones level', () => {
    const g = mixGains(createDm7State())
    expect(g.outputs.slice(0, 16)).toEqual([...Array.from({ length: 14 }, (_, k) => `mix${k + 1}`), 'stL', 'stR'])
    expect(g.outputs.slice(16, 18)).toEqual(['off', 'off'])
    expect(g.phones).toBeCloseTo(dbToGain(-20), 6)
  })

  it('the output port patch decides what each OMNI OUT plays; a broken entry is silent', () => {
    const s = createDm7State()
    s.patch.outputs[0] = 'stL'
    s.patch.outputs[1] = 'mtx2'
    s.patch.outputs[2] = 'mix99'
    s.patch.outputs[3] = 'rubbish'
    expect(mixGains(s).outputs.slice(0, 5)).toEqual(['stL', 'mtx2', 'off', 'off', 'mix5'])
  })
})
