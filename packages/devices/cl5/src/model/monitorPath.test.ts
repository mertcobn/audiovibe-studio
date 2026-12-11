import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { keyInCueFilter, monitorFeeds } from './monitorPath'
import { portFeeds } from './outputPorts'
import { dbToStep, PAN_LIMIT, UNITY_STEP } from './fader'
import { pressCue } from './monitor'
import { mountPremium, rackIn } from './rack'
import { makeBasis } from './sourceBasis'

const start = produce(createInitialConsole(), applyLineCheck)
type C = typeof start
const mon = (c: C) => monitorFeeds(c, 1, 32)
const H = Math.SQRT1_2 // -3 dB
const ST = H * H // CH5 on STEREO L/R: pan -3 dB, BAL -3 dB

describe('MONITOR and PHONES (OM p64, RM p102-107)', () => {
  it('factory: MONITOR source STEREO, PHONES carry STEREO L/R, no cue', () => {
    const f = mon(start)
    expect(f.cueActive).toBe(false)
    expect(f.phones[0][4]).toBeCloseTo(ST)
    expect(f.phones[1][4]).toBeCloseTo(ST)
    expect(f.monitorOut[0][4]).toBeCloseTo(ST)
  })

  it('MONITOR FADER acts on PHONES through PHONES LEVEL LINK (RM p103)', () => {
    const down = produce(start, (x) => void (x.monitor.monitor.fader = 0))
    expect(mon(down).phones[0][4]).toBe(0)
    expect(mon(produce(down, (x) => void (x.monitor.monitor.phonesLink = false))).phones[0][4]).toBeCloseTo(ST)
  })

  it('MONITOR LEVEL knob: in series with MONITOR FADER on MONITOR OUT, and on PHONES through PHONES LEVEL LINK (RM p103)', () => {
    const half = monitorFeeds(start, 1, 32, undefined, 0.5)
    expect(half.monitorOut[0][4]).toBeCloseTo(ST * 0.5)
    expect(half.phones[0][4]).toBeCloseTo(ST * 0.5)
    const unlinked = monitorFeeds(produce(start, (x) => void (x.monitor.monitor.phonesLink = false)), 1, 32, undefined, 0.5)
    expect(unlinked.phones[0][4]).toBeCloseTo(ST)
    expect(unlinked.monitorOut[0][4]).toBeCloseTo(ST * 0.5)
  })

  it('MONITOR OUT: DIMMER, ON; PHONES are not dimmed', () => {
    const dim = produce(start, (x) => {
      x.monitor.monitor.dimmerOn = true
      x.monitor.monitor.dimmer = -20
    })
    expect(mon(dim).monitorOut[0][4]).toBeCloseTo(ST * 0.1)
    expect(mon(dim).phones[0][4]).toBeCloseTo(ST)
    expect(mon(produce(start, (x) => void (x.monitor.monitor.output = false))).monitorOut[0][4]).toBe(0)
  })

  it('source MONO feeds both sides; LCR adds MONO on C', () => {
    const d = produce(start, (x) => {
      x.channels.CH5.toMono = true
      x.channels.MONO.fader = UNITY_STEP
    })
    const mono = mon(produce(d, (x) => void (x.monitor.monitor.source = 'MONO')))
    expect(mono.phones[0][4]).toBeCloseTo(1)
    expect(mono.phones[1][4]).toBeCloseTo(1)
    const lcr = mon(produce(d, (x) => void (x.monitor.monitor.source = 'LCR')))
    expect(lcr.monitor[2][4]).toBeCloseTo(1)
    expect(lcr.monitor[0][4]).toBeCloseTo(ST)
  })

  it('DEFINE: MIX 1 on both sides; OMNI sources carry nothing', () => {
    const d = produce(start, (x) => {
      x.channels.CH5.sends[0].level = UNITY_STEP
      x.channels.MIX1.fader = UNITY_STEP
      x.monitor.monitor.source = 'DEFINE'
      x.monitor.monitor.define = ['MIX1']
    })
    expect(mon(d).phones[0][4]).toBeCloseTo(1)
    expect(mon(d).phones[1][4]).toBeCloseTo(1)
    expect(mon(produce(start, (x) => void (x.monitor.monitor.source = 'OMNI12'))).phones[0].every((g) => g === 0)).toBe(true)
  })

  it('MONO MONITOR sums L and R', () => {
    const d = produce(start, (x) => {
      x.channels.CH5.pan = -PAN_LIMIT
      x.monitor.monitor.mono = true
    })
    const f = mon(d)
    expect(f.phones[0][4]).toBeCloseTo(f.phones[1][4])
    expect(f.phones[0][4]).toBeGreaterThan(0)
  })
})

