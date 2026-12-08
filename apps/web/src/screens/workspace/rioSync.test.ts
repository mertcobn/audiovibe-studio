import { createRio3224D2State } from '@audiovibe/rio3224d2'
import { rioHa, rioLevels, withMixerHa } from './rioSync'

it('the mixer\'s head amps go to the Rio; equal settings give the same object', () => {
  const s = createRio3224D2State()
  const ha = rioHa(s)
  expect(withMixerHa(s, ha)).toBe(s)
  const next = withMixerHa(s, ha.map((h, i) => (i === 0 ? { gain: 30, phantom: true, hpf: true } : h)))
  expect(next.ha[0]).toMatchObject({ gain: 30, phantom: true, hpf: true })
  expect(next.ha[0].hpfFreq).toBe(s.ha[0].hpfFreq) // the Rio's own HPF frequency stays
  expect(next.ha[1]).toBe(s.ha[1])
})

it('LED levels: silent jacks are left out', () => {
  expect(rioLevels([-20, -Infinity], [-Infinity, -3])).toEqual({ IN1: -20, OUT2: -3 })
})
