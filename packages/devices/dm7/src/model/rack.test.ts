import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { createDm7State, parseDm7State, type Dm7State } from './state'
import { FX_TYPES, GEQ_BANDS, premiumParams, PREMIUM_SLOTS, setFxType, setPremiumType, turnRack } from './rack'

const ed = (s: Dm7State, fn: (d: Dm7State) => void) => produce(s, fn)

describe('RACK (RM p.245-250, plug-ins p.350)', () => {
  it('16 FX racks, Premium racks and 16 GEQ racks, FX 1 HD Hall by default', () => {
    const s = createDm7State()
    expect(s.rack.fx).toHaveLength(16)
    expect(s.rack.geq).toHaveLength(16)
    expect(s.rack.premium).toHaveLength(PREMIUM_SLOTS)
    expect(s.rack.fx[0].type).toBe('HD Hall')
    expect(s.rack.geq[0].bands).toHaveLength(GEQ_BANDS)
  })
  it('a new FX type takes its default parameters; a parameter turns within its range', () => {
    let s = ed(createDm7State(), (d) => setFxType(d, 2, 'Stereo Delay'))
    expect(s.rack.fx[2].params).toEqual(FX_TYPES['Stereo Delay'].params.map((p) => p.def))
    s = ed(s, (d) => { turnRack(d, 'fx2p2', 500) })
    expect(s.rack.fx[2].params[2]).toBe(FX_TYPES['Stereo Delay'].params[2].max)
  })
  it('a GEQ band turns ±0.5 dB a detent, up to ±15', () => {
    const s = ed(createDm7State(), (d) => { turnRack(d, 'geq0b17', 3); turnRack(d, 'geq0b0', -100) })
    expect(s.rack.geq[0].bands[17]).toBe(1.5)
    expect(s.rack.geq[0].bands[0]).toBe(-15)
  })
  it('a Premium rack takes the CL5 processor with its initial values and turns them', () => {
    let s = ed(createDm7State(), (d) => setPremiumType(d, 0, 'U76'))
    expect(premiumParams(s.rack.premium[0]).INPUT).toBeDefined()
    const before = premiumParams(s.rack.premium[0]).INPUT as number
    s = ed(s, (d) => { turnRack(d, 'pr0:INPUT', 4) })
    expect(premiumParams(s.rack.premium[0]).INPUT).not.toBe(before)
  })
  it('the rack survives save and load', () => {
    const s = ed(createDm7State(), (d) => { setFxType(d, 1, 'Chorus'); d.rack.fx[1].src = 3; setPremiumType(d, 0, 'EQ-1A'); d.rack.premium[0].ch = 4 })
    const back = parseDm7State(JSON.parse(JSON.stringify(s)))
    expect(back.rack.fx[1]).toMatchObject({ type: 'Chorus', src: 3 })
    expect(back.rack.premium[0]).toMatchObject({ type: 'EQ-1A', ch: 4 })
  })
})

describe('EQ Rack PEQ (RM p.247) and Premium DaNSe (RM p.456)', () => {
  it('an EQ rack switches to an 8-band PEQ; bands turn gain ±0.5 dB, freq and Q', async () => {
    const { setEqKind, PEQ_BANDS } = await import('./rack')
    let s = ed(createDm7State(), (d) => setEqKind(d, 2, 'PEQ'))
    expect(s.rack.geq[2].kind).toBe('PEQ')
    expect(s.rack.geq[2].peq).toHaveLength(PEQ_BANDS)
    const f0 = s.rack.geq[2].peq[3].freq
    s = ed(s, (d) => { turnRack(d, 'peq2b3g', 3); turnRack(d, 'peq2b3f', 24); turnRack(d, 'peq2b3q', -100); turnRack(d, 'peq2att', -4) })
    expect(s.rack.geq[2].peq[3].gain).toBe(1.5)
    expect(s.rack.geq[2].peq[3].freq).toBeCloseTo(f0 * 2, 0)
    expect(s.rack.geq[2].peq[3].q).toBe(0.1)
    expect(s.rack.geq[2].att).toBe(-2)
  })
  it('DaNSe is a Premium rack type with TIGHTNESS, band edges, THRESHOLD, GAIN 1-6, LINK, LEARN', async () => {
    const { premiumKnobs, premiumText, PREMIUM_NAMES } = await import('./rack')
    expect(PREMIUM_NAMES).toContain('DaNSe')
    let s = ed(createDm7State(), (d) => setPremiumType(d, 1, 'DaNSe'))
    expect(premiumKnobs('DaNSe')).toEqual(['TIGHTNESS', 'LOW FREQ', 'HIGH FREQ', 'THRESHOLD', 'GAIN1', 'GAIN2', 'GAIN3', 'GAIN4', 'GAIN5', 'GAIN6', 'LINK', 'LEARN'])
    const th = premiumParams(s.rack.premium[1]).THRESHOLD as number
    s = ed(s, (d) => { turnRack(d, 'pr1:THRESHOLD', 5); turnRack(d, 'pr1:LINK', 1) })
    expect(premiumParams(s.rack.premium[1]).THRESHOLD).toBe(th + 5)
    expect(premiumText(s.rack.premium[1], 'LINK')).toBe('ON')
    expect(premiumText(s.rack.premium[1], 'TIGHTNESS')).toMatch(/ms$/)
  })
})
