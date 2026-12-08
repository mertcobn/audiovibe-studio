// The console as the site opens it (Scene 000 + line check) against the RM p16 tables, port by
// port: every input channel, every output port, the Dante network and the inserts/direct outs.
import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { recallScene } from './scene'
import { ALL_OUTPUT_PORTS } from './patch'
import { MONO_INPUT_IDS, ST_IN_IDS } from './ids'

const opened = produce(createInitialConsole(), (c) => void applyLineCheck(c))
const range = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i + 1))

/** RM p16, CL5: input channel → input port. */
const INPUTS: Record<string, string> = {
  ...Object.fromEntries(range(48, (n) => `CH${n}`).map((id, i) => [id, `DANTE${i + 1}`])), // CH1-48 ← DANTE1-48
  ...Object.fromEntries(range(16, (n) => `CH${48 + n}`).map((id, i) => [id, `DANTE${49 + i}`])), // CH49-64 ← DANTE49-64
  ...Object.fromEntries(range(8, (n) => `CH${64 + n}`).map((id, i) => [id, `OMNI${i + 1}`])), // CH65-72 ← OMNI1-8
  ...Object.fromEntries(range(8, (n) => String(n)).flatMap((n) => [[`STIN${n}L`, `FX${n}L`], [`STIN${n}R`, `FX${n}R`]])), // ST IN 1L-8R ← FX 1L(A)-8R(B)
}

/** RM p16, CL5: output port → output channel; every other port NO ASSIGN. */
const MIX = (n: number) => `MIX${n}`
const each = (count: number, f: (n: number) => void) => Array.from({ length: count }, (_, i) => f(i + 1))
const OUTPUTS: Record<string, string> = {}
each(24, (n) => (OUTPUTS[`DANTE${n}`] = MIX(n))) // DANTE1-24 ← MIX1-24
each(8, (n) => (OUTPUTS[`DANTE${24 + n}`] = `MTRX${n}`)) // DANTE25-32 ← MATRIX1-8
Object.assign(OUTPUTS, { DANTE33: 'STL', DANTE34: 'STR', DANTE35: 'MONO', DANTE36: 'MONIL', DANTE37: 'MONIR', DANTE38: 'MONIC', DANTE39: 'CUEL', DANTE40: 'CUER' })
each(16, (n) => (OUTPUTS[`SLOT1-${n}`] = MIX(n))) // SLOT1(1)-(16) ← MIX1-16
each(8, (n) => (OUTPUTS[`SLOT2-${n}`] = MIX(16 + n))) // SLOT2(1)-(8) ← MIX17-24
each(8, (n) => (OUTPUTS[`SLOT2-${8 + n}`] = `MTRX${n}`)) // SLOT2(9)-(16) ← MATRIX1-8
;['STL', 'STR', 'MONO', 'MONIL', 'MONIR', 'MONIC', 'CUEL', 'CUER'].forEach((s, i) => (OUTPUTS[`SLOT3-${i + 1}`] = s)) // SLOT3(1)-(8)
each(6, (n) => (OUTPUTS[`OMNIOUT${n}`] = MIX(n))) // OMNI OUT 1-6 ← MIX1-6
Object.assign(OUTPUTS, { OMNIOUT7: 'STL', OMNIOUT8: 'STR' })
each(8, (n) => (OUTPUTS[`FXIN${n}L`] = MIX(16 + n))) // FX1L(A)-FX8L(A) ← MIX17-24
Object.assign(OUTPUTS, { DIGOUTL: 'STL', DIGOUTR: 'STR', RECINL: 'STL', RECINR: 'STR' })

describe('the opened console is patched as RM p16 says (CL5)', () => {
  it('every input channel', () => {
    const ids = [...MONO_INPUT_IDS, ...ST_IN_IDS]
    expect(ids).toHaveLength(72 + 16)
    for (const id of ids) expect([id, opened.patch.input[id]]).toEqual([id, INPUTS[id]])
  })

  it('every output port: the table, everything else NO ASSIGN', () => {
    for (const port of ALL_OUTPUT_PORTS) expect([port, opened.patch.output[port] ?? null]).toEqual([port, OUTPUTS[port] ?? null])
    // DANTE41-64, SLOT3(9)-(16), the FX R(B) inputs, Premium and GEQ rack inputs
    expect(['DANTE41', 'DANTE64', 'SLOT3-9', 'SLOT3-16', 'FXIN1R', 'FXIN8R'].every((p) => opened.patch.output[p] === null)).toBe(true)
  })

  it('Dante: the Rio3224-D inputs 1-32 on DANTE 1-32 (RM p28: DANTE1 = Y001-001), its outputs not patched', () => {
    const d = opened.dante
    expect(d.devices.map((x) => x.id)).toEqual([1])
    d.inputPatch.forEach((src, i) => expect(src).toEqual(i < 32 ? { device: 1, ch: i + 1 } : null))
    expect(d.outputPatch[1].every((x) => x === null)).toBe(true)
  })

  it('no insert or direct out on', () => {
    for (const ch of Object.values(opened.channels)) {
      expect(ch.insertOn).toBe(false)
      expect(ch.directOutOn).toBe(false)
    }
  })

  it('recalling Scene 000 keeps the same patch', () => {
    const r = produce(opened, (c) => {
      c.patch.input.CH1 = 'DANTE9'
      c.patch.output.DANTE1 = null
      recallScene(c, c.scenes, 0)
    })
    expect(r.patch.input).toEqual(opened.patch.input)
    expect(r.patch.output).toEqual(opened.patch.output)
  })
})
