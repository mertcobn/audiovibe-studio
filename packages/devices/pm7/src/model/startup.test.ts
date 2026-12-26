import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { convertStartup, startupState } from './startup'

/**
 * The site's tracks as measured on the files (26 Dec 2026): `ref` as in channels.json, `loud` the K-weighted level
 * while the track plays, dBFS at `ref`.
 */
const REF = [25, 30, 30, 30, 30, 35, 35, 30, 30, 35, 35, 30, 30, 30, 15, 30, 15, 40, 40, 35, 35, 35, 35, 35, 40, 40]
const LOUD = [-18.4, -19.7, -23.7, -20.3, -27.7, -25.4, -29.5, -24.9, -24.8, -25.4, -28.3, -17.6, -23.4, -22.9, -20.4, -19.7, -24, -23.5, -23.2, -15.8, -16, -13.8, -13.8, -12.5, -17.5, -19.5]

describe('PM7 with no saved settings', () => {
  it('the site\'s sounds: a line check on CH 1-26 from the first Rio, faders up', () => {
    const s = startupState('lineCheck')
    expect(s.channels[0]).toMatchObject({ name: 'Kick In', gain: 15, fader: 0 })
    expect(s.channels[7]).toMatchObject({ name: 'OH L', pan: -63 })
    expect(s.patch.inputs[0]).toBe('DANTE 1')
    expect(s.patch.outputs.slice(6, 8)).toEqual(['st a l', 'st a r'])
  })
  it.each([['the Rios', null], ['an RPio622', 2]])('the opening gains are a balance, from %s: the voice on top, no guitar over the drums and the bass', (_, rack) => {
    const s = startupState('lineCheck', rack)
    const at = REF.map((ref, i) => LOUD[i] + s.channels[i].gain - ref)
    // kick, snare and bass are each heard through two channels
    const both = (i: number) => 10 * Math.log10(10 ** (at[i] / 10) + 10 ** (at[i + 1] / 10))
    const [kick, snare, bass, voice] = [both(0), both(2), both(14), at[24]]
    expect(Math.max(...at)).toBe(voice)
    for (const guitar of at.slice(16, 24)) {
      expect(guitar).toBeLessThan(Math.min(kick, snare, bass))
      expect(voice - guitar).toBeLessThan(15)
    }
    // the quietest cymbal is still there
    expect(voice - Math.min(...at)).toBeLessThan(16)
  })
  it('own sounds: as from the factory, nothing patched (System Setup Guide p.37)', () => {
    const s = startupState('plain')
    expect(s.channels[0]).toMatchObject({ name: 'ch 1', gain: -6, fader: 0 })
    expect([...s.patch.inputs, ...s.patch.outputs, ...s.patch.dante].join('')).toBe('')
  })
  it.each([['the Rios', null, 'DANTE 1'], ['an RPio622', 2, 'RPIO 81']] as const)('the DAW, from %s: factory names and gains, patched like the line check', (_, rack, first) => {
    const s = startupState('plain', rack, true)
    expect(s.channels[0]).toMatchObject({ name: 'ch 1', gain: -6, fader: 0 })
    expect(s.patch.inputs[0]).toBe(first)
    expect(s.patch).toEqual(startupState('lineCheck', rack).patch)
  })
  it('the source changes: untouched names, microphone gains and pans follow it; the patch and what the user set stay', () => {
    const lc = produce(startupState('lineCheck'), (d) => void (d.channels[1].gain = 12))
    const plain = produce(lc, (d) => convertStartup(d, 'plain'))
    expect(plain.channels[0]).toMatchObject({ name: 'ch 1', gain: -6, fader: 0 })
    expect(plain.channels[7].pan).toBe(0)
    expect(plain.channels[1].gain).toBe(12)
    expect(plain.patch).toEqual(lc.patch)
    expect(produce(plain, (d) => convertStartup(d, 'lineCheck')).channels[0]).toMatchObject({ name: 'Kick In', gain: 15 })
  })
  it('a console saved with the first line check gains (the CL5\'s, before 26 Dec 2026) goes back to the factory too', () => {
    const old = produce(startupState('lineCheck'), (d) => {
      d.channels[0].gain = 20
      d.channels[24].gain = 35
    })
    const plain = produce(old, (d) => convertStartup(d, 'plain'))
    expect([plain.channels[0].gain, plain.channels[24].gain]).toEqual([-6, -6])
  })
})
