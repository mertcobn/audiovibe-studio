import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole, type ConsoleState } from './console'
import { channelAudible, clearGroup, dcaLevelDb, groupGain, onLamp, pressChannelOn, setDcaOn, setMuteMaster, toggleDcaAssign, toggleMuteAssign, toggleMuteSafe, turnDimmer } from './groups'
import { dbToStep } from './fader'

const c0 = createInitialConsole()
const run = (c: ConsoleState, fn: (x: ConsoleState) => void) => produce(c, fn)

describe('DCA and mute group factory state (RM p66, p71 screenshots)', () => {
  it('names, POST ONLY mute target, mute masters off with dimmer -∞', () => {
    expect(c0.dcas[0].name).toBe('DCA 1')
    expect(c0.dcas[9].name).toBe('DCA10')
    expect(c0.dcas[0].muteTarget).toBe('post')
    expect(c0.muteGroups.map((g) => g.name)).toEqual(['MUTE1', 'MUTE2', 'MUTE3', 'MUTE4', 'MUTE5', 'MUTE6', 'MUTE7', 'MUTE8'])
    expect(c0.muteGroups[0]).toMatchObject({ on: false, dimmer: -Infinity })
  })
})

describe('DCA groups (RM p65-67)', () => {
  it('assign, unassign and CLEAR ALL', () => {
    const d = run(c0, (x) => {
      toggleDcaAssign(x, 'CH1', 0)
      toggleDcaAssign(x, 'MIX1', 0) // output channels too since V3.0
    })
    expect(d.channels.CH1.dca[0]).toBe(true)
    expect(d.channels.MIX1.dca[0]).toBe(true)
    expect(run(d, (x) => clearGroup(x, 'dca', 0)).channels.CH1.dca[0]).toBe(false)
  })

  it('a DCA fader adds its level; several DCAs add up (RM p65 NOTE)', () => {
    const d = run(c0, (x) => {
      x.dcas[0].fader = dbToStep(-10)
      x.dcas[1].fader = dbToStep(-5)
      toggleDcaAssign(x, 'CH1', 0)
      toggleDcaAssign(x, 'CH1', 1)
    })
    expect(dcaLevelDb(d, 'CH1')).toBeCloseTo(-15)
    expect(dcaLevelDb(d, 'CH2')).toBe(0)
  })

  it('in DCA 1 at 0 dB and DCA 2 at -∞ the channel is silent until DCA 2 comes up (levels add, RM p65)', () => {
    const d = run(c0, (x) => {
      x.dcas[0].fader = dbToStep(0)
      x.dcas[1].fader = dbToStep(-Infinity)
      toggleDcaAssign(x, 'CH1', 0)
      toggleDcaAssign(x, 'CH1', 1)
    })
    expect(dcaLevelDb(d, 'CH1')).toBe(-Infinity)
    expect(dcaLevelDb(run(d, (x) => void (x.dcas[1].fader = dbToStep(0))), 'CH1')).toBe(0)
  })

  it('DCA [ON] off mutes its members like a fader at -∞ (RM p67)', () => {
    const d = run(c0, (x) => {
      toggleDcaAssign(x, 'CH1', 0)
      setDcaOn(x, 0, false)
    })
    expect(channelAudible(d, 'CH1')).toBe(false)
    expect(onLamp(d, 'CH1')).toBe('blink')
    expect(channelAudible(d, 'CH2')).toBe(true)
  })

  it('RM p73: in PREVIEW the [ON] key of a muted channel does nothing (no temporary unmute)', () => {
    let d = run(c0, (x) => toggleDcaAssign(x, 'CH1', 0))
    d = run(d, (x) => setDcaOn(x, 0, false))
    d = run(d, (x) => pressChannelOn(x, 'CH1', true))
    expect(onLamp(d, 'CH1')).toBe('blink')
    expect(channelAudible(d, 'CH1')).toBe(false)
    d = run(d, (x) => pressChannelOn(x, 'CH2', true)) // a channel no group mutes still switches
    expect(d.channels.CH2.on).toBe(false)
  })

  it('RM p69 example 1: CH1 off in DCA 1', () => {
    let d = run(c0, (x) => {
      x.channels.CH1.on = false
      toggleDcaAssign(x, 'CH1', 0)
    })
    d = run(d, (x) => setDcaOn(x, 0, false)) // 1. DCA 1 off
    expect(onLamp(d, 'CH1')).toBe('off')
    d = run(d, (x) => pressChannelOn(x, 'CH1')) // 2. CH1 [ON]: temporarily unmuted
    expect(onLamp(d, 'CH1')).toBe('on')
    expect(channelAudible(d, 'CH1')).toBe(true)
    d = run(d, (x) => setDcaOn(x, 0, true)) // 3. DCA 1 on
    expect(onLamp(d, 'CH1')).toBe('on')
    expect(channelAudible(d, 'CH1')).toBe(true)
  })
})

describe('mute groups (RM p70-72)', () => {
  it('RM p69 example 2: CH1 on, in MUTE GROUP 1 and DCA GROUP 1', () => {
    let d = run(c0, (x) => {
      toggleMuteAssign(x, 'CH1', 0)
      toggleDcaAssign(x, 'CH1', 0)
    })
    d = run(d, (x) => setMuteMaster(x, 0, true)) // 1. muted, [ON] flashes
    expect(onLamp(d, 'CH1')).toBe('blink')
    expect(channelAudible(d, 'CH1')).toBe(false)
    d = run(d, (x) => pressChannelOn(x, 'CH1')) // 2. temporarily unmuted
    expect(onLamp(d, 'CH1')).toBe('on')
    d = run(d, (x) => setDcaOn(x, 0, false)) // 3. muted again, flashes
    expect(onLamp(d, 'CH1')).toBe('blink')
    d = run(d, (x) => pressChannelOn(x, 'CH1')) // 4. unmuted
    expect(onLamp(d, 'CH1')).toBe('on')
    d = run(d, (x) => pressChannelOn(x, 'CH1')) // 5. muted again
    expect(onLamp(d, 'CH1')).toBe('blink')
    d = run(d, (x) => {
      setDcaOn(x, 0, true)
      setMuteMaster(x, 0, false)
    }) // 6. unmuted, lamp on
    expect(onLamp(d, 'CH1')).toBe('on')
    expect(channelAudible(d, 'CH1')).toBe(true)
  })

  it('the dimmer attenuates instead of muting; mute safe channels are not muted', () => {
    const d = run(c0, (x) => {
      toggleMuteAssign(x, 'CH1', 2)
      toggleMuteAssign(x, 'CH2', 2)
      toggleMuteSafe(x, 'CH2')
      x.muteGroups[2].dimmer = -20
      setMuteMaster(x, 2, true)
    })
    expect(groupGain(d, 'CH1')).toBeCloseTo(0.1)
    expect(groupGain(d, 'CH2')).toBe(1)
    expect(onLamp(d, 'CH2')).toBe('on')
  })

  it('a channel that is off stays off: the group does not affect it', () => {
    const d = run(c0, (x) => {
      x.channels.CH1.on = false
      toggleMuteAssign(x, 'CH1', 0)
      setMuteMaster(x, 0, true)
    })
    expect(onLamp(d, 'CH1')).toBe('off')
    expect(channelAudible(d, 'CH1')).toBe(false)
  })
})

describe('mute group dimmer knob', () => {
  it('goes from -∞ to -60 dB and up to 0 dB', () => {
    expect(turnDimmer(-Infinity, 1)).toBe(-60)
    expect(turnDimmer(-60, -1)).toBe(-Infinity)
    expect(turnDimmer(-2, 5)).toBe(0)
  })
})
