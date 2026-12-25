import { expect, it } from 'vitest'
import { createInitialConsole } from './console'
import { copyHeadAmps, setGc } from './gainComp'

it('two consoles on one Rio: the head amps are the Rio\'s, one gain for both (RM p234)', () => {
  const a = createInitialConsole()
  const b = createInitialConsole()
  a.dante.ha[1][4] = { gain: 30, phantom: true, hpf: true }
  expect(copyHeadAmps(a, b)).toBe(true)
  expect(b.dante.ha[1][4]).toEqual({ gain: 30, phantom: true, hpf: true })
  expect(copyHeadAmps(a, b)).toBe(false)
})

it('GAIN COMPENSATION of a Rio input is shared by the port, whatever channel hears it', () => {
  const a = createInitialConsole()
  const b = createInitialConsole()
  a.dante.ha[1][4].gain = 20
  setGc(a, 'CH5', true)
  a.dante.ha[1][4].gain = 26
  b.patch.input.CH5 = 'DANTE6'
  b.patch.input.CH30 = 'DANTE5'
  expect(copyHeadAmps(a, b)).toBe(true)
  expect(b.channels.CH30).toMatchObject({ gc: true, gcGain: 20 })
  expect(b.channels.CH5.gc).toBe(false)
  // digital gain and AG-DG LINK are the channel's own: untouched
  expect(b.channels.CH30.digitalGain).toBe(0)
})

it('OMNI IN head amps belong to each console', () => {
  const a = createInitialConsole()
  const b = createInitialConsole()
  a.omniHa[0].gain = 40
  a.patch.input.CH40 = 'OMNI1'
  b.patch.input.CH40 = 'OMNI1'
  setGc(a, 'CH40', true)
  expect(copyHeadAmps(a, b)).toBe(false)
})