describe('CUE (RM p109-113)', () => {
  const cued = (c: C, keys: string[]) => produce(c, (x) => pressCue(x, keys))

  it('input PFL: before the fader and [ON]; PHONES carry the cue instead of the monitor', () => {
    const d = cued(produce(start, (x) => {
      x.channels.CH5.fader = 0
      x.channels.CH5.on = false
    }), ['CH5'])
    const f = mon(d)
    expect(f.cueActive).toBe(true)
    expect(f.cue[0][4]).toBeCloseTo(1)
    expect(f.cue[1][4]).toBeCloseTo(1)
    expect(f.phones[0][4]).toBeCloseTo(1)
    expect(f.phones[0][0]).toBe(0) // the kick is in STEREO, not in the cue
  })

  it('PFL TRIM; AFL follows the fader; POST PAN follows the pan', () => {
    const d = cued(start, ['CH5'])
    expect(mon(produce(d, (x) => void (x.monitor.cue.inputTrim = -20))).cue[0][4]).toBeCloseTo(0.1)
    const afl = produce(d, (x) => {
      x.monitor.cue.input = 'AFL'
      x.channels.CH5.fader = dbToStep(-20)
    })
    expect(mon(afl).cue[0][4]).toBeCloseTo(0.1, 3)
    const pp = produce(d, (x) => {
      x.monitor.cue.input = 'POST PAN'
      x.channels.CH5.pan = -PAN_LIMIT
    })
    expect(mon(pp).cue[0][4]).toBeCloseTo(1)
    expect(mon(pp).cue[1][4]).toBeCloseTo(0)
  })

  it('ST IN cue: each side on its own side', () => {
    const d = cued(produce(start, (x) => {
      x.patch.input.STIN1L = 'DANTE1'
      x.patch.input.STIN1R = 'DANTE2'
    }), ['STIN1L', 'STIN1R'])
    const f = mon(d)
    expect(f.cue[0][0]).toBeCloseTo(1)
    expect(f.cue[1][0]).toBe(0)
    expect(f.cue[1][1]).toBeCloseTo(1)
  })

  it('DCA cue: members after the fader with the DCA level; UNITY at 0 dB; DCA TRIM', () => {
    const d = cued(produce(start, (x) => {
      x.channels.CH5.dca[0] = true
      x.dcas[0].fader = dbToStep(-20)
    }), ['DCA1'])
    expect(mon(d).cue[0][4]).toBeCloseTo(0.1, 3)
    expect(mon(produce(d, (x) => void (x.monitor.cue.dcaUnity = true))).cue[0][4]).toBeCloseTo(1)
    expect(mon(produce(d, (x) => void (x.monitor.cue.dcaTrim = 20))).cue[0][4]).toBeCloseTo(1, 3)
    expect(mon(d).cue[0][3]).toBe(0) // CH4 not in DCA 1
  })

  it('output cue: MIX 1 PFL before its fader, AFL after', () => {
    const d = cued(produce(start, (x) => void (x.channels.CH5.sends[0].level = UNITY_STEP)), ['MIX1'])
    expect(mon(d).cue[0][4]).toBeCloseTo(1) // MIX 1 fader still at -∞
    expect(mon(produce(d, (x) => void (x.monitor.cue.output = 'AFL'))).cue[0][4]).toBe(0)
  })

  it('MONITOR OUT carries the cue only with CUE INTERRUPTION; CUE OUT: CUE LEVEL and CUE OUTPUT', () => {
    const d = cued(start, ['CH1'])
    expect(mon(d).monitorOut[0][0]).toBeCloseTo(1)
    expect(mon(d).monitorOut[0][4]).toBe(0)
    const noInt = mon(produce(d, (x) => void (x.monitor.monitor.cueInterruption = false)))
    expect(noInt.monitorOut[0][4]).toBeCloseTo(ST)
    expect(noInt.phones[0][0]).toBeCloseTo(1) // PHONES still cue
    expect(mon(d).cueOut[0][0]).toBeCloseTo(1)
    expect(mon(produce(d, (x) => void (x.monitor.cue.level = dbToStep(-20)))).cueOut[0][0]).toBeCloseTo(0.1, 3)
    expect(mon(produce(d, (x) => void (x.monitor.cue.outputOn = false))).cueOut[0][0]).toBe(0)
  })

  it('output ports: DANTE 36 (MONITOR OUT L) and DANTE 39 (CUE OUT L), RM p16', () => {
    const d = cued(start, ['CH1'])
    const p = portFeeds(d, 1, 32, ['DANTE36', 'DANTE39'])
    expect(p.DANTE36[0]).toBeCloseTo(1)
    expect(p.DANTE39[0]).toBeCloseTo(1)
    expect(portFeeds(start, 1, 32, ['DANTE36']).DANTE36[4]).toBeCloseTo(ST)
  })
})

