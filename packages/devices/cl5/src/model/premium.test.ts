import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { mountPremium, PREMIUM_TYPES } from './rack'
import {
  dynEqCurve,
  canRecallPremium,
  createPremiumUnit,
  defaultPremium,
  formatPremium,
  knobOf,
  paramDefs,
  premiumName,
  premiumUnitList,
  pressPremium,
  recallPremium,
  snapshotPremium,
  turnPremium,
  PREMIUM_KNOBS,
  PREMIUM_PARAMS,
} from './premium'
import { createLibraries } from './library'

const base = createInitialConsole()

describe('premium rack parameters (RM p273-274)', () => {
  it('every processor has its Data List parameters; knob groups name real parameters', () => {
    expect(PREMIUM_PARAMS.Portico5033).toHaveLength(19)
    expect(PREMIUM_PARAMS.Portico5043.map((p) => p.name)).toEqual(['IN', 'FB', 'THRESHOLD', 'RATIO', 'ATTACK', 'RELEASE', 'GAIN'])
    expect(PREMIUM_PARAMS['Dynamic EQ']).toHaveLength(20)
    for (const t of PREMIUM_TYPES) {
      for (const g of PREMIUM_KNOBS[t]) {
        expect(g).toHaveLength(8)
        for (const n of g) if (n) expect(PREMIUM_PARAMS[t].some((p) => p.name === n)).toBe(true)
      }
    }
  })

  it('knob numbers of the ASSIST screenshots (RM p146-152)', () => {
    expect(knobOf('Portico5043', 'THRESHOLD')).toEqual({ group: 0, knob: 1 })
    expect(knobOf('U76', 'OUTPUT')).toEqual({ group: 0, knob: 7 })
    expect(knobOf('Opt-2A', 'METER SELECT')).toEqual({ group: 0, knob: 7 })
    expect(knobOf('EQ-1A', 'LOW FREQUENCY')).toEqual({ group: 0, knob: 1 })
    expect(knobOf('Dynamic EQ', '2 THRESHOLD')).toEqual({ group: 0, knob: 7 })
    expect(knobOf('Buss Comp 369', 'LIMIT RECOVERY')).toEqual({ group: 0, knob: 7 })
    expect(knobOf('Portico5033', 'TRIM')).toEqual({ group: 0, knob: 0 })
    expect(knobOf('Portico5033', 'HF GAIN')).toEqual({ group: 1, knob: 7 })
    expect(knobOf('Portico5043', 'IN')).toBeNull()
  })

  it('Dynamic EQ initial values of the RM p150 screenshot', () => {
    const u = createPremiumUnit('Dynamic EQ')
    expect(formatPremium('Dynamic EQ', u, '1 Q')).toBe('5.0')
    expect(formatPremium('Dynamic EQ', u, '1 FREQUENCY')).toBe('100 Hz')
    expect(formatPremium('Dynamic EQ', u, '2 FREQUENCY')).toBe('5.00kHz')
    expect(formatPremium('Dynamic EQ', u, '1 RATIO')).toBe('1.00:1')
    expect(formatPremium('Dynamic EQ', u, '1 THRESHOLD')).toBe('-30.0dB')
    expect(u['1 TYPE']).toBe('Bell')
    expect(u['1 MODE']).toBe('ABOVE')
  })

  it('knobs stay in their ranges; reversed ranges turn the right way', () => {
    const u = createPremiumUnit('Portico5043')
    turnPremium('Portico5043', u, 'THRESHOLD', 500, false)
    expect(u.THRESHOLD).toBe(0)
    // the RATIO ends in LIMIT (RM p273)
    turnPremium('Portico5043', u, 'RATIO', 500, false)
    expect(u.RATIO).toBe('LIMIT')
    turnPremium('Portico5043', u, 'RATIO', -1, false)
    expect(u.RATIO).toBe(28.9)
    const v = createPremiumUnit('U76')
    // U76 ATTACK runs 5.50 to 0.10 ms: clockwise is faster (RM p148 2)
    turnPremium('U76', v, 'ATTACK', 500, false)
    expect(v.ATTACK).toBe(0.1)
    turnPremium('U76', v, 'RATIO', 10, false)
    expect(v.RATIO).toBe('ALL')
    const d = createPremiumUnit('Dynamic EQ')
    turnPremium('Dynamic EQ', d, '1 RATIO', -100, false)
    expect(d['1 RATIO']).toBe('∞:1')
    turnPremium('Dynamic EQ', d, '1 RATIO', 100, false)
    expect(d['1 RATIO']).toBe('1:1.50')
    turnPremium('Dynamic EQ', d, '1 Q', 100, false)
    expect(d['1 Q']).toBe(0.5)
  })

  it('times and ratios show as on the panel', () => {
    const u = createPremiumUnit('Portico5043')
    u.RELEASE = 2500
    expect(formatPremium('Portico5043', u, 'RELEASE')).toBe('2.50s')
    expect(formatPremium('Portico5043', u, 'RATIO')).toBe('2.50:1')
    expect(formatPremium('Portico5043', u, 'ATTACK')).toBe('40ms')
  })

  it('Buss Comp 369: thresholds show linked to INPUT ADJUST, the internal value stays (RM p151 1)', () => {
    const u = createPremiumUnit('Buss Comp 369')
    expect(formatPremium('Buss Comp 369', u, 'COMP THRESHOLD')).toBe('-20dBFS')
    turnPremium('Buss Comp 369', u, 'INPUT ADJUST', 50, true)
    expect(u['INPUT ADJUST']).toBe(5)
    expect(u['COMP THRESHOLD']).toBe(-20)
    expect(formatPremium('Buss Comp 369', u, 'COMP THRESHOLD')).toBe('-25dBFS')
    expect(formatPremium('Buss Comp 369', u, 'LIMIT THRESHOLD')).toBe('-15dBFS')
  })

  it('Buss Comp 369: LINK and METER only in STEREO, VU only in DUAL (RM p274)', () => {
    const st = paramDefs('Buss Comp 369', 'STEREO').map((p) => p.name)
    const du = paramDefs('Buss Comp 369', 'DUAL').map((p) => p.name)
    expect(st).toContain('LINK')
    expect(st).not.toContain('VU')
    expect(du).toContain('VU')
    expect(du).not.toContain('METER')
  })

  it('buttons: ON/OFF toggles, a list button sets its value', () => {
    const u = createPremiumUnit('Portico5033')
    pressPremium('Portico5033', u, 'ALL BYPASS')
    expect(u['ALL BYPASS']).toBe('ON')
    const d = createPremiumUnit('Dynamic EQ')
    pressPremium('Dynamic EQ', d, '1 TYPE', 'Hi Shelf')
    expect(d['1 TYPE']).toBe('Hi Shelf')
    pressPremium('Dynamic EQ', d, '1 TYPE', 'nonsense')
    expect(d['1 TYPE']).toBe('Hi Shelf')
  })
})

