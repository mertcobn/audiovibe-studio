import { describe, expect, it } from 'vitest'
import { CHANNELS, createPm7State, FADER_MAX, GAIN_MAX, MATRICES, MIXES, OFF_DB, parsePm7State } from './state'

describe('PM7 state', () => {
  it('has the console sizes (OM p.8, data sheet p.2)', () => {
    const s = createPm7State()
    expect([s.channels.length, s.mixes.length, s.matrices.length, s.stereos.length]).toEqual([120, 60, 24, 2])
    expect([s.dcas.length, s.muteGroups.length]).toEqual([24, 12])
    expect(s.channels[0].sends.level).toHaveLength(MIXES + MATRICES)
    expect(s.mixes[0].sends.level).toHaveLength(MATRICES)
  })

  it('has 4 EQ bands on inputs, 8 on outputs, and two dynamics on inputs, one on outputs (OM p.26-33)', () => {
    const s = createPm7State()
    expect(s.channels[0].eq.bands).toHaveLength(4)
    expect(s.channels[0].dyn).toHaveLength(2)
    for (const b of [s.mixes[0], s.matrices[0], s.stereos[1]]) {
      expect(b.eq.bands).toHaveLength(8)
      expect(b.dyn).toHaveLength(1)
    }
  })

  it('has the channel settings the screens of a factory console show (PM7 front photo; OM p.198-205)', () => {
    const [gate, comp] = createPm7State().channels[5].dyn
    expect(gate).toMatchObject({ type: 'GATE', threshold: -26, range: -56, attack: 0, hold: 2.54, release: 323 })
    expect(comp).toMatchObject({ type: 'COMP260', threshold: 0, ratio: 8, attack: 3.148, release: 290.6, gain: 0, knee: 2 })
    const ch = createPm7State().channels[5]
    expect(ch.eq.bands.map((b) => [b.freq, b.q])).toEqual([[125, 1.4], [355, 1.4], [3550, 1.4], [6300, 1.4]])
    expect([ch.hpf, ch.lpf]).toMatchObject([{ freq: 80, slope: 18 }, { freq: 16000, slope: 12 }])
  })

  it('leaves the factory with no input patched (System Setup Guide p.37)', () => {
    expect(createPm7State().patch.inputs.every((p) => p === '')).toBe(true)
  })

  it('gives factory settings for broken or unknown saves', () => {
    for (const raw of [null, 'x', [], { version: 99 }]) expect(parsePm7State(raw)).toEqual(createPm7State())
  })

  it('keeps saved values, repairs the rest and clamps ranges', () => {
    const raw = JSON.parse(JSON.stringify(createPm7State()))
    raw.channels[2] = { name: 'Kick', gain: 200, fader: 3, on: 'yes', sends: { level: [-10] } }
    raw.channels.length = 10
    raw.stereos[0].fader = 99
    raw.channels[0].eq.bands[1].gain = -12
    raw.channels[0].dyn[0].threshold = 5
    const s = parsePm7State(raw)
    expect(s.channels).toHaveLength(CHANNELS)
    expect(s.channels[2]).toMatchObject({ name: 'Kick', gain: GAIN_MAX, fader: 3, on: true })
    expect(s.channels[2].sends.level.slice(0, 2)).toEqual([-10, OFF_DB])
    expect(s.channels[50]).toEqual(createPm7State().channels[50])
    expect(s.stereos[0].fader).toBe(FADER_MAX)
    expect(s.channels[0].eq.bands[1].gain).toBe(-12)
    expect(s.channels[0].dyn[0].threshold).toBe(0)
  })

  it('save and open gives the same state', () => {
    const s = createPm7State()
    s.channels[0].name = 'Vox'
    s.channels[0].silk = { on: true, color: 'RED', texture: 7 }
    s.patch.inputs[0] = 'M1 RY1 1'
    expect(parsePm7State(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
})
