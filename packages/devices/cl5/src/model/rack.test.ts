import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import {
  canMountPremium,
  coveredBy,
  effectAllowed,
  effectType,
  EFFECT_TYPES,
  mountableModules,
  mountPremium,
  mountRack,
  pressInsertRackPort,
  pressRackInput,
  pressRackOutput,
  rackInputCategories,
  rackOutputCategories,
  rackOutputDests,
  rackSides,
  sideLabel,
} from './rack'

const c = createInitialConsole()

describe('virtual rack factory state (RM p125, p145)', () => {
  it('GEQ racks hold 31BandGEQ, EFFECT racks the screenshot types, PREMIUM racks are blank', () => {
    expect(c.racks.geq.every((r) => r.module === '31BandGEQ')).toBe(true)
    expect(c.racks.fx.map((r) => effectType(r.effect).title)).toEqual(['REV-X Hall', 'REV-X Room', 'REV-X Plate', 'Reverb Hall', 'Reverb Room', 'Reverb Plate', 'Echo', 'Mono Delay'])
    expect(c.racks.premium.every((r) => r.module === 'BLANK')).toBe(true)
  })

  it('54 effect types; HQ.PITCH and FREEZE only in odd racks (RM p140)', () => {
    expect(EFFECT_TYPES).toHaveLength(54)
    expect(effectAllowed('FREEZE', 3)).toBe(true)
    expect(effectAllowed('FREEZE', 4)).toBe(false)
    expect(effectAllowed('ECHO', 4)).toBe(true)
  })

  it('MIX17-24 feed FX 1-8 L, FX 1-8 return to ST IN 1-8 (RM p137)', () => {
    expect(c.patch.output.FXIN1L).toBe('MIX17')
    expect(rackOutputDests(c, 'FX1L')).toEqual(['STIN1L'])
    expect(rackOutputDests(c, 'FX8R')).toEqual(['STIN8R'])
  })
})

describe('RACK MOUNTER (RM p128)', () => {
  it('patch buttons: one for 31BandGEQ, A/B for Flex15GEQ, L/R for an effect', () => {
    expect(rackSides(c, 'geq', 1)).toEqual(['L'])
    const d = produce(c, (x) => mountRack(x, 'geq', 2, 'Flex15GEQ'))
    expect(rackSides(d, 'geq', 2)).toEqual(['L', 'R'])
    expect(sideLabel(d, 'geq', 2, 'R')).toBe('B')
    expect(sideLabel(c, 'fx', 1, 'R')).toBe('R')
  })

  it('EFFECT only in effect racks, automixers only in GEQ rack 1', () => {
    expect(mountableModules('geq', 1)).toContain('16chAutomixer')
    expect(mountableModules('geq', 2)).not.toContain('8chAutomixer')
    expect(mountableModules('geq', 1)).not.toContain('EFFECT')
    expect(mountableModules('fx', 1)).toContain('EFFECT')
    expect(mountableModules('fx', 1)).not.toContain('16chAutomixer')
  })

  it('changing the module defeats the rack patching (RM p128 NOTE)', () => {
    const d = produce(c, (x) => mountRack(x, 'fx', 1, '8BandPEQ'))
    expect(d.patch.output.FXIN1L).toBeNull()
    expect(d.patch.input.STIN1L).toBeNull()
    expect(d.patch.input.STIN2L).toBe('FX2L')
  })

  it('an automixer covers GEQ racks 1-8 (16ch) or 1-4 (8ch)', () => {
    const d = produce(c, (x) => mountRack(x, 'geq', 1, '8chAutomixer'))
    expect(coveredBy(d, 'geq', 4)).toBe(1)
    expect(coveredBy(d, 'geq', 5)).toBeNull()
    expect(d.racks.geq[3].module).toBe('BLANK')
    expect(d.racks.geq[4].module).toBe('31BandGEQ')
  })

  it('a two-space U76 needs an odd rack with a free rack below (RM p145)', () => {
    expect(canMountPremium(c, 2, 'U76')).toBe(false)
    expect(canMountPremium(c, 1, 'U76')).toBe(true)
    expect(canMountPremium(c, 2, 'Opt-2A')).toBe(true)
    const d = produce(c, (x) => mountPremium(x, 1, 'U76', 'STEREO'))
    expect(coveredBy(d, 'premium', 2)).toBe(1)
    expect(rackSides(d, 'premium', 2)).toEqual([])
    const e = produce(c, (x) => mountPremium(x, 2, 'Opt-2A', 'DUAL'))
    expect(canMountPremium(e, 1, 'U76')).toBe(false)
  })
})