describe('MONITOR SOURCE OMNI (RM p105-106): the OMNI IN jacks of audiovibe studio', () => {
  const basis = makeBasis(['Y1.1', 'Y1.2', 'OMNI1', 'OMNI2', 'OMNI3', 'OMNI4', 'OMNI5', 'OMNI6', 'OMNI7', 'OMNI8'])
  const onBasis = (c: C) => monitorFeeds(c, basis, 10)

  it('OMNI 3-4: OMNI IN 3 on L, 4 on R', () => {
    const f = onBasis(produce(start, (x) => void (x.monitor.monitor.source = 'OMNI34')))
    expect(f.phones[0][4]).toBe(1)
    expect(f.phones[0][5]).toBe(0)
    expect(f.phones[1][5]).toBe(1)
  })

  it('DEFINE with OMNI 7-8 and STEREO', () => {
    const f = onBasis(produce(start, (x) => {
      x.monitor.monitor.source = 'DEFINE'
      x.monitor.monitor.define = ['OMNI78']
    }))
    expect(f.phones[0][8]).toBe(1)
    expect(f.phones[1][9]).toBe(1)
  })
})

describe('OTHER cue group: KEY IN, EFFECT and PREMIUM RACK CUE (RM p62, p110, p141)', () => {
  const D0 = UNITY_STEP
  const heard = (row: number[]) => row.some((g) => Math.abs(g) > 1e-6)

  it('KEY IN CUE of CH5 DYNAMICS 1 (SELF POST EQ) puts CH5 on both sides of the cue', () => {
    const c = produce(start, (x) => pressCue(x, ['OTHER'], { id: 'CH5', d: 0 }))
    const f = mon(c)
    expect(f.cueActive).toBe(true)
    expect(f.phones[0][4]).toBeGreaterThan(0)
    expect(f.phones[1][4]).toBeCloseTo(f.phones[0][4])
  })

  it('KEY IN CUE hears through the KEY IN FILTER of a GATE (RM p62)', () => {
    const c = produce(start, (x) => {
      x.channels.CH5.dynamics[0].type = 'GATE'
      x.channels.CH5.dynamics[0].keyFilter = { type: 'HPF', freq: 1000, q: 0.7 }
      pressCue(x, ['OTHER'], { id: 'CH5', d: 0 })
    })
    expect(keyInCueFilter(c)).toEqual({ type: 'HPF', freq: 1000, q: 0.7 })
    const off = produce(c, (x) => void (x.channels.CH5.dynamics[0].keyFilter.type = null))
    expect(keyInCueFilter(off)).toBeNull()
    expect(keyInCueFilter(start)).toBeNull()
    const fx = produce(start, (x) => pressCue(x, ['OTHER'], { id: 'FX1', d: 0 }))
    expect(keyInCueFilter(fx)).toBeNull()
  })

  it('KEY IN CUE hears the KEY IN SOURCE: another channel of the block', () => {
    const c = produce(start, (x) => {
      x.channels.CH5.dynamics[0].keyIn = 'CH6'
      pressCue(x, ['OTHER'], { id: 'CH5', d: 0 })
    })
    const f = mon(c)
    expect(f.phones[0][5]).toBeGreaterThan(0)
    expect(f.phones[0][4]).toBe(0)
  })

  it('EFFECT CUE: the rack output (CH5 → MIX 17 → FX 1)', () => {
    const c = produce(start, (x) => {
      x.channels.CH5.sends[16].on = true
      x.channels.CH5.sends[16].level = D0
      pressCue(x, ['OTHER'], { id: 'FX1', d: 0 })
    })
    const f = mon(c)
    expect(f.cueActive).toBe(true)
    expect(heard(f.phones[0]) || heard(f.phones[1])).toBe(true)
  })

  it('Dynamic EQ SIDECHAIN CUE: the unit input through the band sidechain filter (RM p150)', () => {
    const c = produce(start, (x) => {
      mountPremium(x, 1, 'Dynamic EQ', 'DUAL')
      x.channels.CH5.sends[16].on = true
      x.channels.CH5.sends[16].level = D0
      x.channels.MIX17.fader = D0
      x.patch.output[rackIn('premium', 1, 'L')] = 'MIX17'
      pressCue(x, ['OTHER'], { id: 'PR1SC2', d: 0 })
    })
    const f = mon(c)
    expect(f.cueActive).toBe(true)
    expect(heard(f.phones[0])).toBe(true)
    // band 2 starts as a Bell at 5 kHz (premium.ts): a band-pass at its FREQUENCY and Q
    expect(keyInCueFilter(c)).toMatchObject({ type: 'BPF', freq: 5000 })
    const shelf = produce(c, (x) => void (x.racks.premium[0].units[0]['2 TYPE'] = 'Hi Shelf'))
    expect(keyInCueFilter(shelf)).toMatchObject({ type: 'HPF' })
  })

  it('EFFECT CUE of a rack nothing is sent to: no input signal in the cue', () => {
    const f = mon(produce(start, (x) => pressCue(x, ['OTHER'], { id: 'FX2', d: 0 })))
    expect(heard(f.phones[0].slice(0, 32)) || heard(f.phones[1].slice(0, 32))).toBe(false)
  })
})
