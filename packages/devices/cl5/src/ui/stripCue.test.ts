// [CUE] on the strips outside the input channels (MASTER ST and MONO, MIX and MATRIX strips, DCA): the key
// lights and the cue takes the output (Mert, 19 Dec 2026: the DM7's A-D strips had a dead CUE; the CL5's
// own output strips checked the same way).
import { afterEach, describe, expect, it } from 'vitest'
import { resetState } from '../device'
import { stripCue, useStore } from './store'

afterEach(() => resetState())

describe('CL5 output strip CUE', () => {
  for (const t of ['ST', 'MONO', 'MIX1', 'MTRX1', 'DCA1']) {
    it(`${t}: CUE lights the key, again turns it off`, () => {
      const { toggleStripCue } = useStore.getState()
      toggleStripCue(t)
      expect(stripCue(useStore.getState().console, t)).toBe(true)
      toggleStripCue(t)
      expect(stripCue(useStore.getState().console, t)).toBe(false)
    })
  }
})
