import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { UNITY_STEP } from './fader'
import { consoleFeeds, RACK_METER_PORTS, rackPortRows, rackThrough, reverbFeeds } from './rackPath'
import { fxWetColumn } from './consoleSources'
import { inputChannelLevel } from './meter'
import { busFeeds, inputRow } from './signalPath'
import { mountPremium, mountRack } from './rack'
import { cueFeeds } from './monitorPath'
import { rackOutColumn } from './rackProc'
import type { ReverbSettings } from '../audio/reverbDsp'
import type { FxSettings } from '../audio/fxTypes'

const start = produce(createInitialConsole(), applyLineCheck)
type C = typeof start
/** Rio input 5 (CH5) as heard by a channel, through the racks. */
const heard = (c: C, id: string) => inputRow(c, consoleFeeds(c, 1, 32), id, 1, 32)?.[4] ?? 0

/** CH5 → MIX 17 at 0 dB, MIX 17 at 0 dB: the factory effect send of FX 1 (RM p16, p137). */
const fxSend = produce(start, (x) => {
  x.channels.CH5.sends[16].level = UNITY_STEP
  x.channels.MIX17.fader = UNITY_STEP
})
/** The same with FX 1 and FX 2 on BYPASS: the racks pass their input, as every rack did before the reverb (the routing alone). */
const dry = produce(fxSend, (x) => {
  x.racks.fx[0].bypass = true
  x.racks.fx[1].bypass = true
})
/** Column of the reverb sound of FX n in a row of a 32-input device. */
const WET = (n: number, side: 'L' | 'R' = 'L') => fxWetColumn(32, n, side)
/** The reverb of FX n as heard by a channel. */
const heardWet = (c: C, id: string, n: number, side: 'L' | 'R' = 'L') => inputRow(c, consoleFeeds(c, 1, 32), id, 1, 32)?.[WET(n, side)] ?? 0

