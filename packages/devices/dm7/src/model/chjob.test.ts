import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { createDm7State, parseDm7State, type Dm7State } from './state'
import { copyChannel, defaultChannels, moveChannel, syncLinks } from './chjob'

const ed = (s: Dm7State, fn: (d: Dm7State) => void) => produce(s, fn)

describe('CH JOB (RM p.214-224)', () => {
  it('CH COPY copies a channel onto others, names too', () => {
    let s = ed(createDm7State(), (d) => { d.channels[0].fader = -3; d.channels[0].eq.bands[0].gain = 4; d.channels[0].name = 'Kick' })
    s = ed(s, (d) => copyChannel(d, 0, [4, 5]))
    expect(s.channels[5]).toMatchObject({ fader: -3, name: 'Kick' })
    expect(s.channels[4].eq.bands[0].gain).toBe(4)
  })
  it('CH DEFAULT resets a channel but keeps its name', () => {
    let s = ed(createDm7State(), (d) => { d.channels[2].fader = 0; d.channels[2].name = 'Sn' })
    s = ed(s, (d) => defaultChannels(d, [2]))
    expect(s.channels[2]).toMatchObject({ fader: -138, name: 'Sn' })
  })
  it('CH MOVE moves a channel and its patch, the ones between shift', () => {
    let s = ed(createDm7State(), (d) => { d.channels[0].name = 'A'; d.patch.inputs[0] = 'OMNI 9' })
    s = ed(s, (d) => moveChannel(d, 0, 3))
    expect(s.channels.slice(0, 4).map((c) => c.name)).toEqual(['ch 2', 'ch 3', 'ch 4', 'A'])
    expect(s.patch.inputs[3]).toBe('OMNI 9')
  })
  it('CH LINK: a fader or EQ move on one linked channel moves the others', () => {
    const a = ed(createDm7State(), (d) => { d.channels[0].link = 1; d.channels[1].link = 1; d.channels[2].link = 2 })
    const b = ed(a, (d) => { d.channels[0].fader = -7; d.channels[0].eq.bands[1].gain = 3 })
    const c = syncLinks(a, b)
    expect(c.channels[1].fader).toBe(-7)
    expect(c.channels[1].eq.bands[1].gain).toBe(3)
    expect(c.channels[2].fader).toBe(-138)
    expect(syncLinks(b, b)).toBe(b)
  })
  it('links and monitor settings survive save and load', () => {
    const s = ed(createDm7State(), (d) => { d.channels[3].link = 2; d.monitor.srcA = 3; d.monitor.defines[3][5] = true; d.monitor.osc.on = true })
    const back = parseDm7State(JSON.parse(JSON.stringify(s)))
    expect(back.channels[3].link).toBe(2)
    expect(back.monitor.srcA).toBe(3)
    expect(back.monitor.defines[3][5]).toBe(true)
    expect(back.monitor.osc.on).toBe(true)
  })
})

describe('DM7 temporary link (RM p.342: [SHIFT] + [SEL])', () => {
  it('SHIFT+SEL links the selected channel and the pressed one; a fader move goes over by the same dB; plain SEL ends it', async () => {
    const { produce } = await import('immer')
    const { selTempLink, syncTempLink } = await import('./chjob')
    let s = produce(createDm7State(), (d) => { d.ui.selected = 0; d.channels[0].fader = 0; d.channels[1].fader = -10; selTempLink(d, 1, true) })
    expect(s.ui.tempLink.slice(0, 3)).toEqual([true, true, false])
    const moved = produce(s, (d) => { d.channels[0].fader = -5 })
    s = syncTempLink(s, moved)
    expect([s.channels[0].fader, s.channels[1].fader, s.channels[2].fader]).toEqual([-5, -15, createDm7State().channels[2].fader])
    s = produce(s, (d) => { selTempLink(d, 2, false) })
    expect(s.ui.tempLink.some(Boolean)).toBe(false)
  })
})
