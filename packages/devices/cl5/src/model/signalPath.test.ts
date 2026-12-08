import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { busFeeds, inputChannelGain, outputStage } from './signalPath'
import { dbToStep, PAN_LIMIT, UNITY_STEP } from './fader'

const factory = createInitialConsole()
const start = produce(factory, applyLineCheck)
const feeds = (c: typeof start) => busFeeds(c, 1, 32)
const H = Math.SQRT1_2 // -3 dB: center of the pan law

describe('signal path: input channel → STEREO/MONO buses (OM p63)', () => {
  it('Scene 000: every fader at -∞, no input reaches a bus', () => {
    const f = feeds(factory)
    expect([...f.STL, ...f.STR, ...f.MONO].every((g) => g === 0)).toBe(true)
  })

  it('line check: CH5 at 0 dB, center pan, ST on: Rio input 5 feeds L and R at -3 dB, not MONO', () => {
    const f = feeds(start)
    expect(f.STL[4]).toBeCloseTo(H)
    expect(f.STR[4]).toBeCloseTo(H)
    expect(f.MONO[4]).toBe(0)
    expect(f.STL[26]).toBe(0)
  })

  it('[ON] off silences the channel on every bus', () => {
    const f = feeds(produce(start, (x) => void (x.channels.CH5.on = false)))
    expect(f.STL[4]).toBe(0)
    expect(f.STR[4]).toBe(0)
  })

  it('fader, DCA and digital gain add up in dB (RM p65)', () => {
    const d = produce(start, (x) => {
      x.channels.CH5.fader = dbToStep(-10)
      x.channels.CH5.digitalGain = 4
      x.channels.CH5.dca[0] = true
      x.dcas[0].fader = dbToStep(-14)
    })
    expect(inputChannelGain(d, 'CH5')).toBeCloseTo(0.1, 3)
  })

  it('a mute group mutes, a DCA turned off mutes, the dimmer attenuates (RM p69-72)', () => {
    const muted = produce(start, (x) => {
      x.channels.CH5.mute[0] = true
      x.muteGroups[0].on = true
    })
    expect(feeds(muted).STL[4]).toBe(0)
    const dimmed = produce(muted, (x) => void (x.muteGroups[0].dimmer = -20))
    expect(feeds(dimmed).STL[4]).toBeCloseTo(H * 0.1)
    const dcaOff = produce(start, (x) => {
      x.channels.CH5.dca[2] = true
      x.dcas[2].fader = UNITY_STEP
      x.dcas[2].on = false
    })
    expect(feeds(dcaOff).STL[4]).toBe(0)
  })

  it('TO ST PAN: hard left feeds only STEREO L (RM p33)', () => {
    const f = feeds(produce(start, (x) => void (x.channels.CH5.pan = -PAN_LIMIT)))
    expect(f.STL[4]).toBeCloseTo(1)
    expect(f.STR[4]).toBeCloseTo(0)
  })

  it('ST off / MONO on: only the MONO bus, ignoring pan (RM p33)', () => {
    const f = feeds(
      produce(start, (x) => {
        x.channels.CH5.toStereo = false
        x.channels.CH5.toMono = true
        x.channels.CH5.pan = PAN_LIMIT
      }),
    )
    expect(f.STL[4]).toBe(0)
    expect(f.STR[4]).toBe(0)
    expect(f.MONO[4]).toBeCloseTo(1)
  })

  it('LCR at CSR 100 %, center pan: only MONO; LCR button off: nothing (RM p35-36)', () => {
    const lcr = produce(start, (x) => {
      Object.assign(x.channels.CH5, { lcr: true, lcrOn: true, csr: 100 })
    })
    expect(feeds(lcr).MONO[4]).toBeCloseTo(1)
    expect(feeds(lcr).STL[4]).toBeCloseTo(0)
    const off = produce(lcr, (x) => void (x.channels.CH5.lcrOn = false))
    expect(feeds(off).MONO[4]).toBe(0)
  })

  it('the path follows the patch: CH1 on DANTE 5 sends Rio input 5, CH5 on DANTE 9 sends input 9', () => {
    const d = produce(start, (x) => {
      x.patch.input.CH1 = 'DANTE5'
      x.patch.input.CH5 = 'DANTE9'
    })
    const f = feeds(d)
    expect(f.STL[0]).toBe(0)
    expect(f.STL[4]).toBeCloseTo(H)
    expect(f.STL[8]).toBeCloseTo(2 * H) // CH5 plus CH9 on input 9
  })

  it('an unpatched channel or a broken DANTE INPUT PATCH is silent', () => {
    expect(feeds(produce(start, (x) => void (x.patch.input.CH5 = null))).STL[4]).toBe(0)
    expect(feeds(produce(start, (x) => void (x.dante.inputPatch[4] = null))).STL[4]).toBe(0)
  })

  it('two channels on one input add up; Ø on one of them cancels the other', () => {
    const both = produce(start, (x) => {
      x.patch.input.CH30 = 'DANTE5'
      x.channels.CH30.fader = UNITY_STEP
    })
    expect(feeds(both).STL[4]).toBeCloseTo(2 * H)
    expect(feeds(produce(both, (x) => void (x.channels.CH30.phase = true))).STL[4]).toBeCloseTo(0)
  })

  it('an insert with no return silences the channel (insert.ts)', () => {
    expect(feeds(produce(start, (x) => void (x.channels.CH5.insertOn = true))).STL[4]).toBe(0)
  })
})

