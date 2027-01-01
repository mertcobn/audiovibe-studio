import { createRio3224D2State } from '@audiovibe/rio3224d2'
import { createRio3224D3State } from '@audiovibe/rio3224d3'
import { rioHa, rioHpfHz, rioLevels, rioState, withMixerHa } from './rioSync'

it('the mixer\'s head amps go to the Rio; equal settings give the same object', () => {
  const s = createRio3224D2State()
  const ha = rioHa(s)
  expect(withMixerHa(s, ha)).toBe(s)
  const next = withMixerHa(s, ha.map((h, i) => (i === 0 ? { gain: 30, phantom: true, hpf: true } : h)))
  expect(next.ha[0]).toMatchObject({ gain: 30, phantom: true, hpf: true })
  expect(next.ha[0].hpfFreq).toBe(s.ha[0].hpfFreq) // the Rio's own HPF frequency stays
  expect(next.ha[1]).toBe(s.ha[1])
})

it('LED levels: only this Rio\'s inputs and jacks, silent ones left out', () => {
  const inputs = { 'Y1.1': -20, 'Y1.2': -Infinity, 'Y2.1': -6, 'Y12.4': -1 }
  const jacks = { 'Y1.OUT1': -Infinity, 'Y1.OUT2': -3, 'Y2.OUT2': -9, OMNIOUT1: -2 }
  expect(rioLevels(inputs, jacks, 'Y1')).toEqual({ IN1: -20, OUT2: -3 })
  expect(rioLevels(inputs, jacks, 'Y2')).toEqual({ IN1: -6, OUT2: -9 })
})

it('reads the settings of the Rios (D, D2, D3); other devices have none', () => {
  expect(rioState('rio3224d2', undefined)).toEqual(createRio3224D2State())
  expect(rioState('rio3224d3', 'broken')).toEqual(createRio3224D3State())
  expect(rioState('rio3224d2', { ...createRio3224D2State(), power: false })?.power).toBe(false)
  expect(rioState('rio3224d', { unitId: 2 })).toMatchObject({ power: true, unitId: 2 })
  expect(rioState('rio3224d', { unitId: 2 })?.ha).toHaveLength(32)
  expect(rioState('iem', {})).toBeUndefined()
  expect(rioState('ghost', {})).toBeUndefined()
})

it('GC goes both ways; a mixer that says nothing of GC leaves the Rio\'s', () => {
  const s = createRio3224D2State()
  const on = withMixerHa(s, rioHa(s).map((h, i) => (i === 0 ? { ...h, gc: true, gcGain: 14 } : h)))
  expect(on.ha[0]).toMatchObject({ gc: true, gcGain: 14 })
  expect(rioHa(on)[0]).toMatchObject({ gc: true, gcGain: 14 })
  expect(withMixerHa(on, rioHa(on).map(({ gain, phantom, hpf }) => ({ gain, phantom, hpf })))).toBe(on)
})

it('the HPF frequencies set on a D2 or D3, in Hz', () => {
  const s = createRio3224D2State()
  s.ha[1].hpfFreq = 0
  expect(rioHpfHz('rio3224d2', s).slice(0, 2)).toEqual([80, 20])
  expect(rioHpfHz('rio3224d3', createRio3224D3State())[0]).toBe(80)
})

it('a D3\'s own OUTPUT GAIN, PHS and DLY reach the Rio output stage for the jacks it drives (RM p.27); a D2 sets none', async () => {
  const { emptyWorkspace } = await import('../../domain/workspace')
  const { rioOutSettings } = await import('./rioSync')
  const d3 = createRio3224D3State()
  d3.setup.unitId = 2
  d3.out[0] = { ...d3.out[0], gain: -6 }
  d3.out[2] = { ...d3.out[2], phase: true }
  d3.out[4] = { ...d3.out[4], delay: true, delayMs: 25 }
  d3.out[5] = { ...d3.out[5], delay: false, delayMs: 40 }
  const ws = {
    ...emptyWorkspace({ id: 'w', kind: 'project', name: 'T', now: '2026-12-28T00:00:00.000Z' }),
    devices: [{ id: 'r', type: 'rio3224d3', label: 'r' }, { id: 'q', type: 'rio3224d2', label: 'q' }],
    deviceState: { r: d3, q: createRio3224D2State() },
  }
  const t = rioOutSettings(ws)
  expect(Object.keys(t).sort()).toEqual(['Y2.OUT1', 'Y2.OUT3', 'Y2.OUT5'])
  expect(t['Y2.OUT1'].trim).toBeCloseTo(0.501, 3)
  expect(t['Y2.OUT3']).toEqual({ trim: -1, delayMs: 0 })
  expect(t['Y2.OUT5']).toEqual({ trim: 1, delayMs: 25 })
  // IMPEDANCE 600 (RM p.20): the analog outputs make up for a 600 Ω load, +0.96 dB into the site's high one
  const z = rioOutSettings({ ...ws, deviceState: { ...ws.deviceState, r: { ...d3, setup: { ...d3.setup, impedance: 1 } } } })
  expect(Object.keys(z)).toHaveLength(16)
  expect(20 * Math.log10(z['Y2.OUT2'].trim)).toBeCloseTo(0.96, 2)
  expect(z['Y2.OUT3'].trim).toBeCloseTo(-1.117, 3)
})

it('a D3\'s PHONES (RM p.16, p.27-28): INPUT sources as ports, OUTPUT and AES as jacks, MONO on both sides, muted off a mixer in REFRESH with MUTE', async () => {
  const { emptyWorkspace } = await import('../../domain/workspace')
  const { rioPhones } = await import('./rioSync')
  const d3 = createRio3224D3State()
  d3.phonesLevel = 10
  d3.phones = { l: 'IN3', r: 'MONO' }
  const base = emptyWorkspace({ id: 'w', kind: 'project', name: 'T', now: '2026-12-28T00:00:00.000Z' })
  const alone = { ...base, devices: [{ id: 'r', type: 'rio3224d3', label: 'r' }], deviceState: { r: d3 } }
  expect(rioPhones(alone, 'r')).toBeNull()
  const resume = { ...alone, deviceState: { r: { ...d3, setup: { ...d3.setup, startUp: 1 } } } }
  expect(rioPhones(resume, 'r')).toEqual({ stage: { ports: [['Y1.3'], ['Y1.3']], gain: 1 }, jacks: [] })
  const out = { ...alone, deviceState: { r: { ...d3, setup: { ...d3.setup, startUp: 1 }, phones: { l: 'OUT2', r: 'AES1' } } } }
  expect(rioPhones(out, 'r')?.jacks).toEqual([['Y1.OUT2', [1, 0]], ['Y1.OUT17', [0, 1]]])
})
