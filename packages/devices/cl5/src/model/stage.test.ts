import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { UNITY_STEP } from './fader'
import { setDeviceOutput } from './dante'
import { monitorFeeds } from './monitorPath'
import {
  computerOut as computerOutFull,
  createStage,
  inputAt,
  jackFeeds,
  phonesLevelGain,
  plug,
  stageMix as stageMixFull,
  unplug,
  type StageState,
} from './stage'

const start = produce(createInitialConsole(), applyLineCheck)
type C = typeof start
const H = Math.SQRT1_2

/** CH5 → MIX 1 at 0 dB; MIX 1 → DANTE 1 (factory patch, RM p16) → Rio OUTPUT 1. */
const wedgeMix = produce(start, (x) => {
  x.channels.CH5.sends[0].level = UNITY_STEP
  x.channels.MIX1.fader = UNITY_STEP
  setDeviceOutput(x.dante, 1, 1, 1)
})
const jacks = (c: C) => jackFeeds(c, 1, 32)
const stage = (fn: (s: StageState) => void) => produce(createStage(), fn)
/** The full-range L/R the computer plays. */
const stageMix = (...a: Parameters<typeof stageMixFull>) => stageMixFull(...a).main
const computerOut = (...a: Parameters<typeof computerOutFull>) => computerOutFull(...a).main

describe('stage jacks (Rio OUTPUT PATCH, OMNI OUT)', () => {
  it('at the factory every Rio jack is silent (Rio OUTPUT PATCH empty); OMNI OUT 7/8 carry ST L/R (RM p16)', () => {
    const j = jacks(start)
    for (let n = 1; n <= 16; n++) expect(j[`RIO${n}`].every((g) => g === 0)).toBe(true)
    expect(j.OMNIOUT7[4]).toBeCloseTo(H * H) // CH5: pan −3 dB, BAL −3 dB
    expect(j.OMNIOUT1.every((g) => g === 0)).toBe(true) // MIX 1: no sends at Scene 000
  })

  it('Rio OUTPUT 1 ← DANTE 1 carries MIX 1', () => {
    expect(jacks(wedgeMix).RIO1[4]).toBeCloseTo(1)
  })
})

describe('cables', () => {
  it('nothing is plugged when the site opens', () => {
    expect(Object.values(createStage().cables).every((j) => j === null)).toBe(true)
  })

  it('a jack takes one cable: plugging another input pulls the first one out', () => {
    const s = stage((x) => {
      plug(x, 'W1', 'RIO1')
      plug(x, 'W2', 'RIO1')
    })
    expect(s.cables.W1).toBeNull()
    expect(s.cables.W2).toBe('RIO1')
    expect(inputAt(s, 'RIO1')).toBe('W2')
  })

  it('plugging a plugged input elsewhere moves its cable; unplug pulls it out', () => {
    const s = stage((x) => {
      plug(x, 'W1', 'RIO1')
      plug(x, 'W1', 'OMNIOUT3')
    })
    expect(s.cables.W1).toBe('OMNIOUT3')
    expect(inputAt(s, 'RIO1')).toBeUndefined()
    expect(stage((x) => (plug(x, 'W1', 'RIO1'), unplug(x, 'RIO1'))).cables.W1).toBeNull()
  })

  it('no cable into the Rio AES/EBU outputs or unknown inputs', () => {
    const s = stage((x) => {
      plug(x, 'W1', 'RIO17')
      plug(x, 'X9', 'RIO1')
    })
    expect(s.cables.W1).toBeNull()
    expect('X9' in s.cables).toBe(false)
  })
})