describe('signal path: ST IN channels (RM p33-36)', () => {
  // ST IN 1 on Rio inputs 1 (L) and 2 (R), fader 0 dB
  const stin = produce(start, (x) => {
    x.patch.input.STIN1L = 'DANTE1'
    x.patch.input.STIN1R = 'DANTE2'
    for (const id of ['CH1', 'CH2']) x.channels[id].on = false
    for (const id of ['STIN1L', 'STIN1R']) x.channels[id].fader = UNITY_STEP
  })

  it('BALANCE center: L side only to STEREO L, R side only to STEREO R, both at -3 dB', () => {
    const f = feeds(stin)
    expect(f.STL[0]).toBeCloseTo(H)
    expect(f.STR[0]).toBe(0)
    expect(f.STL[1]).toBe(0)
    expect(f.STR[1]).toBeCloseTo(H)
  })

  it('BALANCE hard right: the L side disappears, the R side is at full level', () => {
    const f = feeds(produce(stin, (x) => {
      x.channels.STIN1L.pan = PAN_LIMIT
      x.channels.STIN1R.pan = PAN_LIMIT
    }))
    expect(f.STL[0]).toBeCloseTo(0)
    expect(f.STR[1]).toBeCloseTo(1)
  })

  it('PAN mode: each side is panned on its own, center feeds both buses', () => {
    const f = feeds(produce(stin, (x) => {
      x.channels.STIN1L.panMode = 'pan'
      x.channels.STIN1R.panMode = 'pan'
    }))
    expect(f.STL[0]).toBeCloseTo(H)
    expect(f.STR[0]).toBeCloseTo(H)
  })

  it('LR-MONO SELECT LL: both sides play the L input', () => {
    const f = feeds(produce(stin, (x) => {
      x.channels.STIN1L.lrMono = 'LL'
      x.channels.STIN1R.lrMono = 'LL'
    }))
    expect(f.STL[0]).toBeCloseTo(H)
    expect(f.STR[0]).toBeCloseTo(H)
    expect(f.STR[1]).toBe(0)
  })
})

describe('signal path: STEREO and MONO output channels (OM p63)', () => {
  it('line check: STEREO at 0 dB with [ON] passes the bus; BAL center is -3 dB per side (RM p36 curve)', () => {
    const s = outputStage(start, 'STL')
    expect(s.preEq).toBe(1)
    expect(s.preFader).toBe(1)
    expect(s.postOn).toBeCloseTo(H)
  })

  it('Scene 000: STEREO and MONO faders at -∞ stop the output, the PRE FADER point still sees the bus', () => {
    expect(outputStage(factory, 'STL').postOn).toBe(0)
    expect(outputStage(factory, 'MONO').postOn).toBe(0)
    expect(outputStage(factory, 'STL').preFader).toBe(1)
  })

  it('STEREO [ON] off stops the output', () => {
    expect(outputStage(produce(start, (x) => void (x.channels.STL.on = false)), 'STL').postOn).toBe(0)
  })

  it('BAL hard left: L at full level, R silent', () => {
    const d = produce(start, (x) => {
      x.channels.STL.pan = -PAN_LIMIT
      x.channels.STR.pan = -PAN_LIMIT
    })
    expect(outputStage(d, 'STL').postOn).toBeCloseTo(1)
    expect(outputStage(d, 'STR').postOn).toBeCloseTo(0)
  })

  it('MONO has no BAL: fader 0 dB passes at unity', () => {
    const d = produce(start, (x) => void (x.channels.MONO.fader = UNITY_STEP))
    expect(outputStage(d, 'MONO').postOn).toBeCloseTo(1)
  })

  it('an insert with no return at PRE FADER cuts PRE FADER and POST ON but not PRE EQ', () => {
    const d = produce(start, (x) => {
      x.channels.STL.insertOn = true
      x.channels.STL.insertPoint = 'PRE FADER'
    })
    expect(outputStage(d, 'STL')).toEqual({ preEq: 1, preFader: 0, postOn: 0 })
  })
})