describe('effect send and return (RM p137-138)', () => {
  it('factory: MIX 17 → FX 1 → ST IN 1: with no send, ST IN 1 hears nothing', () => {
    expect(heard(start, 'STIN1L')).toBe(0)
  })

  it('CH5 → MIX 17 → FX 1 L(A) → ST IN 1L and 1R: one input of a 2 IN effect goes to both outputs', () => {
    expect(rackThrough(fxSend, 'FX1L')).toEqual(['FXIN1L'])
    expect(rackThrough(fxSend, 'FX1R')).toEqual(['FXIN1L'])
    expect(heard(dry, 'STIN1L')).toBeCloseTo(1)
    expect(heard(dry, 'STIN1R')).toBeCloseTo(1)
    // REV-X Hall at MIX BAL 100%: the return is the reverb sound only, L on L and R on R
    expect(heard(fxSend, 'STIN1L')).toBe(0)
    expect(heardWet(fxSend, 'STIN1L', 1, 'L')).toBeCloseTo(1)
    expect(heardWet(fxSend, 'STIN1R', 1, 'R')).toBeCloseTo(1)
    expect(heardWet(fxSend, 'STIN1L', 1, 'R')).toBe(0)
  })

  it('the return reaches STEREO through the ST IN channel; without racks in the loop it does not', () => {
    // CH6 out of STEREO itself: it reaches STEREO only through FX 1 and ST IN 1
    const d = produce(dry, (x) => {
      x.channels.CH6.sends[16].level = UNITY_STEP
      x.channels.CH6.toStereo = false
      x.channels.STIN1L.fader = x.channels.STIN1R.fader = UNITY_STEP
    })
    expect(consoleFeeds(d, 1, 32).STL[5]).toBeGreaterThan(0)
    expect(busFeeds(d, 1, 32).STL[5]).toBe(0)
    // with the reverb on, STEREO hears the reverb sound of FX 1 instead
    const w = produce(d, (x) => void (x.racks.fx[0].bypass = false))
    expect(consoleFeeds(w, 1, 32).STL[5]).toBe(0)
    expect(consoleFeeds(w, 1, 32).STL[WET(1)]).toBeGreaterThan(0)
    expect(busFeeds(w, 1, 32).STL[WET(1)]).toBe(0)
  })

  it('the rack input is the MIX output: MIX 17 [ON] off silences the return', () => {
    expect(
      heard(
        produce(dry, (x) => void (x.channels.MIX17.on = false)),
        'STIN1L',
      ),
    ).toBe(0)
    // the reverb hears nothing either
    expect(reverbFeeds(produce(fxSend, (x) => void (x.channels.MIX17.on = false)), 1, 32, consoleFeeds(fxSend, 1, 32))[0]).not.toBeNull()
    const off = produce(fxSend, (x) => void (x.channels.MIX17.on = false))
    expect(reverbFeeds(off, 1, 32, consoleFeeds(off, 1, 32))[0]!.row.every((g) => g === 0)).toBe(true)
  })

  it('FXIN 1L NO ASSIGN or ST IN 1L repatched: no return', () => {
    expect(
      heard(
        produce(dry, (x) => void (x.patch.output.FXIN1L = null)),
        'STIN1L',
      ),
    ).toBe(0)
    expect(heardWet(produce(fxSend, (x) => void (x.patch.input.STIN1L = 'DANTE40')), 'STIN1L', 1)).toBe(0)
    expect(
      heard(
        produce(dry, (x) => void (x.patch.input.STIN1L = 'DANTE40')),
        'STIN1L',
      ),
    ).toBe(0)
  })

  it('both inputs of a 2 IN effect patched: L → L, R → R (STEREO type)', () => {
    const d = produce(dry, (x) => {
      x.patch.output.FXIN1R = 'MIX18'
      x.channels.CH6.sends[17].level = UNITY_STEP
      x.channels.MIX18.fader = UNITY_STEP
    })
    expect(rackThrough(d, 'FX1R')).toEqual(['FXIN1R'])
    const f = consoleFeeds(d, 1, 32)
    expect(inputRow(d, f, 'STIN1L', 1, 32)![4]).toBeCloseTo(1)
    expect(inputRow(d, f, 'STIN1L', 1, 32)![5]).toBe(0)
    expect(inputRow(d, f, 'STIN1R', 1, 32)![5]).toBeCloseTo(1)
    expect(inputRow(d, f, 'STIN1R', 1, 32)![4]).toBe(0)
  })

  it('a 1 IN effect sums its inputs to both outputs', () => {
    const d = produce(fxSend, (x) => {
      x.racks.fx[0].effect = 'REVERB HALL'
      x.patch.output.FXIN1R = 'MIX18'
    })
    expect(rackThrough(d, 'FX1L')).toEqual(['FXIN1L', 'FXIN1R'])
    expect(rackThrough(d, 'FX1R')).toEqual(['FXIN1L', 'FXIN1R'])
  })

  it('an empty rack returns nothing', () => {
    const d = produce(fxSend, (x) => mountRack(x, 'fx', 1, 'BLANK'))
    expect(heard(d, 'STIN1L')).toBe(0)
    expect(heardWet(d, 'STIN1L', 1)).toBe(0)
    expect(reverbFeeds(d, 1, 32, consoleFeeds(d, 1, 32))[0]).toBeNull()
  })

  it('a return sent on into another effect still arrives: ST IN 1 → MIX 18 → FX 2 → ST IN 2', () => {
    const d = produce(dry, (x) => {
      x.channels.STIN1L.sends[17].level = UNITY_STEP
      x.channels.MIX18.fader = UNITY_STEP
    })
    expect(heard(d, 'STIN2L')).toBeCloseTo(1)
    // with both reverbs on: FX 2 hears the reverb of FX 1 and ST IN 2 returns FX 2's reverb
    const w = produce(d, (x) => void (x.racks.fx[0].bypass = x.racks.fx[1].bypass = false))
    const rv = reverbFeeds(w, 1, 32, consoleFeeds(w, 1, 32))
    expect(rv[1]!.row[WET(1)]).toBeCloseTo(1)
    expect(heardWet(w, 'STIN2L', 2)).toBeCloseTo(1)
  })

  it('an effect return fed back into its own effect stays finite (RM p138 NOTE: oscillation)', () => {
    const d = produce(dry, (x) => {
      x.channels.STIN1L.sends[16].level = UNITY_STEP
    })
    const g = heard(d, 'STIN1L')
    expect(Number.isFinite(g)).toBe(true)
    expect(g).toBeGreaterThan(1)
    // a reverb fed its own return: the gains stay finite, the loop is in the sound (the reverb limits it, reverbDsp.ts)
    const w = produce(fxSend, (x) => void (x.channels.STIN1L.sends[16].level = UNITY_STEP))
    const rv = reverbFeeds(w, 1, 32, consoleFeeds(w, 1, 32))[0]!
    expect(rv.row[WET(1)]).toBeCloseTo(1)
    expect(rv.row.every((v) => Number.isFinite(v))).toBe(true)
  })

  it('a cue on the return channel carries the effect return', () => {
    const d = produce(fxSend, (x) => void (x.channels.STIN1L.cue = true))
    const [L] = cueFeeds(d, 1, 32, consoleFeeds(d, 1, 32))
    expect(L[WET(1)]).toBeGreaterThan(0)
    expect(L[4]).toBe(0)
  })
})