describe('rack patching (RM p126)', () => {
  it('GEQ racks 9-16 only offer output-channel inserts', () => {
    const labels = rackInputCategories('geq', 9).map((x) => x.label)
    expect(labels).not.toContain('OUT CH')
    expect(labels).toContain('INSERT1 OUT MIX/MATRIX')
    expect(rackInputCategories('geq', 8).map((x) => x.label)).toContain('INSERT1 OUT CH1-32')
    expect(rackOutputCategories('geq', 9).map((x) => x.label)).not.toContain('CH1-32')
  })

  it('an effect input takes one source; a send source can be replaced', () => {
    const d = produce(c, (x) => pressRackInput(x, 'FXIN1L', 'MIX3'))
    expect(d.patch.output.FXIN1L).toBe('MIX3')
    const e = produce(d, (x) => pressRackInput(x, 'FXIN1L', 'MIX3'))
    expect(e.patch.output.FXIN1L).toBeNull()
  })

  it('an effect output feeds several channels', () => {
    const d = produce(c, (x) => {
      pressRackOutput(x, 'FX1L', 'CH40')
    })
    expect(rackOutputDests(d, 'FX1L')).toEqual(['CH40', 'STIN1L'])
  })

  it('effect insert: no automatic pairing', () => {
    const d = produce(c, (x) => pressRackInput(x, 'FXIN2R', 'INS1:CH5'))
    expect(d.patch.output.FXIN2R).toBe('INS1:CH5')
    expect(d.channels.CH5.insertIn[0]).toBeNull()
    expect(d.channels.CH5.insertOn).toBe(false)
  })

  it('GEQ insert out pairs the insert in and switches insert on; defeating undoes both (RM p126 NOTE)', () => {
    const d = produce(c, (x) => pressRackInput(x, 'GEQIN1L', 'INS1:CH5'))
    expect(d.patch.output.GEQIN1L).toBe('INS1:CH5')
    expect(d.channels.CH5.insertIn[0]).toBe('GEQ1L')
    expect(d.channels.CH5.insertOn).toBe(true)
    const e = produce(d, (x) => pressRackInput(x, 'GEQIN1L', 'INS1:CH5'))
    expect(e.patch.output.GEQIN1L).toBeNull()
    expect(e.channels.CH5.insertIn[0]).toBeNull()
    expect(e.channels.CH5.insertOn).toBe(false)
  })

  it('GEQ insert in from the output side pairs the insert out', () => {
    const d = produce(c, (x) => pressRackOutput(x, 'GEQ3L', 'INS2:MIX1'))
    expect(d.patch.output.GEQIN3L).toBe('INS2:MIX1')
    expect(d.channels.MIX1.insertIn[1]).toBe('GEQ3L')
    expect(d.channels.MIX1.insertOn).toBe(true)
  })

  it('choosing another channel on a GEQ moves the pair', () => {
    const d = produce(c, (x) => {
      pressRackInput(x, 'GEQIN1L', 'INS1:CH5')
      pressRackInput(x, 'GEQIN1L', 'INS1:CH6')
    })
    expect(d.channels.CH5.insertIn[0]).toBeNull()
    expect(d.channels.CH5.insertOn).toBe(false)
    expect(d.channels.CH6.insertIn[0]).toBe('GEQ1L')
  })

  it('INSERT window: a GEQ port pairs the other point (RM p23 NOTE)', () => {
    const d = produce(c, (x) => void pressInsertRackPort(x, 'MIX2', 1, 'GEQIN4L', 'out'))
    expect(d.channels.MIX2.insertIn[0]).toBe('GEQ4L')
    expect(d.channels.MIX2.insertOn).toBe(true)
    const e = produce(d, (x) => void pressInsertRackPort(x, 'MIX2', 1, 'GEQ4L', 'in'))
    expect(e.patch.output.GEQIN4L).toBeNull()
    expect(e.channels.MIX2.insertOn).toBe(false)
    // moving the insert out to an OMNI port defeats the GEQ pair
    const f = produce(d, (x) => void pressInsertRackPort(x, 'MIX2', 1, 'OMNIOUT1', 'out'))
    expect(f.channels.MIX2.insertIn[0]).toBeNull()
    expect(f.channels.MIX2.insertOn).toBe(false)
    let handled = true
    produce(c, (x) => void (handled = pressInsertRackPort(x, 'MIX2', 1, 'FXIN1L', 'out')))
    expect(handled).toBe(false)
  })
})

describe('EFFECT TYPE and effect library (RM p140, p153)', () => {
  it('a new type loads its parameters; HQ.PITCH and FREEZE stay out of even racks', async () => {
    const { setEffectType } = await import('./rack')
    const d = produce(c, (x) => void setEffectType(x, 2, 'CHORUS'))
    expect(d.racks.fx[1].effect).toBe('CHORUS')
    expect(d.racks.fx[1].fx.params['AM DEPTH']).toBeDefined()
    expect(d.patch.input.STIN2L).toBe('FX2L') // patching stays
    let ok = true
    produce(c, (x) => void (ok = setEffectType(x, 2, 'FREEZE')))
    expect(ok).toBe(false)
  })

  it('27 read-only presets; recall sets type, values and title', async () => {
    const { recallEffect } = await import('./library')
    expect(Object.keys(c.libraries.effect)).toHaveLength(27)
    expect(c.libraries.effect[23].data.type).toBe('HQ.PITCH')
    const d = produce(c, (x) => void recallEffect(x, 1, x.libraries.effect[17]))
    expect(d.racks.fx[0].effect).toBe('CHORUS')
    expect(d.racks.fx[0].fx.title).toBe('Chorus')
    let ok = true
    produce(c, (x) => void (ok = recallEffect(x, 2, x.libraries.effect[23])))
    expect(ok).toBe(false)
  })
})