describe('signal path: sends to MIX (OM p63 "To MIX", RM p37-39, p223)', () => {
  const D0 = UNITY_STEP
  // CH1 sends to MIX1 at 0 dB (factory: MIX sends PRE, VARI [PRE FADER], MONOx2)
  const s1 = produce(start, (x) => void (x.channels.CH1.sends[0].level = D0))
  const mix1 = (c: typeof start) => feeds(c).MIX1[0]

  it('factory: every send at -∞, no MIX is fed', () => {
    expect(feeds(start).MIX1.every((g) => g === 0)).toBe(true)
  })

  it('VARI PRE send at 0 dB: the channel signal at unity, whatever the fader', () => {
    expect(mix1(s1)).toBeCloseTo(1)
    expect(mix1(produce(s1, (x) => void (x.channels.CH1.fader = 0)))).toBeCloseTo(1)
  })

  it('channel [ON] off mutes the PRE send too (ganged ON switches, OM p63)', () => {
    expect(mix1(produce(s1, (x) => void (x.channels.CH1.on = false)))).toBe(0)
  })

  it('send [ON] off mutes the send; LEVEL sets it', () => {
    expect(mix1(produce(s1, (x) => void (x.channels.CH1.sends[0].on = false)))).toBe(0)
    expect(mix1(produce(s1, (x) => void (x.channels.CH1.sends[0].level = dbToStep(-20))))).toBeCloseTo(0.1, 3)
  })

  it('POST send follows the fader', () => {
    const post = produce(s1, (x) => {
      x.channels.CH1.sends[0].pre = false
      x.channels.CH1.fader = dbToStep(-20)
    })
    expect(mix1(post)).toBeCloseTo(0.1, 3)
  })

  it('PRE EQ vs PRE FADER: an insert with no return at PRE FADER cuts only the PRE FADER send', () => {
    const ins = produce(s1, (x) => {
      x.channels.CH1.insertOn = true
      x.channels.CH1.insertPoint = 'PRE FADER'
    })
    expect(mix1(ins)).toBe(0)
    expect(mix1(produce(ins, (x) => void (x.buses.mix[0].type = 'VARI_PRE_EQ')))).toBeCloseTo(1)
  })

  it('a muted DCA: POST ONLY keeps the PRE send, PRE&POST mutes it (RM p66)', () => {
    const dca = produce(s1, (x) => {
      x.channels.CH1.dca[0] = true
      x.dcas[0].fader = UNITY_STEP
      x.dcas[0].on = false
    })
    expect(mix1(dca)).toBeCloseTo(1)
    expect(mix1(produce(dca, (x) => void (x.dcas[0].muteTarget = 'prepost')))).toBe(0)
    expect(mix1(produce(dca, (x) => void (x.channels.CH1.sends[0].pre = false)))).toBe(0)
  })

  it('FIXED: no level, POST ON (RM p37)', () => {
    const fixed = produce(start, (x) => {
      x.buses.mix[0].type = 'FIXED'
      x.channels.CH1.fader = dbToStep(-20)
    })
    expect(mix1(fixed)).toBeCloseTo(0.1, 3)
  })

  it('STEREO pair: the send pan splits MIX1 (L) and MIX2 (R); PAN LINK follows the TO ST pan', () => {
    const st = produce(s1, (x) => {
      x.buses.mix[0].stereo = true
      x.channels.CH1.sends[1].level = D0
    })
    expect(feeds(st).MIX1[0]).toBeCloseTo(H)
    expect(feeds(st).MIX2[0]).toBeCloseTo(H)
    const left = produce(st, (x) => {
      x.channels.CH1.sends[0].pan = -PAN_LIMIT
      x.channels.CH1.sends[1].pan = -PAN_LIMIT
    })
    expect(feeds(left).MIX1[0]).toBeCloseTo(1)
    expect(feeds(left).MIX2[0]).toBeCloseTo(0)
    const link = produce(left, (x) => {
      x.buses.mix[0].panLink = true
      x.channels.CH1.pan = PAN_LIMIT
    })
    expect(feeds(link).MIX1[0]).toBeCloseTo(0)
    expect(feeds(link).MIX2[0]).toBeCloseTo(1)
  })

  it('FIXED STEREO pair takes POST PAN L/R: the TO ST pan', () => {
    const d = produce(start, (x) => {
      x.buses.mix[0].stereo = true
      x.buses.mix[0].type = 'FIXED'
      x.channels.CH1.pan = -PAN_LIMIT
    })
    expect(feeds(d).MIX1[0]).toBeCloseTo(1)
    expect(feeds(d).MIX2[0]).toBeCloseTo(0)
  })
})

