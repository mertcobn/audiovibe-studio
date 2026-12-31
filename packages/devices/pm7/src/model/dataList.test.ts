// Ranges of the "Mixer Basic Parameters" of Yamaha's RIVAGE PM series Data List, p.63-66.
import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { trimPorts } from './maint'
import { param, type Param } from './params'
import { createPm7State, parsePm7State, type Pm7State } from './state'

const turned = (s: Pm7State, id: string, name: string, v: number) => produce(s, (d) => { param(d as Pm7State, id, name)!.set(v) })
const ends = (id: string, name: string, s = createPm7State()) => [-1e9, 1e9].map((v) => (param(turned(s, id, name, v), id, name) as Param).value)

describe('Data List ranges', () => {
  it('LPF 20 Hz to 20.0 kHz, HPF 20 Hz to 2.00 kHz, on inputs and outputs', () => {
    for (const id of ['ch 1', 'mix 1', 'mtx 1', 'st 1']) {
      expect(ends(id, 'lpf')).toEqual([20, 20000])
      expect(ends(id, 'hpf')).toEqual([20, 2000])
    }
  })
  it('COMP260 releases in 6.2 to 999 ms; the KEY IN filter Q goes 0.1 to 10', () => {
    const s = produce(createPm7State(), (d) => { d.channels[0].dyn[1].type = 'COMP260' })
    expect(ends('ch 1', 'dyn2-release', s)).toEqual([6.2, 999])
    expect(ends('ch 1', 'dyn1-keyQ')).toEqual([0.1, 10])
  })
  it('the DIMMER of a mute group ends at -3.0 dB', () => expect(ends('', 'dimmer-0')).toEqual([-138, -3]))
  it('S-GAIN goes from MONO over STEREO to EXP.ST', () => {
    const s = createPm7State()
    const at = (v: number) => { const t = turned(s, '', 'io:sgain:OMNI 1', v); return t.io.in['OMNI 1']?.sGain ?? 0 }
    expect([at(-1e9), at(1e9)]).toEqual([-90.1, 10])
  })
  it('PORT TRIM goes from -1.50 to +1.50 dB, saved ones too', () => {
    const s = createPm7State()
    expect(trimPorts(s).length).toBeGreaterThan(0)
    expect(ends('', 'tr-0', produce(s, (d) => { d.ui.popup = 'setup/trim' }))).toEqual([-1.5, 1.5])
    expect(parsePm7State({ ...JSON.parse(JSON.stringify(s)), setup: { ...s.setup, trim: { 'in:OMNI 1': 5 } } }).setup.trim).toEqual({ 'in:OMNI 1': 1.5 })
  })
})