describe('GEQ, PEQ and Premium racks pass their units side to side', () => {
  /** MIX 1 carries CH5 at 0 dB. */
  const mix1 = produce(start, (x) => {
    x.channels.CH5.sends[0].level = UNITY_STEP
    x.channels.MIX1.fader = UNITY_STEP
  })

  it('31BandGEQ: one unit, L only (GEQ 1 is 31BandGEQ at the factory, RM p125)', () => {
    const d = produce(mix1, (x) => {
      x.patch.output.GEQIN1L = 'MIX1'
      x.patch.input.CH30 = 'GEQ1L'
      x.patch.input.CH31 = 'GEQ1R'
    })
    expect(heard(d, 'CH30')).toBeCloseTo(1)
    expect(heard(d, 'CH31')).toBe(0)
  })

  it('Flex15GEQ: unit B (R) → B only', () => {
    const d = produce(mix1, (x) => {
      mountRack(x, 'geq', 2, 'Flex15GEQ')
      x.patch.output.GEQIN2R = 'MIX1'
      x.patch.input.CH30 = 'GEQ2R'
      x.patch.input.CH31 = 'GEQ2L'
    })
    expect(heard(d, 'CH30')).toBeCloseTo(1)
    expect(heard(d, 'CH31')).toBe(0)
  })

  it('Premium Rack: empty at the factory, a mounted processor passes A → A', () => {
    const patch = (x: C) => {
      x.patch.output.PRIN1L = 'MIX1'
      x.patch.input.CH30 = 'PR1L'
    }
    expect(heard(produce(mix1, patch), 'CH30')).toBe(0)
    const d = produce(mix1, (x) => {
      mountPremium(x, 1, 'Portico5033', 'DUAL')
      patch(x)
    })
    // the processor works in the mixer: CH30 hears its output column (rackProc.ts), not the input itself
    expect(heard(d, 'CH30')).toBe(0)
    expect(inputRow(d, consoleFeeds(d, 1, 32), 'CH30', 1, 32)![rackOutColumn(32, 'premium', 1, 'L')]).toBeCloseTo(1)
    // BYPASS: A → A unprocessed
    const by = produce(d, (x) => void (x.racks.premium[0].bypass[0] = true))
    expect(heard(by, 'CH30')).toBeCloseTo(1)
  })
})

describe('rack meters (RM p139: input and output meters of a rack)', () => {
  it('rack ports carry the send and the return: FX 1 IN L and OUT L/R hear CH5, IN R nothing', () => {
    const rows = rackPortRows(fxSend, 1, 32, consoleFeeds(fxSend, 1, 32))
    const at = (p: string) => rows[RACK_METER_PORTS.indexOf(p)][4]
    expect(at('FXIN1L')).toBeCloseTo(1)
    expect(at('FXIN1R')).toBe(0)
    // the outputs carry the reverb sound (MIX BAL 100%)
    const wet = (p: string, side: 'L' | 'R') => rows[RACK_METER_PORTS.indexOf(p)][WET(1, side)]
    expect(at('FX1L')).toBe(0)
    expect(wet('FX1L', 'L')).toBeCloseTo(1)
    expect(wet('FX1R', 'R')).toBeCloseTo(1)
    expect(at('FX2L')).toBe(0)
  })

  it('a return channel meters its rack output; a DANTE channel its device input', () => {
    expect(inputChannelLevel(start, 'STIN1L', {}, 'PRE D.GAIN', { FX1L: -20 })).toBe(-20)
    expect(inputChannelLevel(start, 'STIN1L', {}, 'PRE D.GAIN', {})).toBe(-Infinity)
    expect(inputChannelLevel(start, 'CH5', { 1: [0, 0, 0, 0, -12] }, 'PRE D.GAIN', { FX1L: -20 })).toBe(-12)
  })
})

