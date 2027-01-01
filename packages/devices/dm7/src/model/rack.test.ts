import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { createDm7State, parseDm7State, type Dm7State } from './state'
import { FX_TYPES, GEQ_BANDS, premiumParams, PREMIUM_SLOTS, setFxType, setPremiumType, setTempo, stepFx, tapTempo, turnRack } from './rack'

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
  it('an FX rack of an older save keeps its values and gets the new ones; what is out of range comes back in', () => {
    const raw = JSON.parse(JSON.stringify(ed(createDm7State(), (d) => setFxType(d, 1, 'Mono Delay'))))
    raw.rack.fx[1].params = [700, 20, 100, 0.5, 40, 16000]
    delete raw.rack.fx[1].tempo
    delete raw.tempos
    raw.rack.premium[0].keySrc = 999
    const s = parseDm7State(raw)
    expect(s.rack.fx[1].params).toEqual([700, 20, 100, 0.5, 40, 16000, ...FX_TYPES['Mono Delay'].params.slice(6).map((p) => p.def)])
    expect(s.rack.fx[1].tempo).toBe(0)
    expect(s.tempos).toEqual([120, 120, 120, 120])
    expect(s.rack.premium[0].keySrc).toBeLessThanOrEqual(167)
  })
  it('every parameter turns from one end to the other and back, HPF and LPF to Thru', () => {
    for (const [type, t] of Object.entries(FX_TYPES)) for (const p of t.params) {
      let v = p.def
      for (let k = 0; k < 4000; k++) v = stepFx(p, v, 1)
      expect(v, `${type} ${p.name}`).toBe(p.thru === 'high' ? 0 : p.max)
      for (let k = 0; k < 4000; k++) v = stepFx(p, v, -1)
      expect(v, `${type} ${p.name}`).toBe(p.thru === 'low' ? 0 : p.min)
    }
  })
  it('the tempo sets a synced delay, a speed and a Premium Analog Delay; taps over 3 s start over', () => {
    const at = (type: string, name: string) => FX_TYPES[type].params.findIndex((p) => p.name === name)
    let s = ed(createDm7State(), (d) => { setFxType(d, 0, 'Tempo Cross Delay'); setFxType(d, 1, 'Symphonic'); setPremiumType(d, 0, 'Analog Delay') })
    expect(s.rack.fx[0].params[0]).toBe(500)
    s = ed(s, (d) => { turnRack(d, `fx1p${at('Symphonic', 'Sync')}`, 1); turnRack(d, 'pr0:SYNC', 1); setTempo(d, 0, 60) })
    expect(s.rack.fx[0].params[0]).toBe(1000)
    expect(s.rack.fx[1].params[0]).toBeCloseTo(0.25)
    expect(premiumParams(s.rack.premium[0])).toMatchObject({ DELAY: 1000, RANGE: '601-1000' })
    s = ed(s, (d) => { tapTempo(d, 0, 0); tapTempo(d, 0, 500) })
    expect(s.tempos[0]).toBe(120)
    s = ed(s, (d) => { tapTempo(d, 0, 9000); tapTempo(d, 1, 9200); tapTempo(d, 0, 9400) })
    expect(s.tempos).toEqual([120, 120, 120, 120])
  })
})
