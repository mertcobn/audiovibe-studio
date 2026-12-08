import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { autoSetup, createFactoryDante, danteSourceLabel, pressDanteInput, setDeviceOutput } from './dante'

const f = createFactoryDante()

describe('Dante patching', () => {
  it('factory: Rio inputs 1-32 on DANTE 1-32 (RM p28)', () => {
    expect(f.inputPatch).toHaveLength(64)
    expect(danteSourceLabel(f.inputPatch[0])).toBe('Y001-001')
    expect(danteSourceLabel(f.inputPatch[31])).toBe('Y001-032')
    expect(f.inputPatch[32]).toBeNull()
    expect(f.outputPatch[1]).toHaveLength(24)
  })

  it('pressing the patched source clears it', () => {
    let d = produce(f, (x) => pressDanteInput(x, 1, { device: 1, ch: 1 }))
    expect(d.inputPatch[0]).toBeNull()
    d = produce(d, (x) => pressDanteInput(x, 1, { device: 1, ch: 5 }))
    expect(d.inputPatch[0]).toEqual({ device: 1, ch: 5 })
  })

  it('AUTO SETUP restores list order (RM p155)', () => {
    const d = produce(f, (x) => {
      x.inputPatch[0] = null
      autoSetup(x)
    })
    expect(d.inputPatch).toEqual(f.inputPatch)
  })

  it('device output patch', () => {
    const d = produce(f, (x) => setDeviceOutput(x, 1, 3, 33))
    expect(d.outputPatch[1][2]).toBe(33)
  })
})