describe('reverb in the EFFECT racks (reverb.ts; RM p141 MIX BAL, Data List)', () => {
  const ret = (c: C, side: 'L' | 'R' = 'L') => {
    const row = inputRow(c, consoleFeeds(c, 1, 32), `STIN1${side}`, 1, 32)!
    return { dry: row[4], wet: row[WET(1, side)] }
  }

  it('factory: no send, no reverb anywhere: every reverb column is silent', () => {
    const f = consoleFeeds(start, 1, 32)
    for (const row of Object.values(f)) for (let n = 1; n <= 8; n++) expect(row[WET(n)]).toBe(0)
    expect(reverbFeeds(start, 1, 32, f).map((r) => (r ? r.row.some((g) => g !== 0) : null))).toEqual([false, false, false, false, false, false, false, false])
  })

  it('MIX BAL: 100% reverb only (factory), 50% half and half, 0% the input only', () => {
    expect(ret(fxSend)).toEqual({ dry: 0, wet: 1 })
    const half = ret(produce(fxSend, (x) => void (x.racks.fx[0].fx.mixBal = 50)))
    expect(half.dry).toBeCloseTo(0.5)
    expect(half.wet).toBeCloseTo(0.5)
    expect(ret(produce(fxSend, (x) => void (x.racks.fx[0].fx.mixBal = 0)))).toEqual({ dry: 1, wet: 0 })
  })

  it('BYPASS: the input passes unprocessed, no reverb', () => {
    const r = ret(dry)
    expect(r.dry).toBeCloseTo(1)
    expect(r.wet).toBe(0)
    expect(reverbFeeds(dry, 1, 32, consoleFeeds(dry, 1, 32))[0]).toBeNull()
  })

  it('the other effect types make their sound too (ECHO in FX 1): MIX BAL 100 % is the effect only', () => {
    const d = produce(fxSend, (x) => void (x.racks.fx[0].effect = 'ECHO'))
    expect(ret(d)).toEqual({ dry: 0, wet: 1 })
    const fx = reverbFeeds(d, 1, 32, consoleFeeds(d, 1, 32))[0]!
    expect(fx.settings).toMatchObject({ kind: 'fx', type: 'ECHO' })
    // BYPASS: the input passes unprocessed
    const by = produce(d, (x) => void (x.racks.fx[0].bypass = true))
    expect(ret(by)).toEqual({ dry: 1, wet: 0 })
    expect(reverbFeeds(by, 1, 32, consoleFeeds(by, 1, 32))[0]).toBeNull()
  })

  it('a 2 IN effect other than a reverb hears L and R apart; with one input patched, that one on both', () => {
    const both = produce(fxSend, (x) => {
      x.racks.fx[0].effect = 'STEREO DELAY'
      x.patch.output.FXIN1R = 'MIX18'
      x.channels.CH6.sends[17].level = UNITY_STEP
      x.channels.MIX18.fader = UNITY_STEP
    })
    const two = reverbFeeds(both, 1, 32, consoleFeeds(both, 1, 32))[0]!
    expect(two.row[4]).toBeCloseTo(1)
    expect(two.row[5]).toBe(0)
    expect(two.rowR![5]).toBeCloseTo(1)
    expect(two.rowR![4]).toBe(0)
    const one = produce(fxSend, (x) => void (x.racks.fx[0].effect = 'STEREO DELAY'))
    const r1 = reverbFeeds(one, 1, 32, consoleFeeds(one, 1, 32))[0]!
    expect(r1.row[4]).toBeCloseTo(1)
    expect(r1.rowR![4]).toBeCloseTo(1)
    // a 1 IN effect: mono, no R row
    const mono = produce(fxSend, (x) => void (x.racks.fx[0].effect = 'MONO DELAY'))
    expect(reverbFeeds(mono, 1, 32, consoleFeeds(mono, 1, 32))[0]!.rowR).toBeUndefined()
  })

  it('SOLO, PLAY and REC buttons reach the effect', () => {
    const d = produce(fxSend, (x) => {
      x.racks.fx[0].effect = 'M.BAND COMP'
      x.racks.fx[0].fx.solo = ['HIGH']
    })
    expect((reverbFeeds(d, 1, 32, consoleFeeds(d, 1, 32))[0]!.settings as FxSettings).solo).toEqual(['HIGH'])
  })

  it('the reverb hears the rack input: FX 1 ← MIX 17 ← CH5 at 0 dB', () => {
    const rv = reverbFeeds(fxSend, 1, 32, consoleFeeds(fxSend, 1, 32))[0]!
    expect(rv.row[4]).toBeCloseTo(1)
    expect(rv.row.filter((g) => g !== 0)).toHaveLength(1)
    // MIX 17 fader at −∞: nothing goes in
    const down = produce(fxSend, (x) => void (x.channels.MIX17.fader = 0))
    expect(reverbFeeds(down, 1, 32, consoleFeeds(down, 1, 32))[0]!.row.every((g) => g === 0)).toBe(true)
  })

  it('tone by type, REV TIME and INI. DLY from the parameters (kept in ms)', () => {
    const rv = reverbFeeds(start, 1, 32, consoleFeeds(start, 1, 32))
    expect(rv.slice(0, 6).map((r) => (r!.settings as ReverbSettings).tone)).toEqual(['hall', 'room', 'plate', 'hall', 'room', 'plate'])
    expect((rv[0]!.settings as ReverbSettings).time).toBeCloseTo(start.racks.fx[0].fx.params['REV TIME'] as number / 1000)
    const d = produce(start, (x) => {
      x.racks.fx[0].fx.params['REV TIME'] = 1500
      x.racks.fx[0].fx.params['INI. DLY'] = 40
    })
    expect(reverbFeeds(d, 1, 32, consoleFeeds(d, 1, 32))[0]!.settings).toMatchObject({ tone: 'hall', time: 1.5, preDelay: 0.04 })
  })

  it('ST REVERB: REV TYPE picks the tone; REVERB STAGE sounds as a hall', () => {
    const d = produce(start, (x) => {
      x.racks.fx[0].effect = 'ST REVERB'
      x.racks.fx[0].fx.params = { 'REV TIME': 2000, 'REV TYPE': 'Plate', 'INI. DLY': 0 }
      x.racks.fx[1].effect = 'REVERB STAGE'
    })
    const rv = reverbFeeds(d, 1, 32, consoleFeeds(d, 1, 32))
    expect((rv[0]!.settings as ReverbSettings).tone).toBe('plate')
    expect((rv[1]!.settings as ReverbSettings).tone).toBe('hall')
  })

  it('inputs: a 1 IN reverb sums L and R; a 2 IN reverb with both inputs takes half of each', () => {
    const both = produce(fxSend, (x) => {
      x.patch.output.FXIN1R = 'MIX18'
      x.channels.CH6.sends[17].level = UNITY_STEP
      x.channels.MIX18.fader = UNITY_STEP
    })
    const two = reverbFeeds(both, 1, 32, consoleFeeds(both, 1, 32))[0]!
    expect(two.row[4]).toBeCloseTo(0.5)
    expect(two.row[5]).toBeCloseTo(0.5)
    const one = produce(both, (x) => void (x.racks.fx[0].effect = 'REVERB HALL'))
    const r1 = reverbFeeds(one, 1, 32, consoleFeeds(one, 1, 32))[0]!
    expect(r1.row[4]).toBeCloseTo(1)
    expect(r1.row[5]).toBeCloseTo(1)
  })

  it('the return channel fader and the STEREO bus carry the reverb as any other signal', () => {
    const d = produce(fxSend, (x) => {
      x.channels.STIN1L.fader = x.channels.STIN1R.fader = UNITY_STEP
    })
    const f = consoleFeeds(d, 1, 32)
    expect(f.STL[WET(1, 'L')]).toBeGreaterThan(0)
    expect(f.STR[WET(1, 'R')]).toBeGreaterThan(0)
    const down = produce(d, (x) => void (x.channels.STIN1L.fader = x.channels.STIN1R.fader = 0))
    expect(consoleFeeds(down, 1, 32).STL[WET(1, 'L')]).toBe(0)
  })
})
