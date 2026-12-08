import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { editAllowed, allPermitted } from './userLevel'
import { createUserLevel, type UserLevel } from './userSetup'

const c0 = createInitialConsole()
const level = (fn: (l: UserLevel) => void) => produce(createUserLevel(), fn)

describe('USER LEVEL restrictions (RM p193-195)', () => {
  it('the Administrator (no level) may do anything', () => {
    expect(editAllowed(null, c0, produce(c0, (c) => void (c.channels.CH1.fader = 0)))).toBe(true)
  })

  it('FADER/ON restricts the fader and [ON] of that channel only', () => {
    const l = level((x) => void (x.ch.CH1.faderOn = false))
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.channels.CH1.fader = 100)))).toBe(false)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.channels.CH1.on = !c.channels.CH1.on)))).toBe(false)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.channels.CH2.fader = 0)))).toBe(true)
    // processing is still allowed
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.channels.CH1.phase = true)))).toBe(true)
  })

  it('PROCESSING restricts signal processing but not the fader', () => {
    const l = level((x) => void (x.ch.CH1.processing = false))
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.channels.CH1.hpf.on = !c.channels.CH1.hpf.on)))).toBe(false)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.channels.CH1.fader = 0)))).toBe(true)
  })

  it('a ST IN pair shares its permission', () => {
    const l = level((x) => void (x.ch.STIN1.faderOn = false))
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.channels.STIN1R.fader = 100)))).toBe(false)
  })

  it('send level needs FADER/ON of the source and WITH SEND of the bus', () => {
    const send = produce(c0, (c) => void (c.channels.CH1.sends[2].level = 50))
    expect(editAllowed(level((x) => void (x.ch.CH1.faderOn = false)), c0, send)).toBe(false)
    expect(editAllowed(level((x) => void (x.ch.MIX3.withSend = false)), c0, send)).toBe(false)
    expect(editAllowed(level((x) => void (x.ch.MIX4.withSend = false)), c0, send)).toBe(true)
  })

  it('cue is never restricted', () => {
    const l = level((x) => void (x.ch.CH1.faderOn = x.ch.CH1.processing = false))
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.channels.CH1.cue = true)))).toBe(true)
  })

  it('DCA MASTER and DCA GROUP ASSIGN', () => {
    const l = level((x) => void ((x.ch.DCA2.dcaMaster = false), (x.ch.DCA3.dcaAssign = false)))
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.dcas[1].fader = 10)))).toBe(false)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.dcas[0].fader = 10)))).toBe(true)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.dcas[1].cue = true)))).toBe(true)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.channels.CH5.dca[2] = true)))).toBe(false)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.channels.CH5.dca[3] = true)))).toBe(true)
  })

  it('CURRENT SCENE: names, patch, bus setup, mute groups', () => {
    const none = level((x) => void Object.keys(x.scene).forEach((k) => (x.scene[k as keyof UserLevel['scene']] = false)))
    expect(editAllowed(none, c0, produce(c0, (c) => void (c.channels.CH1.name = 'X')))).toBe(false)
    expect(editAllowed(none, c0, produce(c0, (c) => void (c.channels.MIX1.name = 'X')))).toBe(false)
    expect(editAllowed(none, c0, produce(c0, (c) => void (c.patch.input.CH1 = null)))).toBe(false)
    expect(editAllowed(none, c0, produce(c0, (c) => void (c.buses.mix[0].stereo = true)))).toBe(false)
    expect(editAllowed(none, c0, produce(c0, (c) => void (c.muteGroups[0].on = true)))).toBe(false)
    expect(editAllowed(none, c0, produce(c0, (c) => void (c.channels.CH1.mute[0] = true)))).toBe(false)
    const onlyName = level((x) => void (x.scene['INPUT NAME'] = false))
    expect(editAllowed(onlyName, c0, produce(c0, (c) => void (c.channels.MIX1.name = 'X')))).toBe(true)
  })

  it('HA follows the channel the head amp is patched to', () => {
    const l = level((x) => void (x.ch.CH1.ha = false))
    const port = c0.patch.input.CH1 // DANTE1 at the factory
    expect(port).toBe('DANTE1')
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.dante.ha[1][0].gain += 5)))).toBe(false)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.dante.ha[1][1].gain += 5)))).toBe(true)
  })

  it('racks, monitor and system setup', () => {
    const l = level((x) => void ((x.racks.effect[0] = false), (x.monitor.oscillator = false), (x.system['OUTPUT PORT'] = false), (x.system.DANTE = false)))
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.racks.fx[0].bypass = true)))).toBe(false)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.racks.fx[1].bypass = true)))).toBe(true)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.monitor.oscillator.level = -20)))).toBe(false)
    const op = Object.keys(c0.patch.outPort)[0]
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.patch.outPort[op].phase = true)))).toBe(false)
    expect(editAllowed(l, c0, produce(c0, (c) => void (c.dante.inputPatch[0] = null)))).toBe(false)
  })

  it('allPermitted', () => {
    expect(allPermitted(null)).toBe(true)
    expect(allPermitted(createUserLevel())).toBe(true)
    expect(allPermitted(level((x) => void (x.racks.geq[3] = false)))).toBe(false)
  })
})
