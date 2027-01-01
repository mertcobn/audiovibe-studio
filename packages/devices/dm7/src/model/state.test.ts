import { describe, expect, it } from 'vitest'
import { CHANNELS, DCAS, MATRICES, MIXES, MUTE_GROUPS, GAIN_MAX, GAIN_MIN, FADER_MAX, OFF_DB, createDm7State, parseDm7State } from './state'

describe('DM7 state', () => {
  it('has the console sizes (data sheet p2)', () => {
    const s = createDm7State()
    expect(s.channels).toHaveLength(CHANNELS)
    expect(CHANNELS).toBe(120)
    expect(s.mixes).toHaveLength(MIXES)
    expect(MIXES).toBe(48)
    expect(s.matrices).toHaveLength(MATRICES)
    expect(MATRICES).toBe(12)
    expect(s.dcas).toHaveLength(DCAS)
    expect(DCAS).toBe(24)
    expect(s.muteGroups).toHaveLength(MUTE_GROUPS)
    expect(MUTE_GROUPS).toBe(12)
    expect(s.channels[0].sends).toHaveLength(MIXES)
  })

  it('factory channel: gain −6 like a Rio, routed to STEREO, fader at −∞', () => {
    const ch = createDm7State().channels[4]
    expect(ch.name).toBe('ch 5')
    expect(ch.gain).toBe(GAIN_MIN)
    expect(ch.toStereo).toBe(true)
    expect(ch.fader).toBe(OFF_DB)
    expect(ch.eq.bands).toHaveLength(4)
  })

  it('factory names and EQ as the photo\'s screens show them (ch 9, ch10; Q 4.0 / 1.4 / 1.4 / 4.0 at 125, 355, 3.55k, 6.30k)', () => {
    const s = createDm7State()
    expect(s.channels[8].name).toBe('ch 9')
    expect(s.channels[12].name).toBe('ch13')
    expect(s.channels[0].eq.bands.map((b) => [b.q, b.freq])).toEqual([[4, 125], [1.4, 355], [1.4, 3550], [4, 6300]])
  })

  it('broken or unknown data gives the factory state', () => {
    expect(parseDm7State(null)).toEqual(createDm7State())
    expect(parseDm7State('x')).toEqual(createDm7State())
    expect(parseDm7State({ version: 99 })).toEqual(createDm7State())
  })

  it('keeps saved values, repairs the rest and clamps ranges', () => {
    const raw = JSON.parse(JSON.stringify(createDm7State()))
    raw.channels[2] = { name: 'Kick', gain: 200, fader: 3, mute: 'yes' }
    raw.channels.length = 10
    raw.stereo.fader = 99
    raw.channels[0].eq.bands[1].gain = -12
    const s = parseDm7State(raw)
    expect(s.channels).toHaveLength(CHANNELS)
    expect(s.channels[2].name).toBe('Kick')
    expect(s.channels[2].gain).toBe(GAIN_MAX)
    expect(s.channels[2].fader).toBe(3)
    expect(s.channels[2].mute).toBe(false)
    expect(s.channels[2].sends).toHaveLength(MIXES)
    expect(s.channels[50]).toEqual(createDm7State().channels[50])
    expect(s.stereo.fader).toBe(FADER_MAX)
    expect(s.channels[0].eq.bands[1].gain).toBe(-12)
  })

  it('save and open gives the same state', () => {
    const s = createDm7State()
    s.channels[0].name = 'Vox'
    s.mixes[3].fader = -5
    expect(parseDm7State(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
})

it('a project saved with MONITOR\'s one MONO switch opens with both Out Modes at MONO', () => {
  const old = JSON.parse(JSON.stringify(createDm7State()))
  delete old.monitor.mon
  old.monitor.mono = true
  expect(parseDm7State(old).monitor.mon.map((m) => m.mode)).toEqual(['MONO', 'MONO'])
})
