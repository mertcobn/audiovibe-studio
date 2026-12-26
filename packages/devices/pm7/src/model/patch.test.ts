import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { activeInputs, channelPorts, outputSources, portSources, rackOutJacks, rioOutJacks, usesSilk } from './patch'
import { gridCols, pressCell } from './patchGrid'
import { outText, portText } from './ports'
import { createPm7State, parsePm7State } from './state'

describe('PM7 patch', () => {
  const at = (src: string, units: number[] = [1, 2]) => channelPorts('pm7-1', units, [src])[0]
  it('a port name leads to the rear jack or the Rio input behind it', () => {
    expect(at('OMNI 3')).toBe('pm7-1:IN3')
    expect(at('AES 1')).toBe('pm7-1:AESIN12')
    expect(at('AES 8')).toBe('pm7-1:AESIN78')
    // the Rio with UNIT ID u fills DANTE (u-1)*32+1 …
    expect(at('DANTE 1')).toBe('Y1.1')
    expect(at('DANTE 34')).toBe('Y2.2')
  })
  it('nothing patched, a Rio that is not there, or a broken name: no port', () => {
    for (const src of ['', 'DANTE 97', 'DANTE 145', 'OMNI 9', 'AES 9', 'XYZ 1', 'OMNI 0']) expect(at(src)).toBeNull()
    expect(at('DANTE 34', [1])).toBeNull()
  })
  it('INPUT A or B is what the channel plays', () => {
    const s = produce(createPm7State(), (d) => {
      d.patch.inputs[0] = 'DANTE 1'
      d.patch.inputsB[0] = 'OMNI 1'
    })
    expect(activeInputs(s.patch)[0]).toBe('DANTE 1')
    expect(activeInputs(produce(s, (d) => { d.patch.useB[0] = true }).patch)[0]).toBe('OMNI 1')
  })
  it('SILK is in the OMNI IN head amps, not in a Rio (OM p.25)', () => {
    expect(usesSilk('OMNI 1')).toBe(true)
    expect(usesSilk('DANTE 1')).toBe(false)
  })
  it('every output jack and the Rio outputs have a source; Rio OUTPUTs follow the Dante ports', () => {
    const s = produce(createPm7State(), (d) => { d.patch.dante[17] = 'mix 3' })
    expect(outputSources(s)).toHaveLength(12 + 144 + 192)
    expect(outputSources(s)[12 + 17]).toBe('mix 3')
    expect(rioOutJacks([2, 9])).toContainEqual({ jack: 'Y2.OUT2', port: 12 + 17 })
    expect(rioOutJacks([2, 9])).toHaveLength(16)
  })
})

describe('RPio622 on TWINLANe', () => {
  const rack = (unit: number) => ({ unit, psuA: true, psuB: true, v48: true })
  it('inputs 1-64 and the AES pairs of rack M2 are RPIO 81-160', () => {
    expect(channelPorts('pm7-1', [], ['RPIO 1', 'RPIO 81', 'RPIO 144', 'RPIO 145', 'RPIO 146', 'RPIO 641'], [2]).slice(0, 6)).toEqual([null, 'M2.1', 'M2.64', 'M2.65', 'M2.65', null])
    expect(channelPorts('pm7-1', [2], ['RPIO 81'])[0]).toBeNull()
  })
  it('SILK is in its mic cards, not in its AES card', () => {
    expect(['RPIO 1', 'RPIO 64', 'RPIO 65', 'RPIO 81', 'DANTE 1'].map(usesSilk)).toEqual([true, true, false, true, false])
  })
  it('its outputs follow the Dante ports', () => {
    const jacks = rackOutJacks([1, 9])
    expect(jacks).toHaveLength(24)
    expect(jacks[0]).toEqual({ jack: 'M1.OUT1', port: 156 })
    expect(jacks[16]).toEqual({ jack: 'M1.AESOUT12', port: 172 })
    const s = produce(createPm7State(), (d) => { d.patch.twin[0] = 'mix 3' })
    expect(outputSources(s)[156]).toBe('mix 3')
  })
  it('the grid shows only racks on the network and patches both ways, PORT-PORT in HY1 too', () => {
    const bare = createPm7State()
    const s = { ...bare, racks: [rack(2)] }
    expect(gridCols(s, 'in').length - gridCols(bare, 'in').length).toBe(80)
    expect(gridCols(s, 'out').length - gridCols(bare, 'out').length).toBe(24)
    const at = gridCols(s, 'in').findIndex((c) => c.comp === 'M2')
    expect(gridCols(s, 'in')[at]).toMatchObject({ id: 'RPIO 81', slot: 'RY1', no: 1 })
    const out = gridCols(s, 'out').findIndex((c) => c.comp === 'M2')
    const next = produce(s, (d) => { d.prefs.patchChange = false; pressCell(d, 'in', 0, at); pressCell(d, 'out', 0, out); d.ui.patch.mode = 'HY1'; pressCell(d, 'port', 0, 1) })
    expect(next.patch.inputs[0]).toBe('RPIO 81')
    expect(next.patch.twin[24]).toBe('mix 1')
    expect(portSources(next)).toEqual({ 181: 'RPIO 81' })
  })
  it('the port windows name them; a saved console from before has none patched', () => {
    expect([portText('RPIO 17'), portText('RPIO 145'), outText(156 + 24), outText(156 + 16)]).toEqual(['M1:RY2-1', 'M2:RY6-1', 'M2:RY5-1', 'M1:RY6-1/2'])
    const old = JSON.parse(JSON.stringify(createPm7State())); delete old.patch.twin; delete old.racks
    expect(parsePm7State(old)).toEqual(createPm7State())
  })
})