describe('signal path: MIX output channels (OM p63 MIX block, RM p51)', () => {
  const mixUp = produce(start, (x) => {
    for (const id of ['CH1', 'CH2', 'CH3', 'CH4', 'CH5']) x.channels[id].sends[0].level = UNITY_STEP
    x.channels.MIX1.fader = UNITY_STEP
  })

  it('factory: MIX TO ST off (RM p51 screenshot), so a MIX does not reach STEREO', () => {
    expect(factory.channels.MIX1.toStereo).toBe(false)
    expect(feeds(mixUp).STL[0]).toBeCloseTo(feeds(start).STL[0])
  })

  it('MIX TO ST on: the MIX output joins STEREO, panned', () => {
    const d = produce(mixUp, (x) => void (x.channels.MIX1.toStereo = true))
    expect(feeds(d).STL[0]).toBeCloseTo(feeds(start).STL[0] + H)
  })

  it('MIX output: LEVEL, [ON]; PRE FADER metering point sees the bus', () => {
    expect(outputStage(mixUp, 'MIX1').postOn).toBeCloseTo(1)
    expect(outputStage(produce(mixUp, (x) => void (x.channels.MIX1.on = false)), 'MIX1')).toEqual({ preEq: 1, preFader: 1, postOn: 0 })
  })
})

describe('signal path: MATRIX (OM p63 MATRIX block, RM p37-39)', () => {
  it('input → MATRIX1 (POST at the factory) follows the fader', () => {
    const d = produce(start, (x) => {
      x.channels.CH1.sends[24].level = UNITY_STEP
      x.channels.CH1.fader = dbToStep(-20)
    })
    expect(feeds(d).MTRX1[0]).toBeCloseTo(0.1, 3)
  })

  it('done criterion of step 4: five drums → MIX1 → MATRIX1 (plan §9)', () => {
    const d = produce(start, (x) => {
      for (let n = 1; n <= 5; n++) x.channels[`CH${n}`].sends[0].level = UNITY_STEP
      x.channels.MIX1.fader = UNITY_STEP
      x.channels.MIX1.sends[0].level = UNITY_STEP // MIX1 → MATRIX1
    })
    const f = feeds(d)
    for (let i = 0; i < 5; i++) expect(f.MTRX1[i]).toBeCloseTo(1)
    expect(f.MTRX1[5]).toBe(0)
    // MIX1 [ON] off: a POST send stops; PRE FADER keeps sending
    const off = produce(d, (x) => void (x.channels.MIX1.on = false))
    expect(feeds(off).MTRX1[0]).toBe(0)
    expect(feeds(produce(off, (x) => void (x.channels.MIX1.sends[0].pre = true))).MTRX1[0]).toBeCloseTo(1)
  })

  it('STEREO → MATRIX: ST L to a STEREO MATRIX pair stays on its side (BAL)', () => {
    const d = produce(start, (x) => {
      x.buses.matrix[0].stereo = true
      for (const id of ['STL', 'STR']) for (const m of [0, 1]) x.channels[id].sends[m].level = UNITY_STEP
    })
    const f = feeds(d)
    // CH5: STEREO L at H·H (pan, BAL) → MATRIX1 at BAL center H
    expect(f.MTRX1[4]).toBeCloseTo(H * H * H)
    expect(f.MTRX2[4]).toBeCloseTo(H * H * H)
  })
})