describe('premium rack units, library and tool buttons', () => {
  const c = produce(base, (x) => {
    mountPremium(x, 1, 'Portico5043', 'DUAL')
    mountPremium(x, 3, 'U76', 'STEREO')
    mountPremium(x, 5, 'Portico5043', 'STEREO')
  })

  it('a mounted processor starts at its initial values (RM p145)', () => {
    expect(c.racks.premium[0].units[0]).toEqual(createPremiumUnit('Portico5043'))
    expect(c.racks.premium[0].title).toEqual(['Portico5043', 'Portico5043'])
    expect(c.racks.premium[2].bypass).toEqual([false, false])
  })

  it('window names and − / + order: DUAL units A and B, a STEREO rack once (RM p146-147)', () => {
    expect(premiumName(c, { n: 1, u: 1 })).toBe('PREMIUM 1B')
    expect(premiumName(c, { n: 3, u: 0 })).toBe('PREMIUM 3')
    expect(premiumUnitList(c)).toEqual([
      { n: 1, u: 0 },
      { n: 1, u: 1 },
      { n: 3, u: 0 },
      { n: 5, u: 0 },
    ])
  })

  it('DUAL units are independent', () => {
    const d = produce(c, (x) => turnPremium('Portico5043', x.racks.premium[0].units[1], 'GAIN', 10, true))
    expect(d.racks.premium[0].units[1].GAIN).toBe(5)
    expect(d.racks.premium[0].units[0].GAIN).toBe(4)
  })

  it('COPY/PASTE and library recall only into the same processor type; item 000 into any (RM p153)', () => {
    const snap = snapshotPremium(c, { n: 1, u: 0 })
    expect(canRecallPremium(c, { n: 5, u: 0 }, snap)).toBe(true)
    expect(canRecallPremium(c, { n: 3, u: 0 }, snap)).toBe(false)
    const lib = createLibraries().premium
    expect(lib[0].readOnly).toBe(true)
    expect(canRecallPremium(c, { n: 3, u: 0 }, lib[0].data)).toBe(true)
    const d = produce(c, (x) => {
      x.racks.premium[0].units[0].GAIN = 12
      recallPremium(x, { n: 5, u: 0 }, snapshotPremium(x, { n: 1, u: 0 }), 'Vocal Comp')
    })
    expect(d.racks.premium[4].units[0].GAIN).toBe(12)
    expect(d.racks.premium[4].title[0]).toBe('Vocal Comp')
    const e = produce(d, (x) => void recallPremium(x, { n: 5, u: 0 }, lib[0].data))
    expect(e.racks.premium[4].units[0]).toEqual(createPremiumUnit('Portico5043'))
    expect(e.racks.premium[4].title[0]).toBe('Portico5043')
  })

  it('DEFAULT restores the initial values (RM p146 3)', () => {
    const d = produce(c, (x) => {
      x.racks.premium[0].units[1].THRESHOLD = -3
      defaultPremium(x, { n: 1, u: 1 })
    })
    expect(d.racks.premium[0].units[1]).toEqual(createPremiumUnit('Portico5043'))
  })

  it('mounting another processor resets the parameters', () => {
    const d = produce(c, (x) => {
      x.racks.premium[4].units[0].GAIN = 12
      mountPremium(x, 5, 'EQ-1A', 'STEREO')
    })
    expect(d.racks.premium[4].units[0]).toEqual(createPremiumUnit('EQ-1A'))
  })
})

describe('Dynamic EQ live curve (RM p150 C)', () => {
  it('draws the band at its gain now: full at FREQUENCY, less away from it; 0 dB with no gain', () => {
    const u = createPremiumUnit('Dynamic EQ')
    expect(dynEqCurve(u, 2, 5000, false, -6)).toBeCloseTo(-6)
    expect(Math.abs(dynEqCurve(u, 2, 1000, false, -6))).toBeLessThan(1)
    expect(dynEqCurve(u, 2, 5000, false, 0)).toBe(0)
    const shelf = { ...u, '1 TYPE': 'Low Shelf' }
    expect(dynEqCurve(shelf, 1, 20, false, 6)).toBeGreaterThan(5)
    expect(dynEqCurve(shelf, 1, 2000, false, 6)).toBeLessThan(0.5)
  })
})
