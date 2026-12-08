import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import {
  patchChange,
  patchEditPlan,
  ALL_OUTPUT_PORTS,
  channelsOnPort,
  createFactoryPatch,
  INPUT_PORT_CATEGORIES,
  OUTPUT_PORT_CATEGORIES,
  portName,
  portsOfSource,
  pressInputPort,
  pressOutputPort,
  pressPortSource,
} from './patch'

const factory = createFactoryPatch()

describe('factory patch (RM p16, CL5)', () => {
  it('inputs', () => {
    expect(factory.input.CH1).toBe('DANTE1')
    expect(factory.input.CH64).toBe('DANTE64')
    expect(factory.input.CH65).toBe('OMNI1')
    expect(factory.input.CH72).toBe('OMNI8')
    expect(factory.input.STIN1L).toBe('FX1L')
    expect(factory.input.STIN8R).toBe('FX8R')
  })

  it('outputs', () => {
    expect(factory.output.DANTE1).toBe('MIX1')
    expect(factory.output.DANTE24).toBe('MIX24')
    expect(factory.output.DANTE25).toBe('MTRX1')
    expect(factory.output.DANTE33).toBe('STL')
    expect(factory.output.DANTE34).toBe('STR')
    expect(factory.output.DANTE35).toBe('MONO')
    expect(factory.output.DANTE38).toBe('MONIC')
    expect(factory.output.DANTE40).toBe('CUER')
    expect(factory.output.DANTE41).toBeNull()
    expect(factory.output['SLOT2-9']).toBe('MTRX1')
    expect(factory.output['SLOT3-9']).toBeNull()
    expect(factory.output.OMNIOUT6).toBe('MIX6')
    expect(factory.output.OMNIOUT7).toBe('STL')
    expect(factory.output.FXIN1L).toBe('MIX17')
    expect(factory.output.FXIN1R).toBeNull()
    expect(factory.output.DIGOUTR).toBe('STR')
    expect(factory.output.RECINL).toBe('STL')
  })

  it('MIX1 feeds DANTE1, SLOT1(1) and OMNI OUT 1 (RM p18 screenshot)', () => {
    expect(portsOfSource(factory, 'MIX1')).toEqual(['DANTE1', 'OMNIOUT1', 'SLOT1-1'])
  })

  it('every port appears once', () => {
    expect(new Set(ALL_OUTPUT_PORTS).size).toBe(ALL_OUTPUT_PORTS.length)
    const inputs = INPUT_PORT_CATEGORIES.flatMap((c) => c.ports)
    expect(new Set(inputs).size).toBe(inputs.length)
    expect(OUTPUT_PORT_CATEGORIES[0].ports).toHaveLength(32)
  })
})

describe('patching', () => {
  it('pressing a port patches it; pressing it again unpatches (RM p19)', () => {
    let p = produce(factory, (d) => pressInputPort(d, 'CH1', 'DANTE3'))
    expect(p.input.CH1).toBe('DANTE3')
    expect(channelsOnPort(p, 'DANTE3')).toEqual(['CH1', 'CH3'])
    p = produce(p, (d) => pressInputPort(d, 'CH1', 'DANTE3'))
    expect(p.input.CH1).toBeNull()
  })

  it('an output port has one source; a source can feed many ports', () => {
    let p = produce(factory, (d) => pressOutputPort(d, 'MIX2', 'DANTE1'))
    expect(p.output.DANTE1).toBe('MIX2')
    expect(portsOfSource(p, 'MIX1')).not.toContain('DANTE1')
    p = produce(p, (d) => pressOutputPort(d, 'MIX2', 'DANTE1'))
    expect(p.output.DANTE1).toBeNull()
    p = produce(p, (d) => pressPortSource(d, 'DANTE50', 'DO:CH5'))
    expect(p.output.DANTE50).toBe('DO:CH5')
  })

  it('names ports', () => {
    expect(portName('DANTE5')).toBe('DANTE5')
    expect(portName('SLOT2-3')).toBe('SLOT2(3)')
    expect(portName('FX1L')).toBe('FX1L(A)')
    expect(portName(null)).toBe('----')
  })
})


describe('patch confirmation (RM p196)', () => {
  const p0 = createFactoryPatch()
  it('a new patch is a change, not a steal', () => {
    const p1 = produce(p0, (p) => void (p.input.CH40 = 'OMNI1'))
    expect(patchChange(p0, p1)).toEqual({ changed: true, steal: p0.input.CH40 ? 'CH40' : null })
  })
  it('repatching a patched channel or port is a steal', () => {
    expect(patchChange(p0, produce(p0, (p) => void (p.input.CH1 = 'OMNI1'))).steal).toBe('CH1')
    const port = Object.keys(p0.output).find((k) => p0.output[k])!
    expect(patchChange(p0, produce(p0, (p) => void (p.output[port] = 'MIX5'))).steal).toBe(p0.output[port] === 'MIX5' ? null : port)
  })
  it('unpatching is not a steal', () => {
    expect(patchChange(p0, produce(p0, (p) => void (p.input.CH1 = null)))).toEqual({ changed: true, steal: null })
  })
})

describe('patch edit plan (RM p196): only input/output patches ask', () => {
  const p0 = createFactoryPatch()
  const confirmAll = { patchConfirm: true, stealPatchConfirm: true }
  it('OUTPUT PORT delay, Ø and gain apply directly, even with PATCH CONFIRMATION on', () => {
    // 8th-session bug: these edits were dropped because they are not patch changes
    expect(patchEditPlan(p0, produce(p0, (p) => void (p.outPort.DANTE1.delayOn = true)), confirmAll)).toEqual({ kind: 'apply' })
    expect(patchEditPlan(p0, produce(p0, (p) => void (p.outPort.DANTE1.phase = true)), confirmAll)).toEqual({ kind: 'apply' })
    expect(patchEditPlan(p0, produce(p0, (p) => void (p.outPort.OMNIOUT1.gain = -3)), confirmAll)).toEqual({ kind: 'apply' })
  })
  it('HA INFO applies directly', () => {
    expect(patchEditPlan(p0, produce(p0, (p) => void (p.haInfo = p.haInfo === 'port' ? 'channel' : 'port')), confirmAll)).toEqual({ kind: 'apply' })
  })
  it('no change does nothing', () => {
    expect(patchEditPlan(p0, produce(p0, () => {}), confirmAll)).toEqual({ kind: 'none' })
  })
  it('a steal asks with STEAL PATCH CONFIRMATION, a new patch only with PATCH CONFIRMATION', () => {
    const steal = produce(p0, (p) => void (p.input.CH1 = 'OMNI1'))
    expect(patchEditPlan(p0, steal, { patchConfirm: false, stealPatchConfirm: true })).toEqual({ kind: 'confirm', steal: 'CH1' })
    const unpatch = produce(p0, (p) => void (p.input.CH1 = null))
    expect(patchEditPlan(p0, unpatch, { patchConfirm: false, stealPatchConfirm: true })).toEqual({ kind: 'apply' })
    expect(patchEditPlan(p0, unpatch, confirmAll)).toEqual({ kind: 'confirm', steal: null })
  })
})