describe('STAGE mix on the computer speakers (CLAUDE.md signal chain 5)', () => {
  const j = jacks(wedgeMix)
  const wedge = stage((x) => {
    plug(x, 'W1', 'RIO1')
    x.listen.W1 = true
  })

  it('a wedge plays in the centre: −3 dB on each side', () => {
    const [L, R] = stageMix(wedge, j, 32)
    expect(L[4]).toBeCloseTo(H)
    expect(R[4]).toBeCloseTo(H)
  })

  it('listen switch off, or no cable: silent', () => {
    expect(
      stageMix(
        produce(wedge, (x) => void (x.listen.W1 = false)),
        j,
        32,
      )[0][4],
    ).toBe(0)
    expect(
      stageMix(
        produce(wedge, (x) => unplug(x, 'RIO1')),
        j,
        32,
      )[0][4],
    ).toBe(0)
  })

  it('every missing link silences the wedge: MIX [ON], DANTE 1 NO ASSIGN, Rio OUTPUT PATCH', () => {
    const cut = (fn: (x: C) => void) => stageMix(wedge, jacks(produce(wedgeMix, fn)), 32)[0][4]
    expect(cut((x) => void (x.channels.MIX1.on = false))).toBe(0)
    expect(cut((x) => void (x.patch.output.DANTE1 = null))).toBe(0)
    expect(cut((x) => setDeviceOutput(x.dante, 1, 1, null))).toBe(0)
  })

  it('PA L plays left only, PA R right only; open switches add up', () => {
    const s = stage((x) => {
      plug(x, 'PAL', 'OMNIOUT7')
      plug(x, 'PAR', 'OMNIOUT8')
    })
    const [L, R] = stageMix(s, jacks(start), 32)
    expect(L[4]).toBeCloseTo(H * H)
    expect(R[4]).toBeCloseTo(H * H)
    const leftOnly = stageMix(
      produce(s, (x) => void (x.listen.PAR = false)),
      jacks(start),
      32,
    )
    expect(leftOnly[1][4]).toBe(0)
    const both = stageMix(
      produce(s, (x) => void ((x.cables.PAR = null), plug(x, 'W1', 'OMNIOUT8'), (x.listen.W1 = true))),
      jacks(start),
      32,
    )
    expect(both[0][4]).toBeCloseTo(H * H + H * H * H)
  })

  it('an IEM is stereo: its L input to the left, R to the right', () => {
    const s = stage((x) => {
      plug(x, 'IEM1L', 'OMNIOUT7')
      x.listen.IEM1 = true
      x.listen.PAL = x.listen.PAR = false
    })
    const [L, R] = stageMix(s, jacks(start), 32)
    expect(L[4]).toBeCloseTo(H * H)
    expect(R[4]).toBe(0)
  })

  it('TONMEISTER IEM (decision 46): a stereo IEM at FOH, off and unplugged as the site opens', () => {
    expect(createStage().listen.TM).toBe(false)
    expect([createStage().cables.TML, createStage().cables.TMR]).toEqual([null, null])
    const s = stage((x) => {
      plug(x, 'TML', 'OMNIOUT7')
      plug(x, 'TMR', 'OMNIOUT8')
      x.listen.TM = true
      x.listen.PAL = x.listen.PAR = x.listen.SUBL = x.listen.SUBR = false
    })
    // OMNI OUT 7/8 carry ST L/R (factory patch, RM p16): CH5 at -3 dB each side, then BAL
    const [L, R] = stageMix(s, jacks(start), 32)
    expect(L[4]).toBeCloseTo(H * H)
    expect(R[4]).toBeCloseTo(H * H)
    const off = stage((x) => {
      plug(x, 'TML', 'OMNIOUT7')
      plug(x, 'TMR', 'OMNIOUT8')
    })
    expect(stageMix(off, jacks(start), 32).every((side) => side.every((g) => g === 0))).toBe(true) // its listen switch is off
  })
})

describe('the computer speakers: PHONES or STAGE (decision 34)', () => {
  const mon = monitorFeeds(start, 1, 32)
  const j = jacks(start)

  it('PHONES: the console headphone out × PHONES LEVEL; nothing from the stage', () => {
    const s = stage((x) => void plug(x, 'PAL', 'OMNIOUT7'))
    expect(computerOut(s, mon, j, 32)[0][4]).toBeCloseTo(mon.phones[0][4])
    expect(
      computerOut(
        produce(s, (x) => void (x.phonesLevel = 5)),
        mon,
        j,
        32,
      )[0][4],
    ).toBeCloseTo(mon.phones[0][4] * phonesLevelGain(5))
    expect(
      computerOut(
        produce(s, (x) => void (x.phonesLevel = 0)),
        mon,
        j,
        32,
      )[0][4],
    ).toBe(0)
  })

  it('STAGE: the stage only, PHONES LEVEL does not act on it', () => {
    const s = stage((x) => void ((x.hear = 'STAGE'), (x.phonesLevel = 0)))
    expect(computerOut(s, mon, j, 32)[0].every((g) => g === 0)).toBe(true) // nothing plugged
    const pa = produce(s, (x) => void plug(x, 'PAL', 'OMNIOUT7'))
    expect(computerOut(pa, mon, j, 32)[0][4]).toBeCloseTo(H * H)
  })

  it('PHONES LEVEL taper: −∞ at 0, −12 dB at 5, 0 dB fully up', () => {
    expect(phonesLevelGain(0)).toBe(0)
    expect(20 * Math.log10(phonesLevelGain(5))).toBeCloseTo(-12.04, 1)
    expect(phonesLevelGain(10)).toBeCloseTo(1)
  })
})

describe('subs and side fills', () => {
  const j = jacks(start)
  const only = (fn: (x: StageState) => void) =>
    stage((x) => {
      for (const k of Object.keys(x.listen)) x.listen[k as keyof typeof x.listen] = false
      fn(x)
    })

  it('the PA and the subs are listened to when the site opens, the side fills are not', () => {
    const l = createStage().listen
    expect([l.PAL, l.PAR, l.SUBL, l.SUBR, l.SFL, l.SFR]).toEqual([true, true, true, true, false, false])
  })

  it('a sub goes to the low-pass path only: SUB L left, SUB R right', () => {
    const s = only((x) => {
      plug(x, 'SUBL', 'OMNIOUT7')
      plug(x, 'SUBR', 'OMNIOUT8')
      x.listen.SUBL = x.listen.SUBR = true
    })
    const out = stageMixFull(s, j, 32)
    expect(out.main[0][4]).toBe(0)
    expect(out.sub[0][4]).toBeCloseTo(H * H)
    expect(out.sub[1][4]).toBeCloseTo(H * H)
  })

  it('side fills are full range: SIDE FILL L left, SIDE FILL R right', () => {
    const s = only((x) => {
      plug(x, 'SFL', 'OMNIOUT7')
      x.listen.SFL = true
    })
    const out = stageMixFull(s, j, 32)
    expect(out.main[0][4]).toBeCloseTo(H * H)
    expect(out.main[1][4]).toBe(0)
    expect(out.sub[0][4]).toBe(0)
  })

  it('PHONES never feeds the subs', () => {
    const s = stage((x) => void plug(x, 'SUBL', 'OMNIOUT7'))
    expect(computerOutFull(s, monitorFeeds(start, 1, 32), j, 32).sub[0].every((g) => g === 0)).toBe(true)
  })
})
